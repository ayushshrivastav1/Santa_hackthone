import { synthesizeSpeechServerFn } from "@/lib/voice/gnani-fn";
import { base64ToBytes } from "@/lib/voice/wav-encoder";

const clientPhraseCache = new Map<string, string>();
const MAX_CACHE_ENTRIES = 30;
let activeAudio: HTMLAudioElement | null = null;

export function stopShortReplySpeech(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }
  if (typeof window !== "undefined" && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}

function speakBrowserFallback(text: string): void {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

/**
 * Speaks short Sunbeam replies / Calm Mode prompts via Gnani TTS (cached),
 * falling back cleanly to browser speechSynthesis.
 * Hover-to-read stays strictly on browser voice in language-tts.tsx.
 */
export async function speakShortReply(rawText: string, enabled: boolean): Promise<void> {
  if (!enabled || typeof window === "undefined") return;
  const text = rawText.trim().slice(0, 240);
  if (!text) return;

  stopShortReplySpeech();

  const cachedUrl = clientPhraseCache.get(text);
  if (cachedUrl) {
    try {
      const audio = new Audio(cachedUrl);
      activeAudio = audio;
      await audio.play();
      return;
    } catch {
      clientPhraseCache.delete(text);
    }
  }

  try {
    const result = await synthesizeSpeechServerFn({ data: { text } });
    if (result.ok && result.audioBase64) {
      const bytes = base64ToBytes(result.audioBase64);
      const copy = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(copy).set(bytes);
      const blob = new Blob([copy], { type: result.contentType ?? "audio/wav" });
      const url = URL.createObjectURL(blob);

      if (clientPhraseCache.size >= MAX_CACHE_ENTRIES) {
        const firstKey = clientPhraseCache.keys().next().value;
        if (firstKey !== undefined) {
          const oldUrl = clientPhraseCache.get(firstKey);
          if (oldUrl) URL.revokeObjectURL(oldUrl);
          clientPhraseCache.delete(firstKey);
        }
      }
      clientPhraseCache.set(text, url);

      const audio = new Audio(url);
      activeAudio = audio;
      await audio.play();
      return;
    }
  } catch {
    // Fall through to browser speechSynthesis.
  }

  speakBrowserFallback(text);
}
