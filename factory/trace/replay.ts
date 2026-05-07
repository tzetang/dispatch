import { readFileSync, readdirSync, existsSync } from "fs";
import { join } from "path";
import type { TraceEvent } from "./schema.ts";

const COLORS = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
  magenta: "\x1b[35m",
};

const STAGE_COLORS: Record<string, string> = {
  triage: COLORS.blue,
  specify: COLORS.cyan,
  architect: COLORS.magenta,
  plan: COLORS.yellow,
  write_tests: COLORS.green,
  verify_red: COLORS.yellow,
  implement: COLORS.cyan,
  gates: COLORS.magenta,
  review: COLORS.blue,
  release: COLORS.green,
};

function c(color: string, text: string): string {
  return `${color}${text}${COLORS.reset}`;
}

function formatTimestamp(ts: number): string {
  return new Date(ts).toISOString().slice(11, 23);
}

export async function replay(traceIdOrPath: string): Promise<void> {
  const tracesDir = join(process.cwd(), "traces");
  let jsonlPath: string;

  if (existsSync(traceIdOrPath)) {
    jsonlPath = traceIdOrPath.endsWith("run.jsonl")
      ? traceIdOrPath
      : join(traceIdOrPath, "run.jsonl");
  } else {
    const dirs = existsSync(tracesDir)
      ? readdirSync(tracesDir).filter((d) => d.includes(traceIdOrPath))
      : [];

    if (dirs.length === 0) {
      console.error(`No trace found matching: ${traceIdOrPath}`);
      console.error(`Available traces in ${tracesDir}:`);
      if (existsSync(tracesDir)) {
        readdirSync(tracesDir).forEach((d) => console.error(`  ${d}`));
      }
      process.exit(1);
    }

    jsonlPath = join(tracesDir, dirs[0]!, "run.jsonl");
  }

  const lines = readFileSync(jsonlPath, "utf-8").trim().split("\n").filter(Boolean);
  const events = lines.map((l) => JSON.parse(l) as TraceEvent);

  console.log(c(COLORS.bold, `\nTrace replay: ${jsonlPath}`));
  console.log(c(COLORS.dim, `${events.length} events\n`));

  let currentStage = "";

  for (const event of events) {
    const time = formatTimestamp(event.ts);

    switch (event.kind) {
      case "run_start":
        console.log(c(COLORS.bold, `[${time}] RUN START`));
        console.log(`  Issue: ${event.issuePath}`);
        console.log(`  Run ID: ${event.runId}\n`);
        break;

      case "stage_start": {
        currentStage = event.stage;
        const stageColor = STAGE_COLORS[event.stage] ?? COLORS.cyan;
        console.log(c(stageColor, `[${time}] STAGE: ${event.stage.toUpperCase()}`));
        await pauseForInput(`  Press Enter to continue...`);
        break;
      }

      case "stage_end":
        console.log(c(COLORS.dim, `[${time}]   └─ stage complete: ${event.stage}`));
        break;

      case "tool_call": {
        const icon = event.denied ? c(COLORS.red, "✗") : c(COLORS.green, "✓");
        console.log(`  ${icon} [${time}] tool:${event.tool} (${event.role})`);
        break;
      }

      case "gate_verdict": {
        const icon = event.pass ? c(COLORS.green, "✓ PASS") : c(COLORS.red, "✗ FAIL");
        const blocking = event.blocking ? c(COLORS.yellow, " [blocking]") : c(COLORS.dim, " [warn]");
        console.log(`\n  ${icon} gate:${event.gate}${blocking}`);
        if (!event.pass) {
          console.log(c(COLORS.dim, `    ${event.report.split("\n").slice(0, 3).join("\n    ")}`));
        }
        break;
      }

      case "replan":
        console.log(c(COLORS.yellow, `\n[${time}] REPLAN (iteration ${event.iteration})`));
        console.log(`  Reason: ${event.reason}`);
        console.log(c(COLORS.dim, `  ${event.details.split("\n")[0]}`));
        await pauseForInput(`  Press Enter to continue...`);
        break;

      case "run_complete":
        console.log(c(COLORS.green, `\n[${time}] RUN COMPLETE`));
        console.log(`  Branch: ${event.branch}`);
        console.log(`  Commit: ${event.commitHash}`);
        if (event.prUrl) console.log(`  PR: ${event.prUrl}`);
        break;

      case "run_failed":
        console.log(c(COLORS.red, `\n[${time}] RUN FAILED`));
        console.log(`  Reason: ${event.reason}`);
        console.log(c(COLORS.dim, `  ${event.details.split("\n")[0]}`));
        break;
    }
  }

  console.log(c(COLORS.dim, "\nEnd of trace.\n"));
}

async function pauseForInput(prompt: string): Promise<void> {
  if (!process.stdout.isTTY) return;
  process.stdout.write(c(COLORS.dim, prompt));
  await new Promise<void>((resolve) => {
    process.stdin.once("data", () => resolve());
    process.stdin.resume();
    process.stdin.setRawMode?.(true);
  });
  process.stdin.setRawMode?.(false);
  process.stdin.pause();
  process.stdout.write("\n");
}
