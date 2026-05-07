import { spawnSync } from "child_process";
import type { GateVerdict } from "./tests.ts";

export function runTypecheckGate(targetDir: string): GateVerdict {
  const result = spawnSync(process.execPath, ["x", "tsc", "--noEmit"], {
    cwd: targetDir,
    encoding: "utf-8",
    timeout: 60_000,
  });

  const output = (String(result.stdout ?? "") + String(result.stderr ?? "")).trim();
  const pass = result.status === 0;

  return {
    pass,
    report: pass
      ? "TypeScript check passed with no diagnostics."
      : `TypeScript errors:\n${output}`,
  };
}
