# Role Prompts

Each file in this directory is the system prompt for one role agent. Roles map 1:1 to Mastra workflow steps.

## Roles and Their Responsibilities

| Role | Single responsibility | Write targets |
|---|---|---|
| `triager` | Decide if issue is actionable | none |
| `specifier` | Issue → structured spec with ACs | `openspec/changes/*/proposal.md` |
| `architect` | Spec → affected slice + design notes | `openspec/changes/*/design.md` |
| `planner` | Spec + design → manifest | none (structured output only) |
| `tester` | ACs → failing tests | `target/tests/**` |
| `implementer` | Make tests pass | `target/src/**` |
| `reviewer` | Diff vs ACs → quality verdict | none |
| `releaser` | Compose commit + branch + PR | git ops |

## Tool Allowlist Rationale

### Why triager, planner, reviewer get no writes

These roles consume information and produce decisions. Allowing writes would blur their single responsibility and create opportunities for the agent to shortcut the process (e.g., a planner that directly writes code instead of planning).

### Why tester is forbidden from target/src/**

Test-honesty is the key invariant of the TDD pipeline. If the tester can edit implementation, it can write code that makes its own tests pass trivially, defeating the purpose of `verify_red`.

### Why implementer is forbidden from target/tests/**

Symmetrically, the implementer must not be able to weaken tests to make them pass. Tool-level denial is stronger than prompt-level instruction — the model cannot rationalize its way around a permission deny.

### Why bash permissions matter

Bash can be used to modify files indirectly (e.g., `echo "..." >> file.ts`). Roles with write access have bash enabled but restricted by the system prompt. Roles with no write access have bash disabled entirely.

## Extending Prompts

When tuning a role, edit only the role's `.md` file. The `Expected Output Schema` section is the contract consumed by downstream steps — changing it requires updating the corresponding Zod schema in `factory/roles/<role>.ts`.
