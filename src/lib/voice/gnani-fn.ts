import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { z } from "zod";

import { extractClientKey, SlidingWindowRateLimiter } from "@/lib/agent/rate-limit";
import {
  synthesizeWithGnani,
  transcribeWithGnani,
  type SttResult,
  type TtsResult,
} from "@/lib/voice/gnani.server";

const sttLimiter = new SlidingWindowRateLimiter(12, 60_000);
const ttsLimiter = new SlidingWindowRateLimiter(20, 60_000);

const SttInputSchema = z.object({
  audioWavBase64: z.string().min(60).max(2_200_000),
});

const TtsInputSchema = z.object({
  text: z.string().trim().min(1).max(240),
});

export const transcribeAudioServerFn = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => SttInputSchema.parse(data))
  .handler(async ({ data }): Promise<SttResult> => {
    const clientKey = extractClientKey(getRequestHeaders());
    if (!sttLimiter.allow(clientKey)) {
      return {
        ok: false,
        transcript: "",
        source: "unavailable",
        fallbackReason: "rate_limited",
        message: "Too many voice requests. Please wait a minute or type your command.",
      };
    }

    return transcribeWithGnani(data.audioWavBase64);
  });

export const synthesizeSpeechServerFn = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => TtsInputSchema.parse(data))
  .handler(async ({ data }): Promise<TtsResult> => {
    const clientKey = extractClientKey(getRequestHeaders());
    if (!ttsLimiter.allow(clientKey)) {
      return {
        ok: false,
        source: "unavailable",
        fallbackReason: "rate_limited",
      };
    }

    return synthesizeWithGnani(data.text);
  });
