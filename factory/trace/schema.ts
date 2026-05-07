import { z } from "zod";

const BaseEvent = z.object({
  ts: z.number(),
  runId: z.string(),
});

export const RunStartEvent = BaseEvent.extend({
  kind: z.literal("run_start"),
  issuePath: z.string(),
  issueSlug: z.string(),
});

export const StageStartEvent = BaseEvent.extend({
  kind: z.literal("stage_start"),
  stage: z.string(),
});

export const StageEndEvent = BaseEvent.extend({
  kind: z.literal("stage_end"),
  stage: z.string(),
  output: z.unknown().optional(),
});

export const ToolCallEvent = BaseEvent.extend({
  kind: z.literal("tool_call"),
  role: z.string(),
  tool: z.string(),
  input: z.unknown().optional(),
  output: z.unknown().optional(),
  denied: z.boolean().optional(),
});

export const GateVerdictEvent = BaseEvent.extend({
  kind: z.literal("gate_verdict"),
  gate: z.string(),
  pass: z.boolean(),
  report: z.string(),
  blocking: z.boolean(),
});

export const ReplanEvent = BaseEvent.extend({
  kind: z.literal("replan"),
  reason: z.string(),
  details: z.string(),
  iteration: z.number(),
});

export const RunCompleteEvent = BaseEvent.extend({
  kind: z.literal("run_complete"),
  branch: z.string(),
  commitHash: z.string(),
  prUrl: z.string().nullable(),
});

export const RunFailedEvent = BaseEvent.extend({
  kind: z.literal("run_failed"),
  reason: z.string(),
  details: z.string(),
});

export const TraceEventSchema = z.discriminatedUnion("kind", [
  RunStartEvent,
  StageStartEvent,
  StageEndEvent,
  ToolCallEvent,
  GateVerdictEvent,
  ReplanEvent,
  RunCompleteEvent,
  RunFailedEvent,
]);

export type TraceEvent = z.infer<typeof TraceEventSchema>;
export type RunStartEventType = z.infer<typeof RunStartEvent>;
export type StageStartEventType = z.infer<typeof StageStartEvent>;
export type StageEndEventType = z.infer<typeof StageEndEvent>;
export type ToolCallEventType = z.infer<typeof ToolCallEvent>;
export type GateVerdictEventType = z.infer<typeof GateVerdictEvent>;
export type ReplanEventType = z.infer<typeof ReplanEvent>;
export type RunCompleteEventType = z.infer<typeof RunCompleteEvent>;
export type RunFailedEventType = z.infer<typeof RunFailedEvent>;
