import type { OpencodeClient } from "@opencode-ai/sdk/client";
import { runRole, parseJsonResponse } from "../roles/base.ts";
import { config } from "../../factory.config.ts";
import type { Manifest } from "../manifest/schema.ts";
import type { GateVerdict } from "./tests.ts";
import type { ReviewerOutput } from "../roles/reviewer.ts";

export async function runReviewGate(
  client: OpencodeClient,
  manifest: Manifest,
  diff: string,
  directory: string,
): Promise<GateVerdict & { verdict: ReviewerOutput }> {
  const acList = manifest.acs.map((ac) => `- ${ac.id}: ${ac.description}`).join("\n");

  const prompt = `Review this diff against the acceptance criteria.

Acceptance criteria:
${acList}

Diff:
${diff}

Return a structured verdict for each AC.`;

  const raw = await runRole(
    client,
    "reviewer",
    config.models.reviewer,
    directory,
    prompt,
  );

  const reviewOutput = parseJsonResponse<ReviewerOutput>(raw);
  const pass = reviewOutput.verdict === "pass" || reviewOutput.verdict === "warn";

  return {
    pass,
    report: `Review verdict: ${reviewOutput.verdict}\n${reviewOutput.notes}`,
    verdict: reviewOutput,
  };
}
