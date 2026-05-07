# Conventions

## Runtime: TypeScript + Bun

All code is TypeScript. The runtime is Bun — use `bun` for installs, tests, and running scripts. Do not use Node, npm, pnpm, or Vite.

- `bun install` — install deps
- `bun test` — run tests
- `bun run factory <cmd>` — run the CLI

## File Layout Invariants

```
factory/           # Harness only — no product code here
target/            # Product only — no harness imports here
issues/            # Input markdown (human-authored)
traces/            # Output JSONL (machine-generated, not committed)
openspec/          # Change specs and tasks
```

**Critical rule: `factory/` MUST NOT import from `target/`.**

The harness is product-agnostic. It drives `target/` via CLI commands (`bun test`, `tsc --noEmit`) and file system reads. It never imports product code directly. This is what makes the harness reusable across product seeds.

## Module Boundaries

- `factory/opencode/` — adapter for OpenCode SDK. If the worker runtime changes (e.g., swap to Claude Agent SDK), only this directory is touched.
- `factory/roles/` — one file per role. Each file exports a Mastra `createStep` and its input/output schemas.
- `factory/gates/` — one file per gate. Each file exports a pure function `run<Gate>Gate(...)` returning `{ pass, report }`.
- `factory/trace/` — schema, recorder, and replay. Trace format is stable — don't change event shapes without updating the schema.
- `factory/manifest/` — the planner's output contract. Downstream stages and gates import from here.
- `factory/stages/` — multi-step logic that isn't a role or gate (`verify_red`, `replan`).

## Naming Conventions

- Gate functions: `run<PascalCase>Gate` (e.g., `runTestsGate`, `runNoTestDeletionGate`)
- Role steps: `<role>Step` (e.g., `triagerStep`, `implementerStep`)
- Role outputs: `<PascalCase>Output` (e.g., `TriagerOutput`, `ImplementerOutput`)

## Trace Files

Traces in `traces/` are not committed to version control. They are ephemeral outputs for debugging. Add `traces/` to `.gitignore`.

## Adding a New Gate

1. Create `factory/gates/<gate-name>.ts` with a `run<Name>Gate(...)` function
2. Add the gate to `config.gates` in `factory.config.ts` with `blocking: true|false`
3. Handle the gate name in the `switch` in `factory/gates/runner.ts`

## Adding a New Role

1. Create `factory/opencode/prompts/<role>.md` with responsibility, tool list, and output schema
2. Create `factory/roles/<role>.ts` with a `createStep`-based step
3. Add the role to the `Role` union in `factory.config.ts` and `config.models`
4. Add permission config in `factory/opencode/permissions.ts`
5. Wire the step into `factory/workflow.ts`
