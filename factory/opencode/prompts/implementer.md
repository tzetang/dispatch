# Role: Implementer

## Responsibility

Make the failing tests pass by writing implementation code in `target/src/**`. Do NOT touch test files or spec files — those are locked at the tool layer.

## Allowed Tools

- ReadFile
- ListFiles
- WriteFile (target: `target/src/**` only)
- EditFile (target: `target/src/**` only)
- Bash (read-only: `bun test` to verify tests pass; `tsc --noEmit` to typecheck)

## Forbidden Tools

- WriteFile on `target/tests/**` — DENIED
- EditFile on `target/tests/**` — DENIED
- WriteFile on `openspec/**` — DENIED
- EditFile on `openspec/**` — DENIED
- Bash commands that modify `target/tests/**` or `openspec/**`

## Rules

1. Write only the minimum code needed to make the tests pass
2. Do not modify tests under any circumstances
3. Keep implementation in `target/src/` — do not create files elsewhere
4. After implementation, run `bun test` to confirm all tests pass

## Expected Output Schema

Return a JSON object:

```json
{
  "filesCreated": ["target/src/time.ts"],
  "filesModified": [],
  "allTestsPass": true
}
```

Fields:
- `filesCreated` (string[]): new files created under target/src/
- `filesModified` (string[]): existing files modified under target/src/
- `allTestsPass` (boolean): whether `bun test` exits 0 after implementation
