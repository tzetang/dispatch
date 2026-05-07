import { spawnSync } from "child_process";
import type { GateVerdict } from "./tests.ts";

const SKIP_PATTERNS = [
  /\.skip\s*\(/,
  /\bxit\s*\(/,
  /\bxdescribe\s*\(/,
  /\bxtest\s*\(/,
  /\bxfail\b/,
  /it\.todo\s*\(/,
  /describe\.skip\s*\(/,
  /test\.skip\s*\(/,
];

export function runNoTestSkipGate(targetDir: string, baseRef = "HEAD~1"): GateVerdict {
  const diffResult = spawnSync(
    "git",
    ["diff", `${baseRef}..HEAD`, "--", "target/tests/"],
    { cwd: targetDir, encoding: "utf-8" },
  );

  const diff = String(diffResult.stdout ?? "");
  const addedLines = diff
    .split("\n")
    .filter((l) => l.startsWith("+") && !l.startsWith("+++"));

  const violations: string[] = [];
  for (const line of addedLines) {
    for (const pattern of SKIP_PATTERNS) {
      if (pattern.test(line)) {
        violations.push(line.slice(1).trim());
        break;
      }
    }
  }

  if (violations.length > 0) {
    return {
      pass: false,
      report: `Skip/todo patterns added to test files:\n${violations.map((v) => `  ${v}`).join("\n")}`,
    };
  }

  return { pass: true, report: "No skip or todo patterns added to test files." };
}
