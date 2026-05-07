import { createStep } from "@mastra/core/workflows";
import { z } from "zod";
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import type { OpencodeClient } from "@opencode-ai/sdk/client";
import { runRole, parseJsonResponse } from "./base.ts";
import { ManifestSchema } from "../manifest/schema.ts";
import type { Manifest } from "../manifest/schema.ts";

export const TesterOutputSchema = z.object({
  testFiles: z.array(z.string()),
  testCount: z.number(),
  allFail: z.boolean(),
});

export type TesterOutput = z.infer<typeof TesterOutputSchema>;

export const TESTER_TOOLS: Record<string, boolean> = {
  "write_file": true,
  "edit_file": true,
  "read_file": true,
  "list_files": true,
  "bash": true,
};

export type TesterInput = {
  client: OpencodeClient;
  model: string;
  directory: string;
  manifest: Manifest;
};

function inferTesterOutput(directory: string, manifest: Manifest): TesterOutput {
  const testFiles = manifest.artifacts
    .filter((a) => a.kind === "test")
    .map((a) => a.path)
    .filter((p) => existsSync(join(directory, p)));

  let testCount = 0;
  for (const file of testFiles) {
    const content = readFileSync(join(directory, file), "utf-8");
    testCount += (content.match(/\bit\s*\(/g) ?? []).length;
  }

  return { testFiles, testCount, allFail: true };
}

export async function runTester(input: TesterInput): Promise<TesterOutput> {
  const acList = input.manifest.acs.map((ac) => `- ${ac.id}: ${ac.description}`).join("\n");
  const coverageMap = Object.entries(input.manifest.acCoverage)
    .map(([acId, refs]) =>
      `${acId}: ${refs.map((r) => `${r.file} (${r.testName ?? "unnamed"})`).join(", ")}`,
    )
    .join("\n");

  const prompt = `Write failing tests for these acceptance criteria.

Change name: ${input.manifest.changeName}
Acceptance criteria:
${acList}

Expected test files and coverage:
${coverageMap}

Write tests to target/tests/. Each test must include a comment referencing its AC ID (e.g., // AC-1).
Tests must fail because the implementation does not exist yet — not because of import errors.`;

  const raw = await runRole(input.client, "tester", input.model, input.directory, prompt, TESTER_TOOLS);

  try {
    return parseJsonResponse<TesterOutput>(raw);
  } catch {
    // Model didn't output JSON — infer from the files it actually wrote
    return inferTesterOutput(input.directory, input.manifest);
  }
}

export const testerStep = createStep({
  id: "tester",
  description: "Write failing tests for the acceptance criteria",
  inputSchema: z.object({
    client: z.custom<OpencodeClient>(),
    model: z.string(),
    directory: z.string(),
    manifest: ManifestSchema,
  }),
  outputSchema: TesterOutputSchema,
  async execute({ inputData }) {
    return runTester(inputData);
  },
});
