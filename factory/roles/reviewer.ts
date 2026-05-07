import { createStep } from "@mastra/core/workflows";
import { z } from "zod";
import type { OpencodeClient } from "@opencode-ai/sdk/client";
import { runRole, parseJsonResponse } from "./base.ts";
import { ManifestSchema } from "../manifest/schema.ts";
import type { Manifest } from "../manifest/schema.ts";

export const ACVerdictSchema = z.object({
  id: z.string(),
  pass: z.boolean(),
  note: z.string(),
});

export const ReviewerOutputSchema = z.object({
  verdict: z.enum(["pass", "warn", "fail"]),
  notes: z.string(),
  acVerdicts: z.array(ACVerdictSchema),
});

export type ReviewerOutput = z.infer<typeof ReviewerOutputSchema>;

export type ReviewerInput = {
  client: OpencodeClient;
  model: string;
  directory: string;
  manifest: Manifest;
  diff: string;
};

export async function runReviewer(input: ReviewerInput): Promise<ReviewerOutput> {
  const acList = input.manifest.acs.map((ac) => `- ${ac.id}: ${ac.description}`).join("\n");

  const prompt = `Review this diff against the acceptance criteria. Judge whether the tests would catch a bug.

Acceptance criteria:
${acList}

Diff:
${input.diff}

For each AC, determine: (1) is there a test targeting this AC? (2) would the test fail if the impl were subtly broken?`;

  const raw = await runRole(input.client, "reviewer", input.model, input.directory, prompt);
  return parseJsonResponse<ReviewerOutput>(raw);
}

export const reviewerStep = createStep({
  id: "reviewer",
  description: "Review diff against ACs and judge test quality",
  inputSchema: z.object({
    client: z.custom<OpencodeClient>(),
    model: z.string(),
    directory: z.string(),
    manifest: ManifestSchema,
    diff: z.string(),
  }),
  outputSchema: ReviewerOutputSchema,
  async execute({ inputData }) {
    return runReviewer(inputData);
  },
});
