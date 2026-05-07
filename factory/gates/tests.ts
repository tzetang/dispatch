import { spawnSync } from "child_process";

export type GateVerdict = {
  pass: boolean;
  report: string;
};

export function runTestsGate(targetDir: string): GateVerdict {
  const result = spawnSync(process.execPath, ["test"], {
    cwd: targetDir,
    encoding: "utf-8",
    timeout: 120_000,
  });

  const output = (String(result.stdout ?? "") + String(result.stderr ?? "")).trim();
  const pass = result.status === 0;

  return {
    pass,
    report: pass
      ? `All tests passed.\n${output}`
      : `Tests failed (exit ${result.status}):\n${output}`,
  };
}
