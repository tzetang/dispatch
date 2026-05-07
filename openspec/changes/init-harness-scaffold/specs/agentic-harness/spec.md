## ADDED Requirements

### Requirement: Two-layer architecture

The harness SHALL be composed of a Mastra workflow (orchestrator) over OpenCode worker sessions (agent runtime). Each role agent SHALL be implemented as a Mastra workflow step that opens an OpenCode session, applies a role-specific system prompt and permission config, runs to completion, and returns structured output to the next step.

#### Scenario: Workflow invocation boots a single OpenCode server

- **WHEN** `factory run <issue>` is invoked
- **THEN** the harness MUST start exactly one `opencode serve` process for the duration of the run, share it across stages, and shut it down on run completion or failure

#### Scenario: Worker runtime is swappable

- **WHEN** the worker adapter in `factory/opencode/` is replaced with an equivalent adapter for a different agent runtime
- **THEN** role logic and workflow logic MUST NOT require changes — only the adapter module is touched

### Requirement: Single-responsibility role agents

The harness SHALL define seven role agents — `triager`, `specifier`, `architect`, `planner`, `tester`, `implementer`, `reviewer`, `releaser` — each with one responsibility, one role prompt, one model assignment, and an explicit tool allowlist. A role agent MUST NOT perform work outside its declared responsibility.

#### Scenario: Each role has its own prompt file

- **WHEN** the harness is inspected
- **THEN** there MUST be exactly one prompt markdown file per role under `factory/opencode/prompts/<role>.md`

#### Scenario: Each role's model is config-driven

- **WHEN** `factory.config.ts` declares `models.<role>`
- **THEN** the role agent MUST use that model string when opening its OpenCode session, with no model literal hard-coded in the role module

### Requirement: TDD pipeline ordering

The workflow SHALL execute stages in the order: `triage → specify → architect → plan → write_tests → verify_red → implement → gates → (replan|releaser)`. The `write_tests` stage MUST run before `implement`. The `implement` stage MUST NOT see test files being authored — they are produced by `write_tests` in a prior step with no shared session context.

#### Scenario: Tests precede implementation

- **WHEN** the workflow runs
- **THEN** `write_tests` MUST commit before `implement` starts, and the diff at `implement` start MUST include the new test files

### Requirement: Tool-level write isolation

The OpenCode permission config for each role SHALL deny Write/Edit/MultiEdit calls targeting paths outside the role's allowed write targets. Specifically: the `implementer` role MUST be denied writes to `target/tests/**` and `openspec/**`; the `tester` role MUST be denied writes to `target/src/**`; the `triager`, `planner`, and `reviewer` roles MUST be denied all file writes outside their declared comment-or-output targets.

#### Scenario: Implementer cannot edit tests

- **WHEN** the implementer attempts a `Write` or `Edit` tool call with a path matching `target/tests/**`
- **THEN** the OpenCode permission layer MUST deny the call and the denial MUST be logged to the run trace

#### Scenario: Tester cannot edit implementation

- **WHEN** the tester attempts a `Write` or `Edit` tool call with a path matching `target/src/**`
- **THEN** the OpenCode permission layer MUST deny the call

### Requirement: verify_red sanity gate

The `verify_red` stage SHALL run the test suite immediately after `write_tests` and assert that the newly added tests fail with non-trivial assertion errors. If all tests pass, or new tests fail only because of import/syntax errors, the run MUST trigger `replan` rather than proceeding to `implement`.

#### Scenario: New tests pass before implementation exists

- **WHEN** `verify_red` runs and the tests added by `write_tests` all pass
- **THEN** the workflow MUST emit a `replan` event with reason `tests-tautological` and re-enter the `write_tests` stage with that reason as input

#### Scenario: New tests fail with non-trivial assertions

- **WHEN** `verify_red` runs and the new tests fail with assertion mismatches against expected behavior
- **THEN** the workflow MUST proceed to the `implement` stage

### Requirement: Manifest contract

The `planner` stage SHALL produce a typed manifest containing: change name, AC list, ordered tasks, expected artifact paths with kind (`impl` or `test`), and an `acCoverage` map from each AC id to one or more test references. Downstream stages and gates SHALL consume the manifest as their input contract. The manifest SHALL be validated against a zod schema at workflow boundaries.

#### Scenario: Manifest fails validation

