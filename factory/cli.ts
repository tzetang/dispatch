#!/usr/bin/env bun
import { parseArgs } from "util";

const { positionals, values } = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    "strict-review": { type: "boolean", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
  allowPositionals: true,
});

const [subcommand, ...subArgs] = positionals;

if (values.help || !subcommand) {
  printHelp();
  process.exit(0);
}

switch (subcommand) {
  case "run":
    await runCommand(subArgs, values);
    break;
  case "replay":
    await replayCommand(subArgs);
    break;
  case "gate":
    await gateCommand(subArgs);
    break;
  case "init":
    await initCommand(subArgs);
    break;
  default:
    console.error(`Unknown subcommand: ${subcommand}`);
    printHelp();
    process.exit(1);
}

async function runCommand(
  args: string[],
  flags: Record<string, string | boolean | undefined>,
): Promise<void> {
  const issuePath = args[0];
  if (!issuePath) {
    console.error("Usage: factory run <issue-path>");
    process.exit(1);
  }

  const { run } = await import("./workflow.ts");
  const strictReview = flags["strict-review"] === true;

  await run({ issuePath, strictReview });
}

async function replayCommand(args: string[]): Promise<void> {
  const traceId = args[0];
  if (!traceId) {
    console.error("Usage: factory replay <trace-id>");
    process.exit(1);
  }

  const { replay } = await import("./trace/replay.ts");
  await replay(traceId);
}

async function gateCommand(args: string[]): Promise<void> {
  const gateName = args[0];
  if (!gateName) {
    console.error("Usage: factory gate <gate-name> [--manifest <path>]");
    process.exit(1);
  }

  const { runGate } = await import("./gates/runner.ts");
  const exitCode = await runGate(gateName);
  process.exit(exitCode);
}

async function initCommand(_args: string[]): Promise<void> {
  console.log("factory init: not yet implemented in v1");
  process.exit(0);
}

function printHelp(): void {
  console.log(`
factory — agentic delivery harness

USAGE
  factory <subcommand> [options]

SUBCOMMANDS
  run <issue>       Drive an issue markdown end-to-end through the workflow
  replay <trace>    Walk a past run's JSONL trace in the terminal
  gate <name>       Run a single gate against the current target/ state
  init              Re-bootstrap target/ from a template (v1: not implemented)

OPTIONS
  --strict-review   Promote the review gate from warning-only to blocking (run only)
  -h, --help        Show this help
`.trim());
}
