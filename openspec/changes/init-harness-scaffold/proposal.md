## Why

Building software directly with a coding agent works for one-off tasks but breaks down for repeated, quality-sensitive product work — agents drift, tests get gamed, and there is no audit trail when a run goes sideways. The "agentic delivery factory" pattern (single-responsibility agents driving issues through a state machine with deterministic gates) was demonstrated publicly in May 2026 to ship production features daily without humans typing application code. To **learn** that pattern by running, reading, and tuning a working scaffold, we need a small, readable harness that uses commodity open-source frameworks instead of being hand-rolled.

This change bootstraps that scaffold. Priority is **learning velocity** over production-readiness, and **reusability across product seeds** (drop a new product idea into `target/` and the harness drives it).

## What Changes

- Add a Mastra-based workflow orchestrator with seven role agents (triager, specifier, architect, planner, tester, implementer, reviewer, releaser), each with a single responsibility and a tool allowlist enforced at the OpenCode permission layer
- Add a TDD-shaped pipeline: `write_tests` runs before `implement`; the implementer is **forbidden** at the tool layer from editing tests or specs
- Add a `verify_red` sanity step that asserts new tests fail before implementation begins (catches tautological tests)
- Add a gate registry combining deterministic gates (tests-pass, typecheck, lint, no-test-deletion, no-test-skip, ac-coverage) and one LLM gate (review, warning-only in v1)
- Add a JSONL trace recorder and `factory replay` command so failed runs can be studied step-by-step
- Add a `factory` CLI with subcommands: `init`, `run <issue>`, `replay <trace>`, `gate <name>`
- Add a placeholder `target/` package and a sample `issues/` markdown so the kernel boots end-to-end out of the box
- Add `factory.config.ts` mapping role → model so per-role provider/model swapping is config-only

## Capabilities

### New Capabilities

- `agentic-harness`: A reusable scaffold that drives a markdown issue through analysis → planning → TDD-shaped implementation → gating → PR creation, using a Mastra workflow over OpenCode worker sessions, with single-responsibility role agents and integrity gates that prevent test gaming.

### Modified Capabilities

(none — fresh project)

## Impact

- **New deps:** `@mastra/core`, `@opencode-ai/sdk`, `zod`, `bun-types` (TS/Bun runtime)
- **New top-level dirs:** `factory/` (the harness), `target/` (placeholder product), `issues/` (markdown inputs), `traces/` (JSONL outputs)
- **OpenSpec:** the harness writes specs into `openspec/changes/<n>/` during the analyze stage — runtime usage of the existing OpenSpec scaffolding
- **No external infrastructure:** v1 runs on a developer laptop. GitHub Actions wrapper, live-stack verification, Kanban board, and Slack ingestion are deferred to later proposals.
- **Cost:** every stage is a model call; per-role model assignment lets cheap models cover triage/planning while premium models cover impl/review.
