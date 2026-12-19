import { getAuth } from "@clerk/express";
import type { Request } from "express";
import { db, aiUsageEventsTable } from "@workspace/db";
import { estimateAiCostUsd, normalizeAiUsage } from "./ai-usage-cost";

type RecordAiUsageInput = {
  feature: string;
  model: string;
  usage?: unknown;
  audioDurationSeconds?: number | null;
};

export async function recordAiUsage(req: Request, input: RecordAiUsageInput): Promise<void> {
  let userId: string | null;
  try {
    userId = getAuth(req).userId;
  } catch {
    // Measurement must never interfere with the authenticated feature itself.
    return;
  }
  if (!userId) return;

  const usage = normalizeAiUsage(input.usage);
  const estimatedCostUsd = estimateAiCostUsd(input.model, usage, input.audioDurationSeconds);
  try {
    await db.insert(aiUsageEventsTable).values({
      userId,
      feature: input.feature,
      model: input.model,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      cachedInputTokens: usage.cachedInputTokens,
      audioInputTokens: usage.audioInputTokens,
      audioOutputTokens: usage.audioOutputTokens,
      audioDurationSeconds: input.audioDurationSeconds ?? null,
      estimatedCostUsd,
    });
  } catch (error) {
    req.log.warn(
      { feature: input.feature, errorType: error instanceof Error ? error.name : "unknown" },
      "AI usage could not be recorded",
    );
  }
}
