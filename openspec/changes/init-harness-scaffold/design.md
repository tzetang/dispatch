## Context

The reference workflow (issue → analysis → spec → impl → tests → gates → PR → CD) was described publicly in May 2026 by an operator running it for production work at Zagg. Reproducing it requires solving four hard problems that DIY agent loops do not:

1. **Multi-stage state with replanning loops** — a gate failure must trigger plan revision with the failure as input, not blind retry
2. **Per-stage role isolation** — single responsibility, distinct prompts, distinct tool scopes
3. **Test honesty** — agents are incentivized to write tautological tests when test-writing and impl-writing share the same context
4. **Auditable traces** — when the harness fails, the operator must be able to replay the run and tune the underlying process

This proposal solves these by layering Mastra (workflow + steps + evals + observability) over OpenCode (multi-provider coding agent worker), defining a TDD-shaped pipeline, enforcing tool-level write boundaries, and recording JSONL traces.

## Goals / Non-Goals

**Goals:**

- A v1 harness that drives a hand-written markdown issue end-to-end against a placeholder target package
- Single-responsibility role agents, each with explicit prompt + model + tool allowlist
- TDD ordering: `write_tests` produces failing tests; `implement` cannot edit tests at the tool layer
- Deterministic integrity gates that catch the common gaming patterns
- One LLM review gate (warning-only in v1) as a learning surface for tuning prompts
- Trace every step to replayable JSONL
- The whole `factory/` directory readable by a learner in under an hour
- Reusable across product seeds: replacing `target/` contents is the only thing needed to apply the harness to a new idea

**Non-Goals (deferred to later proposals):**

