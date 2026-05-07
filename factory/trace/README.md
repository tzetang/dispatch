# Trace Files

Every `factory run` produces a trace directory at `traces/<ISO-timestamp>-<issue-slug>/run.jsonl`.

## Reading a Trace

Each line is a JSON object with a `kind` discriminator:

```jsonl
{"kind":"run_start","ts":1746619200000,"runId":"a1b2c3d4","issuePath":"issues/001.md","issueSlug":"001-add-time-endpoint"}
{"kind":"stage_start","ts":1746619201000,"runId":"a1b2c3d4","stage":"triage"}
{"kind":"stage_end","ts":1746619205000,"runId":"a1b2c3d4","stage":"triage","output":{"actionable":true,...}}
{"kind":"tool_call","ts":1746619203000,"runId":"a1b2c3d4","role":"triager","tool":"read_file","input":{"path":"issues/001.md"}}
{"kind":"gate_verdict","ts":1746619280000,"runId":"a1b2c3d4","gate":"tests-pass","pass":true,"report":"...","blocking":true}
{"kind":"run_complete","ts":1746619300000,"runId":"a1b2c3d4","branch":"feature/add-time-endpoint","commitHash":"abc1234","prUrl":null}
```

## Event Kinds

| Kind | When emitted |
|---|---|
| `run_start` | Workflow begins |
| `stage_start` | A role agent or gate stage begins |
| `stage_end` | A stage completes with its output |
| `tool_call` | An OpenCode tool call completes (read or write) |
| `gate_verdict` | A gate returns its pass/fail verdict |
| `replan` | A gate failure or tautological tests trigger replanning |
| `run_complete` | Workflow completed successfully |
| `run_failed` | Workflow failed (replan limit, unexpected error, etc.) |

## Replaying a Run

```bash
factory replay 001-add-time-endpoint
```

The replay command reads the JSONL, walks events, and paginates at stage boundaries. Use it to:

- See which stage took the most time (compare `stage_start` / `stage_end` `ts` fields)
- Understand which tools each role called
- Review gate verdicts and failure reports
- Trace replan loops and their reasons

## What to Look for When Tuning

### Tautological tests
Look for `{"kind":"replan","reason":"tests-tautological"}`. The tester wrote tests that pass before implementation exists. Tighten the tester prompt to demand specific assertion patterns.

### Import error loops
Look for `{"kind":"replan","reason":"tests-import-error"}`. The tester wrote tests that can't even import — likely a wrong file path or missing stub. Review the tester prompt's path instructions.

### Gate failure loops
Look for repeated `replan` events with `reason:"gate-failed:*"`. The planner keeps producing the same manifest. Add the failure report as explicit context in the replan prompt.

### Tool denials
Look for `{"kind":"tool_call","denied":true}`. These indicate a role trying to write to a path it shouldn't. They're expected for implementer writing to `target/tests/` — if you see unexpected denials, check `factory/opencode/permissions.ts`.
