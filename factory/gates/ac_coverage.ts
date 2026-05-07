import { existsSync, readFileSync } from "fs";
import { join } from "path";
import type { Manifest } from "../manifest/schema.ts";
import type { GateVerdict } from "./tests.ts";

export function runAcCoverageGate(targetDir: string, manifest: Manifest): GateVerdict {
  const issues: string[] = [];

  for (const ac of manifest.acs) {
    const refs = manifest.acCoverage[ac.id];
    if (!refs || refs.length === 0) {
      issues.push(`${ac.id} has no test references in acCoverage`);
      continue;
    }

    for (const ref of refs) {
      const filePath = join(process.cwd(), ref.file);
      if (!existsSync(filePath)) {
        issues.push(`${ac.id}: test file not found: ${ref.file}`);
        continue;
      }

      const content = readFileSync(filePath, "utf-8");
      // Check for AC ID comment reference in the test file
      if (!content.includes(`// ${ac.id}`) && !content.includes(`/* ${ac.id}`)) {
        issues.push(`${ac.id}: no comment reference found in ${ref.file}`);
      }
    }
  }

  if (issues.length > 0) {
    return {
      pass: false,
      report: `AC coverage issues:\n${issues.map((i) => `  - ${i}`).join("\n")}`,
    };
  }

  return { pass: true, report: `All ${manifest.acs.length} ACs have test coverage.` };
}
