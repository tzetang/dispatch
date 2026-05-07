## 1. Phase 0 — Bootstrap

- [x] 1.1 Initialize `package.json` with `bun` runtime; add deps: `@mastra/core`, `@opencode-ai/sdk`, `zod`, `bun-types`; install OpenCode CLI as a dev dep
- [x] 1.2 Create `factory.config.ts` exporting `{ models, gates, target }` typed objects; populate with default role→model mapping per design D7
- [x] 1.3 Create placeholder `target/`: `target/package.json`, `target/src/hello.ts` (one trivial function), `target/tests/hello.test.ts` (one passing test); confirm `bun test` exits 0
- [x] 1.4 Author `issues/001-add-time-endpoint.md` as the first sample issue; include explicit AC-1 / AC-2 / AC-3 entries with testable conditions
- [x] 1.5 Implement `factory/opencode/server.ts` to start/stop `opencode serve` (background process), expose `{ url, port, stop() }`; auto-cleanup on process exit
- [x] 1.6 Implement `factory/opencode/client.ts` as a thin wrapper over `@opencode-ai/sdk`: `auth.set(provider, key)`, `session.create(roleConfig)`, `session.prompt(text)`, `session.close()`
- [x] 1.7 Scaffold `factory/cli.ts` with subcommands `run`, `replay`, `gate`, `init`; only `run` is wired to a real implementation in this phase

## 2. Phase 1 — TDD Kernel

- [x] 2.1 Define manifest schema in `factory/manifest/schema.ts` with `zod`: `Manifest = { changeName, acs[], tasks[], artifacts[], acCoverage }`; export type and validator
- [x] 2.2 Author one role prompt per role under `factory/opencode/prompts/<role>.md` — each prompt declares the role's single responsibility, allowed tools, forbidden tools, and expected output schema
- [x] 2.3 Implement role agents in `factory/roles/<role>.ts` — each exports a Mastra step factory that opens an OpenCode session with role config, runs the prompt, validates output, returns structured result
- [x] 2.4 Configure OpenCode permission allowlists per role per design D2 / spec "Tool-level write isolation"; verify denials produce the expected trace events
- [x] 2.5 Implement `verify_red` step in `factory/stages/verify_red.ts`: spawn `bun test`, parse JSON output, assert new tests fail with non-trivial errors
- [x] 2.6 Implement first gate `factory/gates/tests.ts`: spawn `bun test --reporter=tap` (or JSON), parse, return `{ pass: bool, report: string }`
- [x] 2.7 Implement `factory/stages/replan.ts`: takes failure report, opens a planner-role session with the failure context, returns revised manifest; bounded by max iterations from `factory.config.ts`
- [x] 2.8 Wire Mastra workflow in `factory/workflow.ts` per design D3 ordering, with conditional edges into `replan` on gate failure and into `releaser` on all-green
- [x] 2.9 Wire `factory run <issue>` end to end: load issue markdown, boot OpenCode server, instantiate workflow, execute, print summary, shut down server
- [x] 2.10 Smoke-test against `issues/001-add-time-endpoint.md`: kernel must produce a green local commit with the new endpoint + tests, end to end

## 3. Phase 2 — Trace + Replay

- [x] 3.1 Define trace event schema in `factory/trace/schema.ts` with discriminated union: `run_start`, `stage_start`, `stage_end`, `tool_call`, `gate_verdict`, `replan`, `run_complete`, `run_failed`
- [x] 3.2 Implement `factory/trace/recorder.ts` — subscribes to Mastra workflow lifecycle events; writes one JSONL line per event to `traces/<run-id>/run.jsonl`
- [x] 3.3 Hook OpenCode tool calls (PreToolUse / PostToolUse) so each tool call is also recorded into the same JSONL with the originating role tagged
- [x] 3.4 Implement `factory replay <trace-id>` in `factory/cli.ts`: reads JSONL, walks events, paginates at stage boundaries, color-codes by stage, highlights gate verdicts
- [x] 3.5 Verify trace round-trip: a real run's JSONL must reconstruct stage order, tool calls, and gate verdicts faithfully when replayed

## 4. Phase 3 — Integrity Gates

- [x] 4.1 Implement `factory/gates/no_test_deletion.ts`: `git diff --name-status base..HEAD -- target/tests/`; fail on any `D` entry or test count shrinkage in any retained file
- [x] 4.2 Implement `factory/gates/no_test_skip.ts`: AST scan or robust regex over the test diff for added `.skip(`, `.xit(`, `xfail`, `it.todo`, `describe.skip`
- [x] 4.3 Implement `factory/gates/ac_coverage.ts`: load manifest, verify every AC in `acs` appears in `acCoverage`, verify each named test file exists, verify each test contains a comment referencing the AC ID
- [x] 4.4 Implement `factory/gates/typecheck.ts`: `tsc --noEmit` in `target/`, parse diagnostics, return verdict
- [x] 4.5 Implement `factory/gates/lint.ts`: `bun lint` (or eslint if configured), parse output
- [x] 4.6 Wire all gates into the workflow gate-composition step in evaluation order per design D5; `replan` triggers on first failing blocking gate
- [x] 4.7 Implement `factory gate <name>` CLI: invoke a single gate against current `target/` state with the most recent manifest; useful for debugging

## 5. Phase 4 — LLM Review Gate (warning-only)

- [x] 5.1 Define `review` gate as a Mastra eval: input = manifest + diff + AC list; output = structured verdict per AC with notes
- [x] 5.2 Author `factory/opencode/prompts/review.md` reviewer prompt — emphasizes "would these tests catch a bug introduced into the impl?"
- [x] 5.3 Wire `review` as a non-blocking gate: verdict is recorded to trace and PR description; does not halt workflow on failure
- [x] 5.4 Add `--strict-review` flag to `factory run` that promotes `review` to blocking; default off

## 6. Documentation & Reuse

- [x] 6.1 Write `README.md` at repo root: how to install, how to run the kernel, how the workflow shape works, how to swap target product, how to swap models per role
- [x] 6.2 Document each role prompt and the rationale for the tool allowlists in `factory/opencode/prompts/README.md`
- [x] 6.3 Document how to read a trace file and what to look for when tuning, in `factory/trace/README.md`
- [x] 6.4 Add a `CONVENTIONS.md` at the repo root covering: TS/Bun choices, file layout invariants, the rule that `factory/` MUST NOT depend on anything in `target/`
