import { readFileSync } from "fs";
import { join } from "path";
import type { OpencodeClient } from "@opencode-ai/sdk/client";
import { sessionCreate } from "../opencode/client.ts";
import { getToolsForRole } from "../opencode/permissions.ts";
import type { Role } from "../../factory.config.ts";

export type RoleStepInput = {
  client: OpencodeClient;
  model: string;
  directory: string;
  prompt: string;
};

export function loadPrompt(role: Role): string {
  const promptPath = join(
    import.meta.dirname,
    "../opencode/prompts",
    `${role}.md`,
  );
  return readFileSync(promptPath, "utf-8");
}

export async function runRole(
  client: OpencodeClient,
  role: Role,
  model: string,
  directory: string,
  userPrompt: string,
  toolOverrides?: Record<string, boolean>,
): Promise<string> {
  const systemPrompt = loadPrompt(role);
  const tools = { ...getToolsForRole(role), ...toolOverrides };
  const session = await sessionCreate(client, {
    role,
    model,
    systemPrompt,
    tools,
    directory,
  });

  try {
    let response = await session.prompt(userPrompt);
    // Some models (e.g. Qwen3) finish tool-call chains without a final text message.
    // A follow-up nudge retrieves the required JSON summary.
    if (!response.trim()) {
      response = await session.prompt(
        "Task complete. Output ONLY the required JSON object from the instructions — no other text.",
      );
    }
    return response;
  } finally {
    await session.close();
  }
}

export function parseJsonResponse<T>(raw: string): T {
  // Extract JSON from code fences or bare JSON
  const fenced = raw.match(/```(?:json)?\s*\n([\s\S]*?)\n```/);
  const extracted = fenced ? (fenced[1] ?? raw.trim()) : raw.trim();

  const firstBrace = extracted.indexOf("{");
  const lastBrace = extracted.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error(`No JSON object found in response: ${raw.slice(0, 200)}`);
  }

  return JSON.parse(extracted.slice(firstBrace, lastBrace + 1)) as T;
}
