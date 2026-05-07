import type { OpencodeClient } from "@opencode-ai/sdk/client";
import type { Recorder, TraceEventInput } from "./recorder.ts";

export async function hookToolCalls(
  client: OpencodeClient,
  recorder: Recorder,
  currentRole: () => string,
): Promise<() => void> {
  let stopped = false;

  const streamResult = await client.global.event();
  const stream = (streamResult as { stream: AsyncGenerator<unknown> }).stream;

  (async () => {
    for await (const event of stream) {
      if (stopped) break;

      const evt = event as { type?: string; properties?: { info?: { parts?: unknown[] } } };
      if (evt.type === "message.updated") {
        const info = evt.properties?.info;
        if (!info?.parts) continue;

        for (const part of info.parts) {
          const p = part as { type?: string; tool?: string; state?: unknown; callID?: string };
          if (p.type === "tool") {
            const state = p.state as { status?: string; input?: unknown; output?: unknown; error?: unknown } | undefined;
            if (state?.status === "completed" || state?.status === "error") {
              const toolEvent: TraceEventInput = {
                kind: "tool_call",
                role: currentRole(),
                tool: p.tool ?? "unknown",
                input: state.input,
                output: state.output,
                denied: state.status === "error",
              };
              recorder.emit(toolEvent);
            }
          }
        }
      }
    }
  })().catch(() => {});

  return () => { stopped = true; };
}
