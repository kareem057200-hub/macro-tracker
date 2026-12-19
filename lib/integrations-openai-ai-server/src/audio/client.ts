import OpenAI, { toFile } from "openai";
import { Buffer } from "node:buffer";
import { spawn } from "child_process";
import { writeFile, unlink, readFile } from "fs/promises";
import { randomUUID } from "crypto";
import { tmpdir } from "os";
import { join } from "path";

if (!process.env.AI_INTEGRATIONS_OPENAI_BASE_URL) {
  throw new Error(
    "AI_INTEGRATIONS_OPENAI_BASE_URL must be set. Did you forget to provision the OpenAI AI integration?",
  );
}

if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
  throw new Error(
    "AI_INTEGRATIONS_OPENAI_API_KEY must be set. Did you forget to provision the OpenAI AI integration?",
  );
}

export const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export type AudioFormat = "wav" | "mp3" | "webm" | "mp4" | "ogg" | "unknown";
export type AudioRequestOptions = { signal?: AbortSignal; timeoutMs?: number };

const DEFAULT_AUDIO_REQUEST_TIMEOUT_MS = 60_000;
const MAX_CONVERTED_AUDIO_INPUT_BYTES = 8 * 1024 * 1024;
const MAX_CONVERTED_AUDIO_OUTPUT_BYTES = 5 * 1024 * 1024;
const MAX_CONVERTED_AUDIO_SECONDS = 120;
const AUDIO_CONVERSION_TIMEOUT_MS = 20_000;

function requestOptions(options?: AudioRequestOptions) {
  return {
    ...(options?.signal ? { signal: options.signal } : {}),
    timeout: options?.timeoutMs ?? DEFAULT_AUDIO_REQUEST_TIMEOUT_MS,
    maxRetries: 0,
  };
}

/**
 * Detect audio format from buffer magic bytes.
 * Supports: WAV, MP3, WebM (Chrome/Firefox), MP4/M4A/MOV (Safari/iOS), OGG
 */
export function detectAudioFormat(buffer: Buffer): AudioFormat {
  if (buffer.length < 12) return "unknown";

  // WAV: RIFF....WAVE
  if (
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46
    && buffer.subarray(8, 12).toString("ascii") === "WAVE"
  ) {
    return "wav";
  }
  // WebM: EBML header
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    return "webm";
  }
  // MP3: ID3 tag or frame sync
  if (
    (buffer[0] === 0xff && (buffer[1] === 0xfb || buffer[1] === 0xfa || buffer[1] === 0xf3)) ||
    (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33)
  ) {
    return "mp3";
  }
  // MP4/M4A/MOV: ....ftyp (Safari/iOS records in these containers)
  if (buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79 && buffer[7] === 0x70) {
    return "mp4";
  }
  // OGG: OggS
  if (buffer[0] === 0x4f && buffer[1] === 0x67 && buffer[2] === 0x67 && buffer[3] === 0x53) {
    return "ogg";
  }
  return "unknown";
}

/**
 * Convert a recognized local audio container to WAV using bounded ffmpeg work.
 */
