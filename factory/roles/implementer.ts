import { createStep } from "@mastra/core/workflows";
import { z } from "zod";
import { existsSync } from "fs";
import { join } from "path";
import type { OpencodeClient } from "@opencode-ai/sdk/client";
import { runRole, parseJsonResponse } from "./base.ts";
import { ManifestSchema } from "../manifest/schema.ts";
import type { Manifest } from "../manifest/schema.ts";

export const ImplementerOutputSchema = z.object({
  filesCreated: z.array(z.string()),
  filesModified: z.array(z.string()),
  allTestsPass: z.boolean(),
});

export type ImplementerOutput = z.infer<typeof ImplementerOutputSchema>;

export const IMPLEMENTER_TOOLS: Record<string, boolean> = {
  "write_file": true,
  "edit_file": true,
  "read_file": true,
  "list_files": true,
  "bash": true,
};

export type ImplementerInput = {
  client: OpencodeClient;
  model: string;
  directory: string;
  manifest: Manifest;
  testFiles: string[];
};

export async function runImplementer(input: ImplementerInput): Promise<ImplementerOutput> {
  const implArtifacts = input.manifest.artifacts.filter((a) => a.kind === "impl");

  const prompt = `Make the failing tests pass by implementing the required code.

Change name: ${input.manifest.changeName}
Tasks (in order):
${input.manifest.tasks.map((t) => `${t.order}. ${t.description}`).join("\n")}

Implementation files to create/modify:
${implArtifacts.map((a) => `- ${a.path}`).join("\n")}

Test files that must pass (DO NOT MODIFY THESE):
${input.testFiles.join("\n")}

Write only the minimum code needed. After implementing, run bun test to confirm all tests pass.
Remember: you CANNOT edit test files — only target/src/** files are writable.`;

  const raw = await runRole(input.client, "implementer", input.model, input.directory, prompt, IMPLEMENTER_TOOLS);

  try {
    return parseJsonResponse<ImplementerOutput>(raw);
  } catch {
    // Infer from the impl files the model actually wrote
    const implArtifactPaths = implArtifacts.map((a) => a.path);
    const written = implArtifactPaths.filter((p) => existsSync(join(input.directory, p)));
    return { filesCreated: written, filesModified: [], allTestsPass: false };
  }
}

export const implementerStep = createStep({
  id: "implementer",
  description: "Make failing tests pass by writing implementation",
  inputSchema: z.object({
    client: z.custom<OpencodeClient>(),
    model: z.string(),
    directory: z.string(),
    manifest: ManifestSchema,
    testFiles: z.array(z.string()),
  }),
  outputSchema: ImplementerOutputSchema,
  async execute({ inputData }) {
    return runImplementer(inputData);
  },
});
