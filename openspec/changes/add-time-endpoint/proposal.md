# Change Proposal: Add Time Endpoint

## Summary
Add a `currentTime()` function to the target package that returns the current ISO 8601 timestamp string.

## Background
The placeholder target currently only has a `greet` function. To exercise the full harness pipeline (triage → spec → plan → tests → implement → gates → release), we need a concrete feature request with testable acceptance criteria.

## Requirements

### Functional Requirements
1. Add a `currentTime()` function that returns the current time as an ISO 8601 formatted string
2. The function should be exported from the target package for consumers
3. The returned time should be accurate to within 1 second of actual system time

### Technical Requirements
1. Function must be implemented in `target/src/time.ts`
2. Function must be exported for external consumption
3. No HTTP server or REST endpoint wiring required
4. No timezone formatting beyond UTC needed
5. No mocking/stubbing the clock required

### Quality Requirements
1. The returned string must be a valid ISO 8601 datetime format (`YYYY-MM-DDTHH:mm:ss.sssZ`)
2. The function must be testable with clear acceptance criteria
3. Implementation must integrate with existing package structure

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
- Any functionality beyond the basic `currentTime()` function

## Implementation Notes
1. Create new file `target/src/time.ts` to contain the `currentTime()` function
2. Export the function from the new module
3. Ensure the function returns a valid ISO 8601 string
4. Add appropriate tests to verify the acceptance criteria
5. Update any package exports if necessary

## Dependencies
None - this is a self-contained feature addition to the existing target package structure.