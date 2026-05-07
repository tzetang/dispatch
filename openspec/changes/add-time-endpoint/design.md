# Design: Add Time Endpoint

## Context

The target package currently contains only a `greet` function in `target/src/hello.ts` with corresponding tests in `target/tests/hello.test.ts`. The package uses TypeScript with Bun as the runtime and test runner, configured in `target/package.json`.

This change adds a `currentTime()` function that returns an ISO 8601 formatted timestamp string. The function should be testable, exported for consumers, and follow the existing project structure patterns.

## Goals / Non-Goals

**Goals:**
- Add `currentTime()` function that returns UTC timestamp in `YYYY-MM-DDTHH:mm:ss.sssZ` format
- Export function from `target/src/time.ts` for external consumption
- Create corresponding tests in `target/tests/time.test.ts` verifying the acceptance criteria
- Maintain existing project structure and development workflow

**Non-Goals:**
- Timezone conversion or localization
- Mocking/stubbing of system clock
- HTTP/REST endpoint implementation
- Any functionality beyond the basic time function

## Decisions

### D1. Implementation approach
The `currentTime()` function will use `new Date().toISOString()` to obtain an ISO 8601 formatted UTC timestamp. This native JavaScript method directly satisfies AC-1 (ISO 8601 format) and AC-2 (accurate within 1 second).

### D2. File structure
Following the existing pattern:
- Create `target/src/time.ts` with `export function currentTime(): string`
- Create `target/tests/time.test.ts` with tests for AC-1, AC-2, and AC-3
- No modifications needed to package.json as it already has `"type": "module"` and `"test": "bun test"`

### D3. Test design
Tests will verify:
- Returned string matches ISO 8601 format (using `new Date(result).toISOString() === result`)
- Returned time is within 1 second of actual time (using `Math.abs(new Date(result).getTime() - Date.now()) < 1000`)
- Function is exported and callable (import test)

### D4. Export strategy
The function will be exported as a named export from `target/src/time.ts`, consistent with the existing `greet` function export pattern from `target/src/hello.ts`.

## Technical Considerations

**Time accuracy:** Using `Date.now()` for comparison in tests ensures millisecond precision while `toISOString()` provides the required format.

**Testing approach:** Tests will use `bun:test` framework as established in the existing `hello.test.ts`. 

**Edge cases:** None beyond the basic requirements - function always returns a string, always valid ISO 8601.

## Affected Files

Primary:
- `target/src/time.ts` (new) - implementation file
- `target/tests/time.test.ts` (new) - test file

Secondary (monitoring):
- No changes to existing files needed
- Package structure remains intact

## Implementation Notes

The implementation is straightforward:
1. Create `target/src/time.ts` with a single exported function
2. Create `target/tests/time.test.ts` with three test cases
3. Run `bun test` to verify all tests pass
4. Verify no regressions to existing `greet` function tests

Following this design ensures the change integrates cleanly with the existing target package while satisfying all acceptance criteria.