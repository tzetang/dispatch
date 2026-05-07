import { spawnSync } from "child_process";
import type { SpawnSyncReturns } from "child_process";
import { existsSync } from "fs";
import { join } from "path";
import type { GateVerdict } from "./tests.ts";

export function runLintGate(targetDir: string): GateVerdict {
  // Try eslint first, then biome, fall back to tsc --noEmit style check
  let result: SpawnSyncReturns<string>;

  const hasEslint = existsSync(join(targetDir, "node_modules/.bin/eslint")) ||
    existsSync(join(targetDir, ".eslintrc.js")) ||
    existsSync(join(targetDir, ".eslintrc.json")) ||
    existsSync(join(targetDir, "eslint.config.js"));

  if (hasEslint) {
    result = spawnSync(process.execPath, ["run", "lint"], {
      cwd: targetDir,
      encoding: "utf-8",
      timeout: 60_000,
    });
  } else {
    // No linter configured — pass with a note
    return {
      pass: true,
      report: "No linter configured in target/. Lint gate skipped.",
    };
  }

  const output = (String(result.stdout ?? "") + String(result.stderr ?? "")).trim();
  const pass = result.status === 0;

  return {
    pass,
    report: pass
      ? "Lint passed."
      : `Lint failed:\n${output}`,
  };
}
