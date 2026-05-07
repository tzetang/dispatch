export type Role =
  | "triager"
  | "specifier"
  | "architect"
  | "planner"
  | "tester"
  | "implementer"
  | "reviewer"
  | "releaser";

export type GateConfig = {
  name: string;
  blocking: boolean;
};

export type TargetConfig = {
  dir: string;
  srcDir: string;
  testsDir: string;
  testCommand: string;
  typecheckCommand: string;
  lintCommand: string;
};

export type FactoryConfig = {
  models: Record<Role, string>;
  gates: GateConfig[];
  target: TargetConfig;
  maxReplans: number;
};

const DEEPSEEK = "openrouter/deepseek/deepseek-v3.2";

export const config: FactoryConfig = {
  models: {
    triager: DEEPSEEK,
    specifier: DEEPSEEK,
    architect: DEEPSEEK,
    planner: DEEPSEEK,
    tester: DEEPSEEK,
    implementer: DEEPSEEK,
    reviewer: DEEPSEEK,
    releaser: DEEPSEEK,
  },
  gates: [
    { name: "tests-pass", blocking: true },
    { name: "typecheck", blocking: true },
    { name: "lint", blocking: true },
    { name: "no-test-deletion", blocking: true },
    { name: "no-test-skip", blocking: true },
    { name: "ac-coverage", blocking: true },
    { name: "review", blocking: false },
  ],
  target: {
    dir: "target",
    srcDir: "target/src",
    testsDir: "target/tests",
    testCommand: "bun test",
    typecheckCommand: "tsc --noEmit",
    lintCommand: "bun lint",
  },
  maxReplans: 5,
};
