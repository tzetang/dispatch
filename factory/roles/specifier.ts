import { createStep } from "@mastra/core/workflows";
import { z } from "zod";
import type { OpencodeClient } from "@opencode-ai/sdk/client";
import { runRole, parseJsonResponse } from "./base.ts";
import { ACSchema } from "../manifest/schema.ts";

export const SpecifierOutputSchema = z.object({
  changeName: z.string(),
  proposalPath: z.string(),
  acs: z.array(ACSchema),
});

export type SpecifierOutput = z.infer<typeof SpecifierOutputSchema>;

export type SpecifierInput = {
  client: OpencodeClient;
  model: string;
  directory: string;
  issueContent: string;
};

export async function runSpecifier(input: SpecifierInput): Promise<SpecifierOutput> {
  const raw = await runRole(
    input.client,
    "specifier",
    input.model,
    input.directory,
    `Convert this issue into a structured spec with acceptance criteria:\n\n${input.issueContent}`,
  );
  return parseJsonResponse<SpecifierOutput>(raw);
}

export const specifierStep = createStep({
  id: "specifier",
  description: "Convert issue to structured spec with acceptance criteria",
  inputSchema: z.object({
    client: z.custom<OpencodeClient>(),
    model: z.string(),
    directory: z.string(),
    issueContent: z.string(),
  }),
  outputSchema: SpecifierOutputSchema,
  async execute({ inputData }) {
    return runSpecifier(inputData);
  },
});
