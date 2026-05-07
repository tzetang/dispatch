import { readFileSync } from "fs";
import { spawnSync } from "child_process";
import type { Config } from "@opencode-ai/sdk/client";
import { createClient, authSet } from "./opencode/client.ts";
import { startServer } from "./opencode/server.ts";
import { config } from "../factory.config.ts";
import { runTriager } from "./roles/triager.ts";
import { runSpecifier } from "./roles/specifier.ts";
import { runArchitect } from "./roles/architect.ts";
import { runPlanner } from "./roles/planner.ts";
import { runTester } from "./roles/tester.ts";
import { runImplementer } from "./roles/implementer.ts";
import { runReviewer } from "./roles/reviewer.ts";
import { runReleaser } from "./roles/releaser.ts";
import { runVerifyRed } from "./stages/verify_red.ts";
import { runReplan } from "./stages/replan.ts";
import { runAllGates } from "./gates/runner.ts";
import { createRecorder } from "./trace/recorder.ts";

function buildOllamaConfig(ollamaHost: string): Config {
  const baseURL = ollamaHost.endsWith("/v1") ? ollamaHost : `${ollamaHost}/v1`;
  return {
    provider: {
      ollama: {
        npm: "@ai-sdk/openai-compatible",
        name: "Ollama",
        options: { baseURL },
        models: {
          "qwen3.6:35b":        { name: "Qwen 3.6 35B" },
          "qwen3.6:27b":        { name: "Qwen 3.6 27B" },
          "gemma4:31b":         { name: "Gemma 4 31B" },
          "gemma4:26b":         { name: "Gemma 4 26B" },
          "gemma4:e4b":         { name: "Gemma 4 4B" },
          "gemma4:e2b":         { name: "Gemma 4 2B" },
          "deepseek-v4-pro:cloud": { name: "DeepSeek V4 Pro (cloud)" },
          "qwen3.5:397b-cloud": { name: "Qwen 3.5 397B (cloud)" },
        },
      },
    },
  };
}

export type RunOptions = {
  issuePath: string;
  strictReview: boolean;
};

