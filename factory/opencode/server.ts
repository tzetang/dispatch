import { createOpencodeServer } from "@opencode-ai/sdk/server";
import type { Config } from "@opencode-ai/sdk/client";

export type OpenCodeServer = {
  url: string;
  port: number;
  stop: () => void;
};

let _server: { url: string; close: () => void } | null = null;

export async function startServer(port?: number, config?: Config): Promise<OpenCodeServer> {
  if (_server) {
    const url = new URL(_server.url);
    return {
      url: _server.url,
      port: parseInt(url.port, 10),
      stop: () => stopServer(),
    };
  }

  const server = await createOpencodeServer({ port, config });
  _server = server;

  const url = new URL(server.url);
  const resolvedPort = parseInt(url.port, 10);

  const handle: OpenCodeServer = {
    url: server.url,
    port: resolvedPort,
    stop: () => stopServer(),
  };

  process.once("exit", () => stopServer());
  process.once("SIGINT", () => { stopServer(); process.exit(130); });
  process.once("SIGTERM", () => { stopServer(); process.exit(143); });

  return handle;
}

export function stopServer(): void {
  if (_server) {
    _server.close();
    _server = null;
  }
}
