import { createStep } from "@mastra/core/workflows";
import { z } from "zod";
import type { OpencodeClient } from "@opencode-ai/sdk/client";
import { runRole, parseJsonResponse } from "../roles/base.ts";
import { ManifestSchema } from "../manifest/schema.ts";
import type { Manifest } from "../manifest/schema.ts";

export type ReplanInput = {
  client: OpencodeClient;
  model: string;
  directory: string;
  currentManifest: Manifest;
  failureReport: string;
  failureReason: string;
  iterationCount: number;
  maxReplans: number;
};

export type ReplanResult = { manifest: Manifest; exhausted: boolean };

export async function runReplan(input: ReplanInput): Promise<ReplanResult> {
  if (input.iterationCount >= input.maxReplans) {
    return { manifest: input.currentManifest, exhausted: true };
  }

  const prompt = `The previous attempt failed. Revise the manifest to address the failure.

Failure reason: ${input.failureReason}

Failure report:
${input.failureReport}

Current manifest:
${JSON.stringify(input.currentManifest, null, 2)}

Return a corrected manifest JSON that addresses the failure.`;

  const raw = await runRole(input.client, "planner", input.model, input.directory, prompt);
  const parsed = parseJsonResponse<unknown>(raw);
  const manifest = ManifestSchema.parse(parsed);
  return { manifest, exhausted: false };
}

export const replanStep = createStep({
  id: "replan",
  description: "Revise the manifest given a gate failure or tautological tests",
  inputSchema: z.object({
    client: z.custom<OpencodeClient>(),
    model: z.string(),
    directory: z.string(),
    currentManifest: ManifestSchema,
    failureReport: z.string(),
    failureReason: z.string(),
    iterationCount: z.number().int().min(0),
    maxReplans: z.number().int().positive(),
  }),
  outputSchema: z.object({
    manifest: ManifestSchema,
    exhausted: z.boolean(),
  }),
  async execute({ inputData }) {
    if (inputData.iterationCount >= inputData.maxReplans) {
      return { manifest: inputData.currentManifest, exhausted: true };
    }

    const prompt = `The previous attempt failed. Revise the manifest to address the failure.

Failure reason: ${inputData.failureReason}

Failure report:
${inputData.failureReport}

Current manifest:
${JSON.stringify(inputData.currentManifest, null, 2)}

Return a corrected manifest JSON that addresses the failure. Keep the same changeName and ACs unless the failure reveals they are wrong.`;

    const raw = await runRole(
      inputData.client,
      "planner",
      inputData.model,
      inputData.directory,
      prompt,
    );

    const parsed = parseJsonResponse<unknown>(raw);
    const manifest = ManifestSchema.parse(parsed);

    return { manifest, exhausted: false };
  },
});
