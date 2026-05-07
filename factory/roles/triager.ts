import { createStep } from "@mastra/core/workflows";
import { z } from "zod";
import type { OpencodeClient } from "@opencode-ai/sdk/client";
import { runRole, parseJsonResponse } from "./base.ts";

export const TriagerOutputSchema = z.object({
  actionable: z.boolean(),
  reason: z.string(),
  clarifications: z.array(z.string()),
});

export type TriagerOutput = z.infer<typeof TriagerOutputSchema>;

export type TriagerInput = {
  client: OpencodeClient;
  model: string;
  directory: string;
  issueContent: string;
};

export async function runTriager(input: TriagerInput): Promise<TriagerOutput> {
  const raw = await runRole(
    input.client,
    "triager",
    input.model,
    input.directory,
    `Triage this issue and determine if it is actionable:\n\n${input.issueContent}`,
  );
  return parseJsonResponse<TriagerOutput>(raw);
}

export const triagerStep = createStep({
  id: "triager",
  description: "Decide if the issue is actionable",
  inputSchema: z.object({
    client: z.custom<OpencodeClient>(),
    model: z.string(),
    directory: z.string(),
    issueContent: z.string(),
  }),
  outputSchema: TriagerOutputSchema,
  async execute({ inputData }) {
    return runTriager(inputData);
  },
});
