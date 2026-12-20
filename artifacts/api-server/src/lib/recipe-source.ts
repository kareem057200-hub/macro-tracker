import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";
import https, { type RequestOptions } from "node:https";

const MAX_PAGE_BYTES = 1_000_000;
const MAX_RECIPE_TEXT = 5_000;
const MAX_REDIRECTS = 3;
const MAX_FETCH_MS = 8_000;

export type RecipeSourceErrorCode =
  | "invalid_url"
  | "not_public"
  | "unavailable"
  | "unsupported_page"
  | "too_large"
  | "aborted";

export class RecipeSourceError extends Error {
  constructor(readonly code: RecipeSourceErrorCode) {
    super(code);
    this.name = "RecipeSourceError";
  }
}

type AddressRecord = { address: string; family: number };
type RecipePage = {
  statusCode: number;
  headers: Record<string, string | string[] | undefined>;
  body: Buffer | null;
};

type RecipeSourceDependencies = {
  resolveAddresses?: (hostname: string) => Promise<AddressRecord[]>;
  requestPage?: (url: URL, address: string, timeoutMs: number, signal?: AbortSignal) => Promise<RecipePage>;
};

function ipv4Number(address: string): number | null {
  const parts = address.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    value = (value * 256 + octet) >>> 0;
  }
  return value >>> 0;
}

function inRange(address: number, base: number, prefix: number): boolean {
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (address & mask) === (base & mask);
}

export function isPublicRecipeIpv4(address: string): boolean {
  const value = ipv4Number(address);
  if (value === null) return false;
  const blocked: Array<[string, number]> = [
    ["0.0.0.0", 8],
    ["10.0.0.0", 8],
    ["100.64.0.0", 10],
    ["127.0.0.0", 8],
    ["169.254.0.0", 16],
    ["172.16.0.0", 12],
    ["192.0.0.0", 24],
    ["192.0.2.0", 24],
    ["192.88.99.0", 24],
    ["192.168.0.0", 16],
    ["198.18.0.0", 15],
    ["198.51.100.0", 24],
    ["203.0.113.0", 24],
    ["224.0.0.0", 4],
    ["240.0.0.0", 4],
  ];
  return !blocked.some(([base, prefix]) => {
    const baseValue = ipv4Number(base);
    return baseValue !== null && inRange(value, baseValue, prefix);
  });
}

function validateRecipeUrl(input: string): URL {
  if (input.length > 2_048) throw new RecipeSourceError("invalid_url");
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new RecipeSourceError("invalid_url");
  }
  const hostname = url.hostname.toLowerCase();
  if (
    url.protocol !== "https:"
    || url.username
    || url.password
    || (url.port && url.port !== "443")
    || !hostname.includes(".")
    || hostname.length > 253
    || hostname.endsWith(".")
    || hostname === "localhost"
    || hostname.endsWith(".localhost")
    || hostname.endsWith(".local")
    || hostname.endsWith(".internal")
    || hostname.endsWith(".test")
    || hostname.endsWith(".invalid")
    || isIP(hostname) !== 0
  ) {
    throw new RecipeSourceError("not_public");
  }
  url.hash = "";
  return url;
}

async function lookupPublicAddresses(hostname: string): Promise<AddressRecord[]> {
  try {
    return await dnsLookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new RecipeSourceError("unavailable");
  }
}

function resolveWithDeadline(
  resolve: (hostname: string) => Promise<string>,
  hostname: string,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<string> {
  return new Promise((resolveResult, reject) => {
    if (signal?.aborted) {
      reject(new RecipeSourceError("aborted"));
      return;
    }
    let settled = false;
    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      callback();
    };
    const onAbort = () => finish(() => reject(new RecipeSourceError("aborted")));
    const timer = setTimeout(() => finish(() => reject(new RecipeSourceError("unavailable"))), timeoutMs);
    signal?.addEventListener("abort", onAbort, { once: true });
    resolve(hostname).then(
      (address) => finish(() => resolveResult(address)),
      (error) => finish(() => reject(error)),
    );
  });
}

function requestPinnedPage(url: URL, address: string, timeoutMs: number, signal?: AbortSignal): Promise<RecipePage> {
  return new Promise((resolve, reject) => {
    const pinLookup = ((_hostname: string, _options: unknown, callback: (error: NodeJS.ErrnoException | null, address: string, family: number) => void) => {
      callback(null, address, 4);
    }) as NonNullable<RequestOptions["lookup"]>;

    const request = https.request({
      protocol: "https:",
      hostname: url.hostname,
      port: 443,
      path: `${url.pathname}${url.search}`,
      method: "GET",
      servername: url.hostname,
      family: 4,
      lookup: pinLookup,
      signal,
      maxHeaderSize: 16 * 1024,
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "Accept-Encoding": "identity",
        "User-Agent": "MacrozaRecipeReader/1.0",
        Connection: "close",
      },
    }, (response) => {
      const headers = response.headers;
      const statusCode = response.statusCode ?? 0;
      if ([301, 302, 303, 307, 308].includes(statusCode)) {
        response.resume();
        resolve({ statusCode, headers, body: null });
        return;
      }
      const contentLength = Number(headers["content-length"]);
      if (Number.isFinite(contentLength) && contentLength > MAX_PAGE_BYTES) {
        request.destroy(new RecipeSourceError("too_large"));
        return;
      }
      const chunks: Buffer[] = [];
      let total = 0;
      response.on("data", (chunk: Buffer | string) => {
        const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        total += bytes.byteLength;
        if (total > MAX_PAGE_BYTES) {
          request.destroy(new RecipeSourceError("too_large"));
          return;
        }
        chunks.push(bytes);
      });
      response.on("end", () => resolve({
        statusCode,
        headers,
        body: Buffer.concat(chunks, total),
      }));
      response.on("error", reject);
    });
    request.setTimeout(timeoutMs, () => request.destroy(new RecipeSourceError("unavailable")));
    request.once("error", reject);
    request.end();
  });
}

