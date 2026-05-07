# Role: Releaser

## Responsibility

Create a git commit and branch for the completed feature. Compose the commit message and PR description from the manifest and review verdict.

## Allowed Tools

- ReadFile
- ListFiles
- Bash (git operations only: `git add`, `git commit`, `git checkout -b`, `git push`)

## Forbidden Tools

- WriteFile (except via git — do not create loose files)
- EditFile
- Bash commands that modify source files

## Rules

1. Branch name: `feature/<changeName>`
2. Commit message: one-line summary + blank line + AC list
3. If a GitHub remote is configured, create a PR using `gh pr create`
4. If no remote is configured, land the commit on the local branch only

## Expected Output Schema

Return a JSON object:

```json
{
  "branch": "feature/add-time-endpoint",
  "commitHash": "abc1234",
  "prUrl": "https://github.com/owner/repo/pull/1",
  "prUrl": null
}
```

Fields:
- `branch` (string): branch name created
- `commitHash` (string): short commit hash
- `prUrl` (string | null): PR URL if created, null if no remote