export async function convertToWav(
  audioBuffer: Buffer,
  format: Exclude<AudioFormat, "wav" | "mp3" | "unknown">,
  options?: AudioRequestOptions,
): Promise<Buffer> {
  if (audioBuffer.length === 0 || audioBuffer.length > MAX_CONVERTED_AUDIO_INPUT_BYTES) {
    throw new Error("Audio input size is outside the supported range");
  }
  if (options?.signal?.aborted) throw options.signal.reason ?? new Error("Audio conversion aborted");
  const extension = format === "webm" ? ".webm" : format === "mp4" ? ".mp4" : ".ogg";
  const inputPath = join(tmpdir(), `input-${randomUUID()}${extension}`);
  const outputPath = join(tmpdir(), `output-${randomUUID()}.wav`);

  try {
    await writeFile(inputPath, audioBuffer);

    await new Promise<void>((resolve, reject) => {
      const ffmpeg = spawn("ffmpeg", [
        "-nostdin",
        "-hide_banner",
        "-loglevel", "error",
        "-protocol_whitelist", "file,pipe",
        "-i", inputPath,
        "-vn",
        "-t", String(MAX_CONVERTED_AUDIO_SECONDS),
        "-f", "wav",
        "-ar", "16000",
        "-ac", "1",
        "-acodec", "pcm_s16le",
        "-y",
        outputPath,
      ], { stdio: ["ignore", "ignore", "ignore"] });
      let settled = false;
      const finish = (error?: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        options?.signal?.removeEventListener("abort", abort);
        if (error) reject(error);
        else resolve();
      };
      const abort = () => {
        ffmpeg.kill("SIGKILL");
        finish(options?.signal?.reason instanceof Error
          ? options.signal.reason
          : new Error("Audio conversion aborted"));
      };
      const timeout = setTimeout(() => {
        ffmpeg.kill("SIGKILL");
        finish(new Error("Audio conversion timed out"));
      }, AUDIO_CONVERSION_TIMEOUT_MS);
      options?.signal?.addEventListener("abort", abort, { once: true });
      ffmpeg.once("close", (code) => {
        if (code === 0) finish();
        else finish(new Error("Audio conversion failed"));
      });
      ffmpeg.once("error", () => finish(new Error("Audio converter is unavailable")));
      if (options?.signal?.aborted) abort();
    });

    const converted = await readFile(outputPath);
    if (converted.length < 44 || converted.length > MAX_CONVERTED_AUDIO_OUTPUT_BYTES) {
      throw new Error("Converted audio size is outside the supported range");
    }
    const bytesPerSecond = converted.readUInt32LE(28);
    const audioBytes = converted.readUInt32LE(40);
    if (bytesPerSecond <= 0 || audioBytes / bytesPerSecond >= MAX_CONVERTED_AUDIO_SECONDS - 0.25) {
      throw new Error("Audio duration exceeds the supported limit");
    }
    return converted;
  } finally {
    await unlink(inputPath).catch(() => {});
    await unlink(outputPath).catch(() => {});
  }
}

/**
 * Auto-detect and convert audio to OpenAI-compatible format.
 */
export async function ensureCompatibleFormat(
  audioBuffer: Buffer,
  options?: AudioRequestOptions,
): Promise<{ buffer: Buffer; format: "wav" | "mp3" }> {
  const detected = detectAudioFormat(audioBuffer);
  if (detected === "wav") return { buffer: audioBuffer, format: "wav" };
  if (detected === "mp3") return { buffer: audioBuffer, format: "mp3" };
  if (detected === "unknown") throw new Error("Unsupported audio format");
  const wavBuffer = await convertToWav(audioBuffer, detected, options);
  return { buffer: wavBuffer, format: "wav" };
}

/** Voice Chat: audio-in, audio-out using gpt-audio. */
export async function voiceChat(
  audioBuffer: Buffer,
  voice: "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer" = "alloy",
  inputFormat: "wav" | "mp3" = "wav",
  outputFormat: "wav" | "mp3" = "mp3",
  instructions?: string,
  userContext?: string,
  options?: AudioRequestOptions,
): Promise<{ transcript: string; audioResponse: Buffer; usage: unknown }> {
  const audioBase64 = audioBuffer.toString("base64");
  const response = await openai.chat.completions.create({
    model: "gpt-audio",
    modalities: ["text", "audio"],
    audio: { voice, format: outputFormat },
    messages: [
      ...(instructions ? [{ role: "system" as const, content: instructions }] : []),
      {
        role: "user",
        content: [
          ...(userContext ? [{ type: "text" as const, text: userContext }] : []),
          { type: "input_audio", input_audio: { data: audioBase64, format: inputFormat } },
        ],
      },
    ],
  }, requestOptions(options));
  const message = response.choices[0]?.message as any;
  const transcript = message?.audio?.transcript || message?.content || "";
  const audioData = message?.audio?.data ?? "";
  return {
    transcript,
    audioResponse: Buffer.from(audioData, "base64"),
    usage: response.usage,
  };
}

