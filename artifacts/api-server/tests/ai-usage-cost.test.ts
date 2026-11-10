import test from "node:test";
import assert from "node:assert/strict";
import { estimateAiCostUsd, normalizeAiUsage } from "../src/lib/ai-usage-cost";

test("estimates GPT-5.6 Terra input, cached input and output using public list rates", () => {
  const usage = normalizeAiUsage({
    prompt_tokens: 10_000,
    completion_tokens: 2_000,
    prompt_tokens_details: { cached_tokens: 4_000 },
  });
  assert.equal(estimateAiCostUsd("gpt-5.6-terra", usage), 0.0368);
});

test("estimates audio-token and text-token costs separately", () => {
  const usage = normalizeAiUsage({
    prompt_tokens: 1_000,
    completion_tokens: 500,
    prompt_tokens_details: { audio_tokens: 800 },
    completion_tokens_details: { audio_tokens: 400 },
  });
  assert.equal(estimateAiCostUsd("gpt-audio", usage), 0.0527);
});

test("transcription cost uses provider-reported clip duration", () => {
  const usage = normalizeAiUsage(null);
  assert.equal(estimateAiCostUsd("gpt-4o-mini-transcribe", usage, 30), 0.0015);
  assert.equal(estimateAiCostUsd("gpt-4o-mini-transcribe", usage), null);
});

test("unknown models and audio requests without audio token breakdown stay unpriced", () => {
  assert.equal(estimateAiCostUsd("new-model", normalizeAiUsage({ prompt_tokens: 100 })), null);
  assert.equal(estimateAiCostUsd("gpt-audio", normalizeAiUsage({ prompt_tokens: 100, completion_tokens: 10 })), null);
});
