import { createStep } from "@mastra/core/workflows";
import { z } from "zod";
import type { OpencodeClient } from "@opencode-ai/sdk/client";
import { runRole, parseJsonResponse } from "./base.ts";
import { ACSchema } from "../manifest/schema.ts";
import type { AC } from "../manifest/schema.ts";

export const ArchitectOutputSchema = z.object({
  designPath: z.string(),
  affectedFiles: z.array(z.string()),
  approach: z.string(),
});

export type ArchitectOutput = z.infer<typeof ArchitectOutputSchema>;

export type ArchitectInput = {
  client: OpencodeClient;
  model: string;
  directory: string;
  changeName: string;
  acs: AC[];
};

export async function runArchitect(input: ArchitectInput): Promise<ArchitectOutput> {
  const prompt = `Analyze the codebase and write design notes for this change.

Change name: ${input.changeName}
Acceptance criteria:
${input.acs.map((ac) => `- ${ac.id}: ${ac.description}`).join("\n")}

Examine target/ directory structure and design the implementation approach.`;

  const raw = await runRole(input.client, "architect", input.model, input.directory, prompt);
  return parseJsonResponse<ArchitectOutput>(raw);
}

export const architectStep = createStep({
  id: "architect",
  description: "Identify affected code slice and write design notes",
  inputSchema: z.object({
    client: z.custom<OpencodeClient>(),
    model: z.string(),
    directory: z.string(),
    changeName: z.string(),
    acs: z.array(ACSchema),
  }),
  outputSchema: ArchitectOutputSchema,
  async execute({ inputData }) {
    return runArchitect(inputData);
  },
});
