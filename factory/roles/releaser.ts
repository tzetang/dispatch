import { createStep } from "@mastra/core/workflows";
import { z } from "zod";
import type { OpencodeClient } from "@opencode-ai/sdk/client";
import { runRole, parseJsonResponse } from "./base.ts";
import { ManifestSchema } from "../manifest/schema.ts";
import type { Manifest } from "../manifest/schema.ts";
import { ReviewerOutputSchema } from "./reviewer.ts";
import type { ReviewerOutput } from "./reviewer.ts";

export const ReleaserOutputSchema = z.object({
  branch: z.string(),
  commitHash: z.string(),
  prUrl: z.string().nullable(),
});

export type ReleaserOutput = z.infer<typeof ReleaserOutputSchema>;

export type ReleaserInput = {
  client: OpencodeClient;
  model: string;
  directory: string;
  manifest: Manifest;
  reviewVerdict?: ReviewerOutput;
};

export async function runReleaser(input: ReleaserInput): Promise<ReleaserOutput> {
  const acList = input.manifest.acs.map((ac) => `- ${ac.id}: ${ac.description}`).join("\n");
  const reviewNotes = input.reviewVerdict
    ? `\nReview verdict: ${input.reviewVerdict.verdict}\n${input.reviewVerdict.notes}`
    : "";

  const prompt = `Create a commit and branch for this completed feature.

Branch name should be: feature/${input.manifest.changeName}

Commit message format:
<one-line summary>

Acceptance criteria completed:
${acList}${reviewNotes}

Run git add target/ && git commit. If a GitHub remote is configured, also create a PR.`;

  const raw = await runRole(input.client, "releaser", input.model, input.directory, prompt);
  return parseJsonResponse<ReleaserOutput>(raw);
}

export const releaserStep = createStep({
  id: "releaser",
  description: "Create commit, branch, and PR for the completed feature",
  inputSchema: z.object({
    client: z.custom<OpencodeClient>(),
    model: z.string(),
    directory: z.string(),
    manifest: ManifestSchema,
    reviewVerdict: ReviewerOutputSchema.optional(),
  }),
  outputSchema: ReleaserOutputSchema,
  async execute({ inputData }) {
    return runReleaser(inputData);
  },
});
