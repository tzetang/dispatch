import { createStep } from "@mastra/core/workflows";
import { z } from "zod";
import { spawnSync } from "child_process";

export type VerifyRedResult =
  | { pass: true }
  | { pass: false; reason: "tests-tautological" | "tests-import-error"; details: string };

export type VerifyRedInput = { directory: string; testFiles: string[] };

export function runVerifyRed(input: VerifyRedInput): VerifyRedResult {
  const result = spawnSync(
    process.execPath,
    ["test", ...input.testFiles],
    { cwd: input.directory, encoding: "utf-8", timeout: 60_000 },
  );

  const output = String(result.stdout ?? "") + String(result.stderr ?? "");

  if (result.status === 0) {
    return { pass: false, reason: "tests-tautological", details: "All tests passed before implementation — tests are tautological or implementation already exists." };
  }

  const importErrorPatterns = [/Cannot find module/, /Module not found/, /SyntaxError/, /ReferenceError.*is not defined/, /error TS\d+/];
  const hasOnlyImportErrors = importErrorPatterns.some((p) => p.test(output)) &&
    !output.includes("AssertionError") && !output.includes("Expected") &&
    !output.includes("toBe") && !output.includes("toEqual");

  if (hasOnlyImportErrors) {
    return { pass: false, reason: "tests-import-error", details: `Tests fail due to import/syntax errors, not assertion mismatches:\n${output.slice(0, 500)}` };
  }

  return { pass: true };
}

export const verifyRedStep = createStep({
  id: "verify_red",
  description: "Assert that newly added tests fail with non-trivial assertion errors",
  inputSchema: z.object({
    directory: z.string(),
    testFiles: z.array(z.string()),
  }),
  outputSchema: z.discriminatedUnion("pass", [
    z.object({ pass: z.literal(true) }),
    z.object({
      pass: z.literal(false),
      reason: z.enum(["tests-tautological", "tests-import-error"]),
      details: z.string(),
    }),
  ]),
  async execute({ inputData }) {
    const result = spawnSync(
      process.execPath,
      ["test", ...inputData.testFiles],
      {
        cwd: inputData.directory,
        encoding: "utf-8",
        timeout: 60_000,
      },
    );

    const output = String(result.stdout ?? "") + String(result.stderr ?? "");

    if (result.status === 0) {
      return {
        pass: false as const,
        reason: "tests-tautological" as const,
        details: "All tests passed before implementation — tests are tautological or implementation already exists.",
      };
    }

    // Check for import/syntax errors — these are not meaningful test failures
    const importErrorPatterns = [
      /Cannot find module/,
      /Module not found/,
      /SyntaxError/,
      /ReferenceError.*is not defined/,
      /error TS\d+/,
    ];

    const hasOnlyImportErrors = importErrorPatterns.some((p) => p.test(output)) &&
      !output.includes("AssertionError") &&
      !output.includes("Expected") &&
      !output.includes("toBe") &&
      !output.includes("toEqual");

    if (hasOnlyImportErrors) {
      return {
        pass: false as const,
        reason: "tests-import-error" as const,
        details: `Tests fail due to import/syntax errors, not assertion mismatches:\n${output.slice(0, 500)}`,
      };
    }

    // Tests fail with non-trivial assertion errors — this is what we want
    return { pass: true as const };
  },
});
