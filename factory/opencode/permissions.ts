import type { Role } from "../../factory.config.ts";

export type PermissionConfig = {
  tools: Record<string, boolean>;
  allowedWritePaths: string[];
  deniedWritePaths: string[];
};

// Tool IDs used by OpenCode sessions
const READ_TOOLS = {
  read_file: true,
  list_files: true,
  find_text: true,
  find_files: true,
  find_symbols: true,
};

const WRITE_TOOLS = {
  write_file: true,
  edit_file: true,
  multi_edit_file: true,
};

const BASH_TOOLS = {
  bash: true,
};

const WEB_TOOLS = {
  webfetch: true,
};

const NO_WRITES: Record<string, boolean> = {
  ...READ_TOOLS,
  ...BASH_TOOLS,
  write_file: false,
  edit_file: false,
  multi_edit_file: false,
};

const TESTER_PERMISSIONS: PermissionConfig = {
  tools: {
    ...READ_TOOLS,
    ...WRITE_TOOLS,
    ...BASH_TOOLS,
  },
  allowedWritePaths: ["target/tests/**"],
  deniedWritePaths: ["target/src/**", "openspec/**", "factory/**"],
};

const IMPLEMENTER_PERMISSIONS: PermissionConfig = {
  tools: {
    ...READ_TOOLS,
    ...WRITE_TOOLS,
    ...BASH_TOOLS,
  },
  allowedWritePaths: ["target/src/**"],
  deniedWritePaths: ["target/tests/**", "openspec/**", "factory/**"],
};

export const ROLE_PERMISSIONS: Record<Role, PermissionConfig> = {
  triager: {
    tools: { ...READ_TOOLS, ...WEB_TOOLS, write_file: false, edit_file: false, multi_edit_file: false, bash: false },
    allowedWritePaths: [],
    deniedWritePaths: ["**"],
  },
  specifier: {
    tools: { ...READ_TOOLS, ...WRITE_TOOLS, bash: false },
    allowedWritePaths: ["openspec/changes/*/proposal.md"],
    deniedWritePaths: ["target/**", "factory/**"],
  },
  architect: {
    tools: { ...READ_TOOLS, ...WRITE_TOOLS, bash: false },
    allowedWritePaths: ["openspec/changes/*/design.md"],
    deniedWritePaths: ["target/**", "factory/**"],
  },
  planner: {
    tools: { ...READ_TOOLS, bash: false, write_file: false, edit_file: false, multi_edit_file: false },
    allowedWritePaths: [],
    deniedWritePaths: ["**"],
  },
  tester: TESTER_PERMISSIONS,
  implementer: IMPLEMENTER_PERMISSIONS,
  reviewer: {
    tools: { ...READ_TOOLS, ...BASH_TOOLS, write_file: false, edit_file: false, multi_edit_file: false },
    allowedWritePaths: [],
    deniedWritePaths: ["**"],
  },
  releaser: {
    tools: { ...READ_TOOLS, ...BASH_TOOLS, write_file: false, edit_file: false, multi_edit_file: false },
    allowedWritePaths: [],
    deniedWritePaths: ["**"],
  },
};

export function getToolsForRole(role: Role): Record<string, boolean> {
  return ROLE_PERMISSIONS[role].tools;
}