function decodeHtmlEntities(value: string): string {
  const named: Record<string, string> = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: "\"",
  };
  return value.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (match, entity: string) => {
    if (entity[0] !== "#") return named[entity.toLowerCase()] ?? match;
    const isHex = entity[1]?.toLowerCase() === "x";
    const point = Number.parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10);
    if (!Number.isInteger(point) || point <= 0 || point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff)) return "�";
    return String.fromCodePoint(point);
  });
}

function textFromMarkup(value: string): string {
  return decodeHtmlEntities(
    value
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
      .replace(/<\/?(?:br|p|div|li|h[1-6]|section|article|tr)\b[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[\t\f\v ]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function recipeInstructions(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(recipeInstructions);
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  if (typeof record.text === "string") return [record.text];
  if (typeof record.name === "string" && !record.itemListElement) return [record.name];
  return recipeInstructions(record.itemListElement ?? record.steps ?? record.description);
}

function findRecipe(value: unknown, depth = 0): Record<string, unknown> | null {
  if (depth > 10) return null;
  if (Array.isArray(value)) {
    for (const item of value.slice(0, 100)) {
      const match = findRecipe(item, depth + 1);
      if (match) return match;
    }
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const types = Array.isArray(record["@type"]) ? record["@type"] : [record["@type"]];
  if (types.some((type) => typeof type === "string" && /(?:^|\/)Recipe$/i.test(type))) return record;
  for (const child of Object.values(record)) {
    const match = findRecipe(child, depth + 1);
    if (match) return match;
  }
  return null;
}

export function extractRecipeText(html: string): string {
  const jsonLdScripts = [...html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)];
  for (const [, rawJson] of jsonLdScripts) {
    try {
      const recipe = findRecipe(JSON.parse(rawJson));
      if (!recipe) continue;
      const title = typeof recipe.name === "string" ? recipe.name : "";
      const description = typeof recipe.description === "string" ? recipe.description : "";
      const ingredients = Array.isArray(recipe.recipeIngredient)
        ? recipe.recipeIngredient.filter((item): item is string => typeof item === "string")
        : [];
      const instructions = recipeInstructions(recipe.recipeInstructions).filter(Boolean);
      const structuredText = [
        title,
        description,
        ...(ingredients.length ? ["Ingredients:", ...ingredients] : []),
        ...(instructions.length ? ["Instructions:", ...instructions] : []),
      ].join("\n").trim();
      if (structuredText.length >= 20) return structuredText.slice(0, MAX_RECIPE_TEXT);
    } catch {
      // Continue to visible page text when the site's JSON-LD is malformed.
    }
  }

  const mainSection = html.match(/<(?:main|article)\b[^>]*>([\s\S]*?)<\/(?:main|article)\s*>/i)?.[1] ?? html;
  const visibleText = textFromMarkup(mainSection).slice(0, MAX_RECIPE_TEXT);
  if (visibleText.length < 20) throw new RecipeSourceError("unsupported_page");
  return visibleText;
}

function responseHeader(headers: RecipePage["headers"], name: string): string {
  const value = headers[name];
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export async function fetchPublicRecipeText(
  input: string,
  dependencies: RecipeSourceDependencies = {},
  signal?: AbortSignal,
): Promise<string> {
  const resolveAddresses = dependencies.resolveAddresses ?? lookupPublicAddresses;
  const requestPage = dependencies.requestPage ?? requestPinnedPage;
  const deadline = Date.now() + MAX_FETCH_MS;
  let url = validateRecipeUrl(input);

  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    if (signal?.aborted) throw new RecipeSourceError("aborted");
    const timeoutMs = Math.max(1, deadline - Date.now());
    const address = await resolveWithDeadline(
      (hostname) => resolveAddresses(hostname).then((addresses) => {
        const ipv4 = addresses.filter((item) => item.family === 4);
        if (ipv4.length === 0 || ipv4.some((item) => !isPublicRecipeIpv4(item.address))) {
          throw new RecipeSourceError("not_public");
        }
        return ipv4[0].address;
      }),
      url.hostname,
      timeoutMs,
      signal,
    );
    const response = await requestPage(url, address, timeoutMs, signal);
    if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
      const location = responseHeader(response.headers, "location");
      if (!location || redirects === MAX_REDIRECTS) throw new RecipeSourceError("unsupported_page");
      try {
        url = validateRecipeUrl(new URL(location, url).toString());
      } catch (error) {
        if (error instanceof RecipeSourceError) throw error;
        throw new RecipeSourceError("unsupported_page");
      }
      continue;
    }
    if (response.statusCode !== 200 || !response.body) throw new RecipeSourceError("unsupported_page");
    const contentType = responseHeader(response.headers, "content-type").toLowerCase();
    const contentEncoding = responseHeader(response.headers, "content-encoding").toLowerCase();
    if (
      (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml"))
      || (contentEncoding && contentEncoding !== "identity")
    ) {
      throw new RecipeSourceError("unsupported_page");
    }
    return extractRecipeText(response.body.toString("utf8"));
  }
  throw new RecipeSourceError("unsupported_page");
}