export async function run(opts: RunOptions): Promise<void> {
  const issueContent = readFileSync(opts.issuePath, "utf-8");
  const issueSlug = opts.issuePath.replace(/.*\//, "").replace(/\.md$/, "");
  const directory = process.cwd();

  const ollamaHost = process.env.OLLAMA_HOST;
  const serverConfig = ollamaHost ? buildOllamaConfig(ollamaHost) : undefined;
  const server = await startServer(undefined, serverConfig);
  const client = createClient(server.url);

  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  if (anthropicKey) await authSet(client, "anthropic", anthropicKey);

  const openrouterKey = process.env.OPENROUTER_API_KEY;
  if (openrouterKey) await authSet(client, "openrouter", openrouterKey);

  const recorder = createRecorder(issueSlug);
  recorder.emit({ kind: "run_start", issuePath: opts.issuePath, issueSlug });

  try {
    // Stage: Triage
    recorder.emit({ kind: "stage_start", stage: "triage" });
    const triageResult = await runTriager({ client, model: config.models.triager, directory, issueContent });
    recorder.emit({ kind: "stage_end", stage: "triage", output: triageResult });

    if (!triageResult.actionable) {
      console.log("\nIssue is not actionable:", triageResult.reason);
      if (triageResult.clarifications.length > 0) {
        console.log("Clarifications needed:", triageResult.clarifications.map((q) => `  - ${q}`).join("\n"));
      }
      recorder.emit({ kind: "run_failed", reason: "issue-not-actionable", details: triageResult.reason });
      server.stop();
      process.exit(1);
    }

    // Stage: Specify
    recorder.emit({ kind: "stage_start", stage: "specify" });
    const specResult = await runSpecifier({ client, model: config.models.specifier, directory, issueContent });
    recorder.emit({ kind: "stage_end", stage: "specify", output: specResult });

    // Stage: Architect
    recorder.emit({ kind: "stage_start", stage: "architect" });
    const archResult = await runArchitect({ client, model: config.models.architect, directory, changeName: specResult.changeName, acs: specResult.acs });
    recorder.emit({ kind: "stage_end", stage: "architect", output: archResult });

    // Stage: Plan
    recorder.emit({ kind: "stage_start", stage: "plan" });
    let manifest = await runPlanner({
      client,
      model: config.models.planner,
      directory,
      changeName: specResult.changeName,
      acs: specResult.acs,
      approach: archResult.approach,
      affectedFiles: archResult.affectedFiles,
    });
    recorder.emit({ kind: "stage_end", stage: "plan", output: manifest });

    let replanCount = 0;

    // TDD loop
    while (true) {
      // Stage: Write tests
      recorder.emit({ kind: "stage_start", stage: "write_tests" });
      const testerResult = await runTester({ client, model: config.models.tester, directory, manifest });
      recorder.emit({ kind: "stage_end", stage: "write_tests", output: testerResult });

      // Stage: Verify red
      recorder.emit({ kind: "stage_start", stage: "verify_red" });
      const verifyResult = runVerifyRed({ directory, testFiles: testerResult.testFiles });
      recorder.emit({ kind: "stage_end", stage: "verify_red", output: verifyResult });

      if (!verifyResult.pass) {
        recorder.emit({ kind: "replan", reason: verifyResult.reason, details: verifyResult.details, iteration: replanCount });

        if (replanCount >= config.maxReplans) {
          recorder.emit({ kind: "run_failed", reason: "replan-limit-reached", details: verifyResult.details });
          console.error(`\nReplan limit (${config.maxReplans}) reached.`);
          server.stop();
          process.exit(1);
        }

        const replanResult = await runReplan({
          client, model: config.models.planner, directory,
          currentManifest: manifest, failureReport: verifyResult.details,
          failureReason: verifyResult.reason, iterationCount: replanCount, maxReplans: config.maxReplans,
        });
        manifest = replanResult.manifest;
        replanCount++;
        continue;
      }

      // Stage: Implement
      recorder.emit({ kind: "stage_start", stage: "implement" });
      const implResult = await runImplementer({ client, model: config.models.implementer, directory, manifest, testFiles: testerResult.testFiles });
      recorder.emit({ kind: "stage_end", stage: "implement", output: implResult });

      // Stage: Gates
      recorder.emit({ kind: "stage_start", stage: "gates" });
      const gateResults = await runAllGates({ targetDir: config.target.dir, manifest, strictReview: opts.strictReview });

      let firstFailure: { name: string; report: string } | null = null;
      for (const result of gateResults) {
        recorder.emit({ kind: "gate_verdict", gate: result.name, pass: result.pass, report: result.report, blocking: result.blocking });
        if (!result.pass && result.blocking && !firstFailure) {
          firstFailure = { name: result.name, report: result.report };
        }
      }
      recorder.emit({ kind: "stage_end", stage: "gates" });

      if (firstFailure) {
        recorder.emit({ kind: "replan", reason: `gate-failed:${firstFailure.name}`, details: firstFailure.report, iteration: replanCount });

        if (replanCount >= config.maxReplans) {
          recorder.emit({ kind: "run_failed", reason: "replan-limit-reached", details: firstFailure.report });
          console.error(`\nReplan limit reached after gate failure in ${firstFailure.name}.`);
          server.stop();
          process.exit(1);
        }

        const replanResult = await runReplan({
          client, model: config.models.planner, directory,
          currentManifest: manifest, failureReport: firstFailure.report,
          failureReason: `gate-failed:${firstFailure.name}`, iterationCount: replanCount, maxReplans: config.maxReplans,
        });
        manifest = replanResult.manifest;
        replanCount++;
        continue;
      }

      // Review (non-blocking by default)
      const diffResult = spawnSync("git", ["diff", "HEAD"], { cwd: directory, encoding: "utf-8" });
      const diff = String(diffResult.stdout ?? "") || "(no diff)";

      recorder.emit({ kind: "stage_start", stage: "review" });
      const reviewResult = await runReviewer({ client, model: config.models.reviewer, directory, manifest, diff });
      recorder.emit({ kind: "gate_verdict", gate: "review", pass: reviewResult.verdict !== "fail", report: reviewResult.notes, blocking: opts.strictReview });
      recorder.emit({ kind: "stage_end", stage: "review" });

      if (opts.strictReview && reviewResult.verdict === "fail") {
        if (replanCount >= config.maxReplans) {
          recorder.emit({ kind: "run_failed", reason: "replan-limit-reached", details: reviewResult.notes });
          server.stop();
          process.exit(1);
        }
        recorder.emit({ kind: "replan", reason: "review-failed", details: reviewResult.notes, iteration: replanCount });
        const replanResult = await runReplan({
          client, model: config.models.planner, directory,
          currentManifest: manifest, failureReport: reviewResult.notes,
          failureReason: "review-failed", iterationCount: replanCount, maxReplans: config.maxReplans,
        });
        manifest = replanResult.manifest;
        replanCount++;
        continue;
      }

      // Stage: Release
      recorder.emit({ kind: "stage_start", stage: "release" });
      const releaseResult = await runReleaser({ client, model: config.models.releaser, directory, manifest, reviewVerdict: reviewResult });
      recorder.emit({ kind: "stage_end", stage: "release", output: releaseResult });

      recorder.emit({ kind: "run_complete", branch: releaseResult.branch, commitHash: releaseResult.commitHash, prUrl: releaseResult.prUrl });

      console.log(`\nRun complete!`);
      console.log(`  Branch:  ${releaseResult.branch}`);
      console.log(`  Commit:  ${releaseResult.commitHash}`);
      if (releaseResult.prUrl) console.log(`  PR:      ${releaseResult.prUrl}`);
      console.log(`  Trace:   ${recorder.traceDir}`);

      server.stop();
      break;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    recorder.emit({ kind: "run_failed", reason: "unexpected-error", details: msg });
    console.error(`\nRun failed: ${msg}`);
    server.stop();
    process.exit(1);
  }
}