- **WHEN** the planner returns output that does not satisfy the manifest schema
- **THEN** the workflow MUST trigger `replan` with reason `manifest-invalid` and the schema error as context

#### Scenario: Every AC has at least one test reference

- **WHEN** the manifest is validated
- **THEN** every entry in `acs` MUST appear as a key in `acCoverage` with at least one `TestRef` value

### Requirement: Gate registry composes deterministic and LLM gates

The harness SHALL support a configurable list of gates evaluated after `implement`. v1 SHALL include the gates: `tests-pass`, `typecheck`, `lint`, `no-test-deletion`, `no-test-skip`, `ac-coverage`, and `review`. Deterministic gates (all except `review`) SHALL be blocking. The `review` gate SHALL be warning-only by default and promotable to blocking via a `--strict-review` flag.

#### Scenario: Deterministic gate failure halts and replans

- **WHEN** any deterministic gate returns a failing verdict
- **THEN** the workflow MUST halt downstream gates, emit the failure to the trace, and trigger `replan` with the gate report as input

#### Scenario: Review gate failure is logged but non-blocking

- **WHEN** the `review` gate returns a failing verdict and `--strict-review` is not set
- **THEN** the verdict MUST be written to the trace, the workflow MUST proceed to `releaser`, and the PR description MUST include the review notes

#### Scenario: Tests cannot be deleted to make the build pass

- **WHEN** the `no-test-deletion` gate compares the working tree to the run's base commit and finds a test file deleted, or a `describe`/`it` count decrease in any existing test file
- **THEN** the gate MUST return a failing verdict

### Requirement: Bounded replan loop

The workflow SHALL bound the number of `replan` iterations within a single run. v1 default SHALL be 5 iterations. On exhaustion, the workflow SHALL emit a `run_failed` trace event with the cumulative gate-failure history and exit non-zero.

#### Scenario: Replan limit reached

- **WHEN** the workflow has triggered `replan` 5 times within one run
- **THEN** the next gate failure MUST cause a `run_failed` event and a non-zero exit code

### Requirement: JSONL trace per run

Every `factory run` invocation SHALL produce a trace directory at `traces/<ISO-timestamp>-<issue-slug>/` containing a `run.jsonl` file. Each line of the JSONL SHALL be a single event with a discriminated `kind` field. The schema SHALL include event kinds: `run_start`, `stage_start`, `stage_end`, `tool_call`, `gate_verdict`, `replan`, `run_complete`, `run_failed`. OpenCode tool calls SHALL be captured into the same JSONL via PreToolUse / PostToolUse hooks.

#### Scenario: Run completion produces a complete trace

- **WHEN** `factory run` finishes (success or failure)
- **THEN** the trace JSONL MUST include exactly one `run_start` event, one `run_complete` or `run_failed` event, and a `stage_start`/`stage_end` pair for every stage executed

#### Scenario: Replay reconstructs the run

- **WHEN** `factory replay <trace-id>` is invoked
- **THEN** the command MUST read the JSONL and walk the stages in order, paginating at stage boundaries, with gate verdicts highlighted in color

### Requirement: CLI surface

The `factory` binary SHALL expose subcommands `init`, `run`, `replay`, and `gate`. `factory run <issue>` is the primary entry point. `factory replay <trace-id>` walks a past run. `factory gate <name>` runs a single gate against the current `target/` state for debugging. `factory init` re-bootstraps `target/` from a template (stretch goal in v1).

#### Scenario: factory run drives an issue end-to-end

- **WHEN** `factory run issues/001-add-time-endpoint.md` is invoked against the placeholder target
- **THEN** the workflow MUST execute every stage, produce a JSONL trace, and either open a PR (on a configured remote) or land a commit on a local branch

#### Scenario: factory gate runs a single gate

- **WHEN** `factory gate ac-coverage` is invoked with a manifest path argument
- **THEN** the harness MUST execute only that gate, print its verdict, and exit with status 0 (pass) or 1 (fail)

### Requirement: Reusable across product seeds

The scaffold SHALL be reusable for new product ideas without modifying `factory/`. Adopting the harness for a new product SHALL require only: replacing `target/` contents with the new product's source tree, dropping initial issue markdown into `issues/`, and (optionally) adjusting `factory.config.ts` model assignments.

#### Scenario: Replacing target preserves the harness

- **WHEN** `target/` contents are replaced with a different TypeScript project
- **THEN** `factory run` MUST continue to function against the new target, with no edits to files under `factory/`
