import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearGnaniTtsCache,
  synthesizeWithGnani,
  transcribeWithGnani,
} from "@/lib/voice/gnani.server";
import { encodePcm16MonoWav, TARGET_SAMPLE_RATE } from "@/lib/voice/wav-encoder";

function ascii(bytes: Uint8Array, start: number, len: number): string {
  return String.fromCharCode(...bytes.slice(start, start + len));
}

describe("Phase 4 WAV encoder", () => {
  it("writes a valid 16 kHz mono 16-bit PCM WAV header", () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1, -1]);
    const wav = encodePcm16MonoWav(samples, TARGET_SAMPLE_RATE);
    const view = new DataView(wav.buffer);

    expect(wav.byteLength).toBe(44 + samples.length * 2);
    expect(ascii(wav, 0, 4)).toBe("RIFF");
    expect(ascii(wav, 8, 4)).toBe("WAVE");
    expect(ascii(wav, 12, 4)).toBe("fmt ");
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(16_000);
    expect(view.getUint16(34, true)).toBe(16); // 16-bit
    expect(ascii(wav, 36, 4)).toBe("data");
    expect(view.getUint32(40, true)).toBe(samples.length * 2);
  });
});

describe("Phase 4 Gnani STT & TTS server client", () => {
  const sampleWavBase64 = Buffer.from(encodePcm16MonoWav(new Float32Array(160))).toString("base64");

  beforeEach(() => {
    clearGnaniTtsCache();
  });

  it("falls back cleanly when GNANI_API_KEY is missing", async () => {
    const stt = await transcribeWithGnani(sampleWavBase64, { apiKey: "" });
    expect(stt.ok).toBe(false);
    expect(stt.fallbackReason).toBe("missing_key");

    const tts = await synthesizeWithGnani("Take a breath", { apiKey: "" });
    expect(tts.ok).toBe(false);
    expect(tts.fallbackReason).toBe("missing_key");
  });

  it("posts exact Prisma v3.0 Hinglish transliterate fields and X-API-Key-ID header", async () => {
    let seenUrl = "";
    let seenHeader: string | null = null;
    let seenFields: Record<string, unknown> = {};

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      seenUrl = url;
      const headers = new Headers(init?.headers);
      seenHeader = headers.get("X-API-Key-ID");
      const form = init?.body as FormData;
      seenFields = {
        model: form.get("model"),
        language_code: form.get("language_code"),
        format: form.get("format"),
        hasFile: form.get("audio_file") instanceof Blob,
      };
      return new Response(JSON.stringify({ transcript: "pandrah minute focus shuru karo" }), {
        status: 200,
      });
    });

    const result = await transcribeWithGnani(sampleWavBase64, {
      apiKey: "test-gnani-key",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(result).toEqual({
      ok: true,
      transcript: "pandrah minute focus shuru karo",
      source: "gnani",
    });
    expect(seenUrl).toBe("https://api.vachana.ai/stt/v3");
    expect(seenHeader).toBe("test-gnani-key");
    expect(seenFields).toEqual({
      model: "prisma-v3.0",
      language_code: "hi-IN,en-IN",
      format: "transliterate",
      hasFile: true,
    });
  });

  it("handles 429, 403, and empty transcripts gracefully", async () => {
    const r429 = await transcribeWithGnani(sampleWavBase64, {
      apiKey: "k",
      fetchImpl: vi.fn(async () => new Response("", { status: 429 })) as unknown as typeof fetch,
    });
    expect(r429.fallbackReason).toBe("rate_limited");

    const r401 = await transcribeWithGnani(sampleWavBase64, {
      apiKey: "k",
      fetchImpl: vi.fn(async () => new Response("", { status: 401 })) as unknown as typeof fetch,
    });
    expect(r401.fallbackReason).toBe("forbidden");
    expect(r401.message).toContain("HTTP 401");

    const r403 = await transcribeWithGnani(sampleWavBase64, {
      apiKey: "k",
      fetchImpl: vi.fn(async () => new Response("", { status: 403 })) as unknown as typeof fetch,
    });
    expect(r403.fallbackReason).toBe("forbidden");
    expect(r403.message).toContain("HTTP 403");

    const empty = await transcribeWithGnani(sampleWavBase64, {
      apiKey: "k",
      fetchImpl: vi.fn(
        async () => new Response(JSON.stringify({ transcript: "   " }), { status: 200 }),
      ) as unknown as typeof fetch,
    });
    expect(empty.fallbackReason).toBe("empty");
  });

  it("uses Timbre v3.0 Shivani voice for TTS and caches repeated phrases", async () => {
    const wavBytes = encodePcm16MonoWav(new Float32Array(32));
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      expect(body["model"]).toBe("timbre-v3.0");
      expect(body["voice"]).toBe("Shivani");
      expect(body["language"]).toBe("hi-en");
      return new Response(new Uint8Array(wavBytes), {
        status: 200,
        headers: { "Content-Type": "audio/wav" },
      });
    });

    const first = await synthesizeWithGnani("Take one slow breath.", {
      apiKey: "k",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(first.ok).toBe(true);
    expect(first.cached).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = await synthesizeWithGnani("Take one slow breath.", {
      apiKey: "k",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(second.ok).toBe(true);
    expect(second.cached).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
