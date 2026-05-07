import { createStep } from "@mastra/core/workflows";
import { z } from "zod";
import type { OpencodeClient } from "@opencode-ai/sdk/client";
import { runRole, parseJsonResponse } from "./base.ts";
import { ManifestSchema, ACSchema } from "../manifest/schema.ts";
import type { Manifest, AC } from "../manifest/schema.ts";

export type PlannerInput = {
  client: OpencodeClient;
  model: string;
  directory: string;
  changeName: string;
  acs: AC[];
  approach: string;
  affectedFiles: string[];
};

export async function runPlanner(input: PlannerInput): Promise<Manifest> {
  const prompt = `Produce a manifest for this change.

Change name: ${input.changeName}
Acceptance criteria:
${input.acs.map((ac) => `- ${ac.id}: ${ac.description}`).join("\n")}

Design approach: ${input.approach}
Expected affected files: ${input.affectedFiles.join(", ")}

Return a complete manifest JSON with tasks, artifacts, and acCoverage mapping.`;

  const raw = await runRole(input.client, "planner", input.model, input.directory, prompt);
  const parsed = parseJsonResponse<unknown>(raw);
  return ManifestSchema.parse(parsed);
}

export const plannerStep = createStep({
  id: "planner",
  description: "Convert spec and design into a structured manifest",
  inputSchema: z.object({
    client: z.custom<OpencodeClient>(),
    model: z.string(),
    directory: z.string(),
    changeName: z.string(),
    acs: z.array(ACSchema),
    approach: z.string(),
    affectedFiles: z.array(z.string()),
  }),
  outputSchema: ManifestSchema,
  async execute({ inputData }) {
    return runPlanner(inputData);
  },
});