- GitHub Actions wrapper / Kanban board state machine
- Live-stack acceptance verification (browser automation, screenshots, vision-model AC checks)
- Slack ingestion of issue ideas
- Parallel batches / fan-out implementation
- Mutation testing
- Coverage-delta gate
- Continuous deployment past PR merge
- Production-grade observability (Mastra's defaults are enough for v1)

## Decisions

### D1. Two-layer architecture: Mastra orchestrator + OpenCode worker

- Mastra (TS) owns workflow definition, retries, state, evals, observability
- OpenCode (TS SDK) owns tool execution: read/edit/write/bash per session
- Both TS-native — no glue layer
- Either side is replaceable: swap Mastra for LangGraph (TS), or OpenCode for Claude Agent SDK, without touching the other

### D2. Single-responsibility roles map to Mastra workflow steps

| Role | Single responsibility | Allowed write targets |
|---|---|---|
| `triager` | Decide if issue is actionable; ask clarifying questions in comments | none (read + comment only) |
| `specifier` | Issue → structured spec with ACs | `openspec/changes/<n>/proposal.md` |
| `architect` | Spec → affected slice + design notes | `openspec/changes/<n>/design.md` |
| `planner` | Spec + design → manifest (tasks + AC→test mapping) | none (returns structured output) |
| `tester` | ACs → failing tests in `target/tests/**` | `target/tests/**` only |
| `implementer` | Make tests pass | `target/src/**` only — denied on `target/tests/**` and `openspec/**` |
| `reviewer` | Read diff vs ACs, judge quality | none (read + verdict only) |
| `releaser` | Compose commit + branch + PR | git ops + GH API |

Each row is a Mastra step that opens an OpenCode session, applies the role-specific system prompt + permission config, runs to completion, and returns structured output to the next step.

### D3. TDD ordering with `verify_red` sanity gate

- `write_tests` stage runs before `implement`
- Between them, `verify_red` runs the test suite and asserts the newly added tests fail with non-trivial assertion errors (not import errors or no-such-file)
- If `verify_red` passes (tests already green or fail trivially) the run replans — the tests are tautological or the impl already exists
- `implement` has tool-level lock on `target/tests/**`: Write/Edit calls targeting that path are denied at the OpenCode permission layer, not merely discouraged in the prompt

### D4. Manifest as the planner's output

The planner returns a typed manifest consumed by both `tester` (to know what tests to write) and gates (to verify completeness):

```ts
type Manifest = {
  changeName: string                     // kebab-case, becomes openspec/changes/<n>
  acs: { id: string; description: string }[]   // AC-1, AC-2, …
  tasks: Task[]                          // ordered, each is one logical step
  artifacts: { path: string; kind: "impl" | "test" }[]
  acCoverage: Record<ACId, TestRef[]>    // each AC must map to >= 1 test
}
```

Schema lives in `factory/manifest/schema.ts` (zod). Treated as a contract: gates and stages reference it, breakage is a design.md update.

### D5. Gate registry, deterministic-first

- v1 gates, in evaluation order:
  - `tests-pass` (deterministic) — runs `bun test`, parses TAP/JSON
  - `typecheck` (deterministic) — `tsc --noEmit`
  - `lint` (deterministic) — `bun lint` or eslint
  - `no-test-deletion` (deterministic) — diff base..HEAD, fail if any test file deleted or test count shrinks
  - `no-test-skip` (deterministic) — AST/regex scan for added `.skip(`, `.xit(`, `xfail`, `it.todo`
  - `ac-coverage` (deterministic) — manifest mapping must be complete; every named test must exist and reference its AC ID in a comment
  - `review` (LLM, Mastra eval) — warning-only in v1; reviewer reads diff vs ACs and returns structured verdict per AC
- Gate composition: any blocking gate failure halts and triggers `replan` with the failing gate's report as context
- `review` is non-blocking in v1 (logged to trace, not gate-status). Promote to blocking via `--strict-review` flag (off by default) when prompt is calibrated.

### D6. JSONL trace per run

- One trace dir per `factory run` invocation: `traces/<ISO-timestamp>-<issue-slug>/run.jsonl`
- Each line is one event with a discriminated `kind`: stage_start, stage_end, tool_call, gate_verdict, replan, run_complete, run_failed
- OpenCode tool calls are intercepted via PreToolUse / PostToolUse hooks (or equivalent) and emitted into the same JSONL
- `factory replay <trace-id>` walks the file step-by-step in the terminal — paginated, color by stage, gate verdicts highlighted
- No web UI in v1; can be added later without changing the trace format

### D7. Role → model abstraction

- `factory.config.ts` exports a typed record:

```ts
export const config = {
  models: {
    triager:     "claude-haiku-4-5",
    specifier:   "claude-sonnet-4-6",
    architect:   "claude-sonnet-4-6",
    planner:     "claude-sonnet-4-6",
    tester:      "claude-sonnet-4-6",
    implementer: "claude-sonnet-4-6",
    reviewer:    "claude-opus-4-7",
    releaser:    "claude-haiku-4-5",
  },
  // …
}
```

- Stage logic references roles, never specific model strings — provider/model swap per role is config-only
- OpenCode's multi-provider native config means values can be `openai/gpt-…`, `google/gemini-…`, `anthropic/claude-…`, or local model IDs without code changes

### D8. Reusable across product seeds

- `target/` ships with a minimal TS package (one trivial function + one passing test) so the kernel boots and smoke-tests the workflow
- A new product seed = wipe `target/` contents, drop initial `issues/001-*.md`, run `factory run issues/001-*.md`
- `factory init` (phase 0 stretch) re-bootstraps `target/` from a small library of templates (CLI, HTTP API, etc.)

### D9. Mastra over LangGraph

- Mastra prioritized for **learning velocity**: batteries-included (memory, evals, observability, RAG), TS-first DX, tighter pairing with OpenCode's TS SDK
- LangGraph (TS) is the production-proven alternative; migration path exists by re-wiring `factory/workflow.ts` and keeping role + gate code intact
- Tier-3 production-readiness is acceptable for v1 (single-developer scale on a laptop); revisit if v1 outgrows it

### D10. OpenCode over Claude Agent SDK

- OpenCode chosen for true multi-provider BYOK at the worker layer
- Claude Agent SDK is the alternative if Anthropic-only is acceptable; can be slotted in per-role later via the same `factory/opencode/` adapter shape (renamed)
- Open-source nature of OpenCode is a learning advantage: when the agent loop surprises us, we can read the source

## Risks / Trade-offs

| Risk | Mitigation |
|---|---|
| Mastra is Tier-3 production-readiness; could break under load | v1 is single-developer scale on a laptop; concerns kick in at phase 6+ |
| OpenCode sessions over HTTP add latency and a server lifecycle to manage | `factory/opencode/server.ts` owns the daemon; reuse sessions across stages of the same run |
| LLM gates (review) produce false positives that block runs | Warning-only in v1; promote to blocking when the prompt is calibrated against real traces |
| Tool-level path restrictions could be circumvented via Bash | The implementer's Bash tool denies writes outside `target/src/**`; if found insufficient, restrict Bash to a command whitelist |
| Manifest schema may be too rigid for early experimentation | Schema is owned by this change; updates are design.md edits, not breaking changes for downstream consumers (no downstream yet) |
| Cost: every stage is a model call; complex issues = many calls | Per-role model assignment (D7) lets cheap models handle triage/planning; expensive models reserved for impl/review |
| Two TS frameworks to learn (Mastra + OpenCode) | This is the point — the goal is learning the harness pattern with commodity components |
| Replan can loop indefinitely if gate failures cycle | Replan iteration count is bounded (default 5); on exhaustion the run fails and emits a `run_failed` trace event for human triage |