/** Streaming Voice Chat for real-time audio responses. */
export async function voiceChatStream(
  audioBuffer: Buffer,
  voice: "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer" = "alloy",
  inputFormat: "wav" | "mp3" = "wav",
  options?: AudioRequestOptions,
): Promise<AsyncIterable<{ type: "transcript" | "audio"; data: string }>> {
  const audioBase64 = audioBuffer.toString("base64");
  const stream = await openai.chat.completions.create({
    model: "gpt-audio",
    modalities: ["text", "audio"],
    audio: { voice, format: "pcm16" },
    messages: [{
      role: "user",
      content: [
        { type: "input_audio", input_audio: { data: audioBase64, format: inputFormat } },
      ],
    }],
    stream: true,
  }, requestOptions(options));

  return (async function* () {
    for await (const chunk of stream) {
      const delta = chunk.choices?.[0]?.delta as any;
      if (!delta) continue;
      if (delta?.audio?.transcript) {
        yield { type: "transcript", data: delta.audio.transcript };
      }
      if (delta?.audio?.data) {
        yield { type: "audio", data: delta.audio.data };
      }
    }
  })();
}

/** Text-to-Speech using gpt-audio. */
export async function textToSpeech(
  text: string,
  voice: "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer" = "alloy",
  format: "wav" | "mp3" | "flac" | "opus" | "pcm16" = "wav",
  options?: AudioRequestOptions,
): Promise<Buffer> {
  const response = await openai.chat.completions.create({
    model: "gpt-audio",
    modalities: ["text", "audio"],
    audio: { voice, format },
    messages: [
      { role: "system", content: "You are an assistant that performs text-to-speech." },
      { role: "user", content: `Repeat the following text verbatim: ${text}` },
    ],
  }, requestOptions(options));
  const audioData = (response.choices[0]?.message as any)?.audio?.data ?? "";
  return Buffer.from(audioData, "base64");
}

/** Streaming Text-to-Speech. */
export async function textToSpeechStream(
  text: string,
  voice: "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer" = "alloy",
  options?: AudioRequestOptions,
): Promise<AsyncIterable<string>> {
  const stream = await openai.chat.completions.create({
    model: "gpt-audio",
    modalities: ["text", "audio"],
    audio: { voice, format: "pcm16" },
    messages: [
      { role: "system", content: "You are an assistant that performs text-to-speech." },
      { role: "user", content: `Repeat the following text verbatim: ${text}` },
    ],
    stream: true,
  }, requestOptions(options));

  return (async function* () {
    for await (const chunk of stream) {
      const delta = chunk.choices?.[0]?.delta as any;
      if (!delta) continue;
      if (delta?.audio?.data) {
        yield delta.audio.data;
      }
    }
  })();
}

/** Speech-to-Text using gpt-4o-mini-transcribe. */
export async function speechToText(
  audioBuffer: Buffer,
  format: "wav" | "mp3" | "webm" | "m4a" = "wav",
  options?: AudioRequestOptions,
): Promise<{ text: string; durationSeconds: number | null }> {
  const file = await toFile(audioBuffer, `audio.${format}`);
  const response = await openai.audio.transcriptions.create({
    file,
    model: "gpt-4o-mini-transcribe",
    response_format: "verbose_json",
  }, requestOptions(options));
  return {
    text: response.text,
    durationSeconds: response.usage?.type === "duration"
      ? response.usage.seconds
      : response.duration,
  };
}

/** Streaming Speech-to-Text. */
export async function speechToTextStream(
  audioBuffer: Buffer,
  format: "wav" | "mp3" | "webm" = "wav",
  options?: AudioRequestOptions,
): Promise<AsyncIterable<string>> {
  const file = await toFile(audioBuffer, `audio.${format}`);
  const stream = await openai.audio.transcriptions.create({
    file,
    model: "gpt-4o-mini-transcribe",
    stream: true,
  }, requestOptions(options));

  return (async function* () {
    for await (const event of stream) {
      if (event.type === "transcript.text.delta") {
        yield event.delta;
      }
    }
  })();
}
