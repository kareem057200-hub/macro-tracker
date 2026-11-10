export type NormalizedAiUsage = {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
  audioInputTokens: number;
  audioOutputTokens: number;
};

function readCount(source: unknown, key: string): number {
  if (!source || typeof source !== "object") return 0;
  const value = (source as Record<string, unknown>)[key];
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : 0;
}

export function normalizeAiUsage(usage: unknown): NormalizedAiUsage {
  if (!usage || typeof usage !== "object") {
    return { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0, audioInputTokens: 0, audioOutputTokens: 0 };
  }
  const value = usage as Record<string, unknown>;
  const promptDetails = value.prompt_tokens_details ?? value.input_tokens_details;
  const completionDetails = value.completion_tokens_details ?? value.output_tokens_details;
  return {
    inputTokens: readCount(value, "prompt_tokens") || readCount(value, "input_tokens"),
    outputTokens: readCount(value, "completion_tokens") || readCount(value, "output_tokens"),
    cachedInputTokens: readCount(promptDetails, "cached_tokens"),
    audioInputTokens: readCount(promptDetails, "audio_tokens"),
    audioOutputTokens: readCount(completionDetails, "audio_tokens"),
  };
}

function dollarsAtRates(tokens: number, dollarsPerMillion: number): number {
  return tokens * dollarsPerMillion / 1_000_000;
}

/**
 * Estimates public OpenAI list-price usage. Replit bills AI Integrations by
 * the providers' public API prices; this is still an estimate, not a receipt.
 * Rates last checked 2026-11-10:
 * - gpt-5.6-terra: $2 input, $0.20 cached input, $12 output / 1M tokens
 * - gpt-audio: $2.50/$10 text and $32/$64 audio input/output / 1M tokens
 * - gpt-4o-mini-transcribe: $0.003 per audio minute
 * Sources: developers.openai.com/api/docs/models/gpt-5.6-terra,
 * developers.openai.com/api/docs/models/gpt-audio, developers.openai.com/api/docs/pricing
 */
export function estimateAiCostUsd(
  model: string,
  usage: NormalizedAiUsage,
  audioDurationSeconds?: number | null,
): number | null {
  let cost: number;
  if (model === "gpt-5.6-terra") {
    const cached = Math.min(usage.inputTokens, usage.cachedInputTokens);
    cost =
      dollarsAtRates(usage.inputTokens - cached, 2) +
      dollarsAtRates(cached, 0.2) +
      dollarsAtRates(usage.outputTokens, 12);
  } else if (model === "gpt-audio") {
    if (usage.inputTokens > usage.audioInputTokens && usage.audioInputTokens === 0) return null;
    if (usage.outputTokens > usage.audioOutputTokens && usage.audioOutputTokens === 0) return null;
    const textInput = Math.max(0, usage.inputTokens - usage.audioInputTokens);
    const textOutput = Math.max(0, usage.outputTokens - usage.audioOutputTokens);
    cost =
      dollarsAtRates(textInput, 2.5) +
      dollarsAtRates(textOutput, 10) +
      dollarsAtRates(usage.audioInputTokens, 32) +
      dollarsAtRates(usage.audioOutputTokens, 64);
  } else if (model === "gpt-4o-mini-transcribe") {
    if (typeof audioDurationSeconds !== "number" || !Number.isFinite(audioDurationSeconds) || audioDurationSeconds < 0) {
      return null;
    }
    cost = audioDurationSeconds / 60 * 0.003;
  } else {
    return null;
  }
  return Math.round(cost * 1e8) / 1e8;
}
