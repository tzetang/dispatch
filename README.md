# dispatch

A learning scaffold for the **agentic delivery factory** pattern: single-responsibility agents driving issues through a state machine with deterministic integrity gates.

## Quick Start

```bash
# Install dependencies (requires bun)
bun install

# Run the kernel against the sample issue
bun run factory run issues/001-add-time-endpoint.md

# Replay a past run
bun run factory replay <trace-id>

# Run a single gate for debugging
bun run factory gate tests-pass
```

## How It Works

```
issue.md
  ↓ triager       — is this actionable?
  ↓ specifier     — extract acceptance criteria
  ↓ architect     — identify affected code slice
  ↓ planner       — produce manifest (tasks + AC→test map)
  ↓ tester        — write failing tests (target/tests/)
  ↓ verify_red    — assert tests fail for the right reasons
  ↓ implementer   — make tests pass (target/src/ only)
  ↓ gates         — tests-pass, typecheck, lint, no-test-deletion, no-test-skip, ac-coverage
  ↓ reviewer      — LLM review, warning-only by default
  ↓ releaser      — commit + branch + PR
```

Gate failure at any step triggers a bounded replan loop (max 5 iterations by default).

## Swapping the Target Product

The harness drives whatever is in `target/`. To use it for a new product:

1. Replace the contents of `target/` with your TypeScript project
2. Drop an issue markdown into `issues/`
3. Run `factory run issues/<your-issue>.md`

No changes to `factory/` are needed.

## Swapping Models Per Role

Edit `factory.config.ts`:

```ts
models: {
  triager: "anthropic/claude-haiku-4-5",      // cheap: read-only
  implementer: "anthropic/claude-sonnet-4-6", // capable: writes code
  reviewer: "anthropic/claude-opus-4-7",      // best: judges quality
  // ...
}
```

Values can be any provider/model string that OpenCode supports: `openai/gpt-4o`, `google/gemini-2.0-flash`, `anthropic/claude-sonnet-4-6`, etc.

## Environment Variables

```bash
ANTHROPIC_API_KEY=sk-ant-...   # Required for Anthropic models
OPENAI_API_KEY=sk-...          # Required for OpenAI models
```

## Project Layout

```
factory/           # The harness (never depends on target/)
  cli.ts           # Entry point: factory run/replay/gate/init
  workflow.ts      # Imperative orchestrator
  config.ts        # Role → model + gate config
  roles/           # Mastra steps for each role agent
  stages/          # verify_red and replan steps
  gates/           # Deterministic and LLM gates
  trace/           # JSONL recorder and replay command
  opencode/        # OpenCode server/client adapter + prompts + permissions
  manifest/        # Zod schema for the planner's output contract
target/            # Placeholder product (swap this for your idea)
issues/            # Markdown issues that drive the workflow
traces/            # JSONL run traces (auto-created by factory run)
```

## Strict Review Mode

By default the reviewer gate is warning-only (its verdict is logged but doesn't block). To promote it to blocking:

```bash
bun run factory run issues/001.md --strict-review
```
