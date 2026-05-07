import { createOpencodeClient } from "@opencode-ai/sdk/client";
import type { OpencodeClient } from "@opencode-ai/sdk/client";
import type { Role } from "../../factory.config.ts";

export type RoleConfig = {
  role: Role;
  model: string;
  systemPrompt: string;
  tools?: Record<string, boolean>;
  directory?: string;
};

export type SessionHandle = {
  id: string;
  prompt: (text: string) => Promise<string>;
  close: () => Promise<void>;
};

export function createClient(serverUrl: string): OpencodeClient {
  return createOpencodeClient({ baseUrl: serverUrl });
}

export async function authSet(
  client: OpencodeClient,
  provider: string,
  apiKey: string,
): Promise<void> {
  await client.auth.set({
    path: { id: provider },
    body: { type: "api", key: apiKey },
    throwOnError: true,
  });
}

export async function sessionCreate(
  client: OpencodeClient,
  roleConfig: RoleConfig,
): Promise<SessionHandle> {
  const result = await client.session.create({
    body: { title: `factory:${roleConfig.role}` },
    query: roleConfig.directory ? { directory: roleConfig.directory } : undefined,
    throwOnError: true,
  });

  const sessionId = result.data!.id;

  return {
    id: sessionId,

    async prompt(text: string): Promise<string> {
      const modelParts = roleConfig.model.split("/");
      const providerID = modelParts[0] ?? "anthropic";
      const modelID = modelParts.slice(1).join("/") || roleConfig.model;
      const response = await client.session.prompt({
        path: { id: sessionId },
        body: {
          system: roleConfig.systemPrompt,
          model: { providerID, modelID },
          tools: roleConfig.tools,
          parts: [{ type: "text" as const, text }],
        },
        throwOnError: true,
      });

      const responseParts = response.data?.parts ?? [];
      const textParts = responseParts
        .filter((p) => (p as { type: string }).type === "text")
        .map((p) => (p as { type: "text"; text: string }).text)
        .join("");
      return textParts;
    },

    async close(): Promise<void> {
      await client.session.delete({
        path: { id: sessionId },
        throwOnError: false,
      });
    },
  };
}
