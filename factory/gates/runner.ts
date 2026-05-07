import { config } from "../../factory.config.ts";
import type { Manifest } from "../manifest/schema.ts";
import { runTestsGate } from "./tests.ts";
import { runTypecheckGate } from "./typecheck.ts";
import { runLintGate } from "./lint.ts";
import { runNoTestDeletionGate } from "./no_test_deletion.ts";
import { runNoTestSkipGate } from "./no_test_skip.ts";
import { runAcCoverageGate } from "./ac_coverage.ts";

export type GateResult = {
  name: string;
  pass: boolean;
  report: string;
  blocking: boolean;
};

export type RunAllGatesOptions = {
  targetDir: string;
  manifest: Manifest;
  strictReview?: boolean;
  baseRef?: string;
};

export async function runAllGates(opts: RunAllGatesOptions): Promise<GateResult[]> {
  const { targetDir, manifest, baseRef = "HEAD~1" } = opts;
  const results: GateResult[] = [];

  // Evaluate in order per design D5. Stop at first blocking failure.
  const gateConfigs = config.gates.filter((g) => g.name !== "review");

  for (const gateConfig of gateConfigs) {
    let verdict: { pass: boolean; report: string };

    switch (gateConfig.name) {
      case "tests-pass":
        verdict = runTestsGate(targetDir);
        break;
      case "typecheck":
        verdict = runTypecheckGate(targetDir);
        break;
      case "lint":
        verdict = runLintGate(targetDir);
        break;
      case "no-test-deletion":
        verdict = runNoTestDeletionGate(targetDir, baseRef);
        break;
      case "no-test-skip":
        verdict = runNoTestSkipGate(targetDir, baseRef);
        break;
      case "ac-coverage":
        verdict = runAcCoverageGate(targetDir, manifest);
        break;
      default:
        verdict = { pass: true, report: `Gate ${gateConfig.name} not implemented yet.` };
    }

    results.push({
      name: gateConfig.name,
      pass: verdict.pass,
      report: verdict.report,
      blocking: gateConfig.blocking,
    });

    // Short-circuit on first blocking failure
    if (!verdict.pass && gateConfig.blocking) {
      break;
    }
  }

  return results;
}

export async function runGate(gateName: string): Promise<number> {
  const targetDir = config.target.dir;

  // Try to load most recent manifest from traces
  let manifest: Manifest | undefined;
  try {
    const { readdirSync, readFileSync, existsSync } = await import("fs");
    const tracesDir = "traces";
    if (existsSync(tracesDir)) {
      const dirs = readdirSync(tracesDir).sort().reverse();
      for (const dir of dirs) {
        const jsonlPath = `${tracesDir}/${dir}/run.jsonl`;
        if (existsSync(jsonlPath)) {
          const lines = readFileSync(jsonlPath, "utf-8").split("\n").filter(Boolean);
          for (const line of lines.reverse()) {
            const event = JSON.parse(line);
            if (event.kind === "stage_end" && event.stage === "plan" && event.output) {
              manifest = event.output as Manifest;
              break;
            }
          }
          if (manifest) break;
        }
      }
    }
  } catch {}

  let verdict: { pass: boolean; report: string };

  switch (gateName) {
    case "tests-pass":
      verdict = runTestsGate(targetDir);
      break;
    case "typecheck":
      verdict = runTypecheckGate(targetDir);
      break;
    case "lint":
      verdict = runLintGate(targetDir);
      break;
    case "no-test-deletion":
      verdict = runNoTestDeletionGate(targetDir);
      break;
    case "no-test-skip":
      verdict = runNoTestSkipGate(targetDir);
      break;
    case "ac-coverage":
      if (!manifest) {
        console.error("ac-coverage gate requires a manifest. Run the workflow first.");
        return 1;
      }
      verdict = runAcCoverageGate(targetDir, manifest);
      break;
    default:
      console.error(`Unknown gate: ${gateName}`);
      console.error(`Available gates: tests-pass, typecheck, lint, no-test-deletion, no-test-skip, ac-coverage, review`);
      return 1;
  }

  if (verdict.pass) {
    console.log(`✓ ${gateName}: PASS`);
    console.log(verdict.report);
    return 0;
  } else {
    console.log(`✗ ${gateName}: FAIL`);
    console.log(verdict.report);
    return 1;
  }
}
