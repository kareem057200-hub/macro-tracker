import OpenAI from "openai";

function createConfiguredClient(): OpenAI {
  const apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY?.trim();
  const baseURL = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL?.trim();
  if (!apiKey || !baseURL) {
    throw new Error(
      "OpenAI AI integration is not configured. Set AI_INTEGRATIONS_OPENAI_API_KEY and AI_INTEGRATIONS_OPENAI_BASE_URL.",
    );
  }
  return new OpenAI({ apiKey, baseURL });
}

/**
 * Defer configuration checks until an AI operation is used. Importing this
 * package must not prevent non-AI API routes from starting.
 */
let activeClient: OpenAI | null = null;
export const openai: OpenAI = new Proxy({} as OpenAI, {
  get(_target, property) {
    if (property === Symbol.toStringTag) return "OpenAI";
    const client = activeClient ?? (activeClient = createConfiguredClient());
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
