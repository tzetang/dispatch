import { mkdirSync, appendFileSync } from "fs";
import { join } from "path";
import { randomBytes } from "crypto";
import type { TraceEvent } from "./schema.ts";

// Distributive Omit: preserves the discriminated union structure
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type TraceEventInput = DistributiveOmit<TraceEvent, "ts" | "runId">;

export type Recorder = {
  runId: string;
  traceDir: string;
  emit: (event: TraceEventInput) => void;
};

export function createRecorder(issueSlug: string): Recorder {
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  const runId = randomBytes(4).toString("hex");
  const traceDirName = `${ts}-${issueSlug}`;
  const traceDir = join(process.cwd(), "traces", traceDirName);

  mkdirSync(traceDir, { recursive: true });

  const tracePath = join(traceDir, "run.jsonl");

  function emit(partial: TraceEventInput): void {
    const event = { ...partial, ts: Date.now(), runId } as TraceEvent;
    appendFileSync(tracePath, JSON.stringify(event) + "\n", "utf-8");
  }

  return { runId, traceDir, emit };
}
