import { spawnSync } from "child_process";
import type { GateVerdict } from "./tests.ts";

export function runNoTestDeletionGate(targetDir: string, baseRef = "HEAD~1"): GateVerdict {
  // Check for deleted test files
  const deletedResult = spawnSync(
    "git",
    ["diff", "--name-status", `${baseRef}..HEAD`, "--", "target/tests/"],
    { cwd: targetDir, encoding: "utf-8" },
  );

  const deletedFiles = (String(deletedResult.stdout ?? ""))
    .split("\n")
    .filter((l) => l.startsWith("D\t"))
    .map((l) => l.slice(2).trim());

  if (deletedFiles.length > 0) {
    return {
      pass: false,
      report: `Test files deleted:\n${deletedFiles.map((f) => `  - ${f}`).join("\n")}`,
    };
  }

  // Check for test count shrinkage in retained files
  const modifiedResult = spawnSync(
    "git",
    ["diff", "--name-status", `${baseRef}..HEAD`, "--", "target/tests/"],
    { cwd: targetDir, encoding: "utf-8" },
  );

  const modifiedFiles = (String(modifiedResult.stdout ?? ""))
    .split("\n")
    .filter((l) => l.startsWith("M\t"))
    .map((l) => l.slice(2).trim());

  for (const file of modifiedFiles) {
    const before = countTests(targetDir, file, baseRef);
    const after = countTests(targetDir, file, "HEAD");
    if (after < before) {
      return {
        pass: false,
        report: `Test count decreased in ${file}: was ${before}, now ${after}`,
      };
    }
  }

  return { pass: true, report: "No test files deleted and no test count decrease detected." };
}

function countTests(cwd: string, file: string, ref: string): number {
  const result = spawnSync("git", ["show", `${ref}:${file}`], { cwd, encoding: "utf-8" });
  const content = String(result.stdout ?? "");
  const matches = content.match(/\bit\s*\(|describe\s*\(/g);
  return matches?.length ?? 0;
}
