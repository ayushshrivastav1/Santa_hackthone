import { MAX_AUDIO_BYTES } from "@/lib/voice/wav-encoder";

const GNANI_STT_URL = "https://api.vachana.ai/stt/v3";
const GNANI_TTS_URL = "https://api.vachana.ai/api/v1/tts/inference";
const GNANI_STT_MODEL = "prisma-v3.0";
const GNANI_TTS_MODEL = "timbre-v3.0";
const GNANI_TTS_VOICE = "Shivani";
const REQUEST_TIMEOUT_MS = 15_000;
const MAX_TTS_CHARS = 240;
const MAX_TTS_CACHE_ITEMS = 40;

export interface SttResult {
  ok: boolean;
  transcript: string;
  source: "gnani" | "unavailable";
  fallbackReason?: "missing_key" | "rate_limited" | "forbidden" | "timeout" | "empty" | "error";
  message?: string;
}

export interface TtsResult {
  ok: boolean;
  audioBase64?: string;
  contentType?: string;
  cached?: boolean;
  source: "gnani" | "unavailable";
  fallbackReason?: "missing_key" | "rate_limited" | "forbidden" | "timeout" | "error";
}

export interface GnaniOptions {
  apiKey?: string | undefined;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const serverTtsCache = new Map<string, { audioBase64: string; contentType: string }>();

export function clearGnaniTtsCache(): void {
  serverTtsCache.clear();
}

function decodeBase64Node(b64: string): Uint8Array {
  return new Uint8Array(Buffer.from(b64, "base64"));
}

function encodeBase64Node(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64");
}

function extractTranscript(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const obj = payload as Record<string, unknown>;
  const direct = obj["transcript"] ?? obj["text"] ?? obj["result"];
  if (typeof direct === "string") return direct.trim();
  const data = obj["data"];
  if (data && typeof data === "object") {
    const nested =
      (data as Record<string, unknown>)["transcript"] ?? (data as Record<string, unknown>)["text"];
    if (typeof nested === "string") return nested.trim();
  }
  return "";
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

export async function transcribeWithGnani(
  audioWavBase64: string,
  options: GnaniOptions = {},
): Promise<SttResult> {
  const apiKey = (options.apiKey ?? process.env["GNANI_API_KEY"])?.trim();
  if (!apiKey) {
    return {
      ok: false,
      transcript: "",
      source: "unavailable",
      fallbackReason: "missing_key",
      message: "Gnani key not configured; using browser voice fallback.",
    };
  }

  const audioBytes = decodeBase64Node(audioWavBase64);
  if (audioBytes.byteLength < 44 || audioBytes.byteLength > MAX_AUDIO_BYTES) {
    return {
      ok: false,
      transcript: "",
      source: "unavailable",
      fallbackReason: "error",
      message: "Audio clip was empty or too large (max 15 seconds).",
    };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;

  const formData = new FormData();
  const arrayCopy = new ArrayBuffer(audioBytes.byteLength);
  new Uint8Array(arrayCopy).set(audioBytes);
  formData.append("audio_file", new Blob([arrayCopy], { type: "audio/wav" }), "command.wav");
  formData.append("model", GNANI_STT_MODEL);
  formData.append("language_code", "hi-IN,en-IN");
  formData.append("format", "transliterate");

  try {
    const response = await fetchWithTimeout(
      GNANI_STT_URL,
      {
        method: "POST",
        headers: { "X-API-Key-ID": apiKey },
        body: formData,
      },
      fetchImpl,
      timeoutMs,
    );

    if (response.status === 429) {
      return {
        ok: false,
        transcript: "",
        source: "unavailable",
        fallbackReason: "rate_limited",
        message: "Voice service is busy (429). Falling back to browser speech or text.",
      };
    }
    if (response.status === 403 || response.status === 401) {
      return {
        ok: false,
        transcript: "",
        source: "unavailable",
        fallbackReason: "forbidden",
        message: "Gnani API key or credits rejected (403). Falling back to browser speech or text.",
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        transcript: "",
        source: "unavailable",
        fallbackReason: "error",
        message: `Gnani STT error (${response.status}). Falling back to browser speech or text.`,
      };
    }

    const payload: unknown = await response.json();
    const transcript = extractTranscript(payload);
    if (!transcript) {
      return {
        ok: false,
        transcript: "",
        source: "unavailable",
        fallbackReason: "empty",
        message: "No speech heard. Try again or type your command.",
      };
    }

    return { ok: true, transcript, source: "gnani" };
  } catch (error) {
    const isAbort = error instanceof Error && error.name === "AbortError";
    return {
      ok: false,
      transcript: "",
      source: "unavailable",
      fallbackReason: isAbort ? "timeout" : "error",
      message: isAbort
        ? "Transcription timed out. Falling back to browser speech or text."
        : "Voice network error. Falling back to browser speech or text.",
    };
  }
}

export async function synthesizeWithGnani(
  rawText: string,
  options: GnaniOptions = {},
): Promise<TtsResult> {
  const text = rawText.trim().slice(0, MAX_TTS_CHARS);
  if (!text) {
    return { ok: false, source: "unavailable", fallbackReason: "error" };
  }

  const cached = serverTtsCache.get(text);
  if (cached) {
    return {
      ok: true,
      audioBase64: cached.audioBase64,
      contentType: cached.contentType,
      cached: true,
      source: "gnani",
    };
  }

  const apiKey = (options.apiKey ?? process.env["GNANI_API_KEY"])?.trim();
  if (!apiKey) {
    return { ok: false, source: "unavailable", fallbackReason: "missing_key" };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;

  try {
    const response = await fetchWithTimeout(
      GNANI_TTS_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key-ID": apiKey,
        },
        body: JSON.stringify({
          text,
          voice: GNANI_TTS_VOICE,
          model: GNANI_TTS_MODEL,
          language: "hi-en",
          audio_config: {
            sample_rate: 24000,
            container: "wav",
          },
        }),
      },
      fetchImpl,
      timeoutMs,
    );

    if (response.status === 429) {
      return { ok: false, source: "unavailable", fallbackReason: "rate_limited" };
    }
    if (response.status === 403 || response.status === 401) {
      return { ok: false, source: "unavailable", fallbackReason: "forbidden" };
    }
    if (!response.ok) {
      return { ok: false, source: "unavailable", fallbackReason: "error" };
    }

    const bytes = new Uint8Array(await response.arrayBuffer());
    const contentType = response.headers.get("content-type") ?? "audio/wav";
    const audioBase64 = encodeBase64Node(bytes);

    if (serverTtsCache.size >= MAX_TTS_CACHE_ITEMS) {
      const oldestKey = serverTtsCache.keys().next().value;
      if (oldestKey !== undefined) serverTtsCache.delete(oldestKey);
    }
    serverTtsCache.set(text, { audioBase64, contentType });

    return { ok: true, audioBase64, contentType, cached: false, source: "gnani" };
  } catch (error) {
    const isAbort = error instanceof Error && error.name === "AbortError";
    return {
      ok: false,
      source: "unavailable",
      fallbackReason: isAbort ? "timeout" : "error",
    };
  }
}
