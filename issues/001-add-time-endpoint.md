# Issue 001: Add Time Endpoint

## Summary

Add a `currentTime()` function to the target package that returns the current ISO 8601 timestamp string.

## Background

The placeholder target currently only has a `greet` function. To exercise the full harness pipeline (triage → spec → plan → tests → implement → gates → release), we need a concrete feature request with testable acceptance criteria.

## Acceptance Criteria

**AC-1**: `currentTime()` returns a string matching the ISO 8601 datetime format (`YYYY-MM-DDTHH:mm:ss.sssZ`).

- Condition: When `currentTime()` is called, it returns a string that passes `new Date(result).toISOString() === result`.

**AC-2**: `currentTime()` returns a value close to the actual current time.

- Condition: When `currentTime()` is called, the returned datetime is within 1 second of `new Date().toISOString()`.

**AC-3**: `currentTime()` is exported from `target/src/time.ts` and importable by consumers.

- Condition: `import { currentTime } from "../src/time.ts"` resolves without error and `typeof currentTime === "function"`.

## Out of Scope

- Timezone formatting beyond UTC
- Mocking/stubbing the clock
- Any HTTP server or REST endpoint wiring
