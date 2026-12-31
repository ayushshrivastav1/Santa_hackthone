import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Mic, MicOff, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { transcribeAudioServerFn } from "@/lib/voice/gnani-fn";
import { blobToWav16kMono, bytesToBase64, MAX_RECORDING_SECONDS } from "@/lib/voice/wav-encoder";

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function VoicePushToTalk({
  disabled,
  onTranscript,
}: {
  disabled: boolean;
  onTranscript: (transcript: string, source: "gnani" | "browser") => void | Promise<void>;
}) {
  const [phase, setPhase] = useState<"idle" | "recording" | "processing">("idle");
  const [secondsLeft, setSecondsLeft] = useState(MAX_RECORDING_SECONDS);
  const [statusMessage, setStatusMessage] = useState("Tap to speak (max 15 seconds).");
  const [lastTranscript, setLastTranscript] = useState("");
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const timerRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);

  const releaseAllAudio = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore already-stopped recorder errors.
      }
    }
    recorderRef.current = null;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore.
      }
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
  }, []);

  // Emergency stop immediately releases the microphone.
  useEffect(() => {
    if (disabled) {
      releaseAllAudio();
      setPhase("idle");
      setSecondsLeft(MAX_RECORDING_SECONDS);
      setStatusMessage("Microphone stopped by emergency stop.");
    }
  }, [disabled, releaseAllAudio]);

  useEffect(() => () => releaseAllAudio(), [releaseAllAudio]);

  const tryBrowserSpeechFallback = useCallback(
    (reason: string) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setStatusMessage(`${reason} Use the text box below instead.`);
        setPhase("idle");
        inFlightRef.current = false;
        return;
      }

      setStatusMessage(`${reason} Listening with browser speech fallback…`);
      const recognition = new Ctor();
      recognition.lang = "en-IN";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      let gotResult = false;
      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript?.trim() ?? "";
        if (transcript) {
          gotResult = true;
          setLastTranscript(transcript);
          setStatusMessage("Heard via browser speech fallback.");
          void onTranscript(transcript, "browser");
        }
      };
      recognition.onerror = () => {
        setStatusMessage("Voice unavailable. Please use the text box below.");
        setPhase("idle");
        inFlightRef.current = false;
      };
      recognition.onend = () => {
        recognitionRef.current = null;
        if (!gotResult) {
          setStatusMessage("No speech heard. Try again or use the text box below.");
        }
        setPhase("idle");
        inFlightRef.current = false;
      };

      try {
        recognition.start();
      } catch {
        setStatusMessage("Browser speech unavailable. Use the text box below.");
        setPhase("idle");
        inFlightRef.current = false;
      }
    },
    [onTranscript],
  );

  const processRecording = useCallback(
    async (chunks: Blob[], mimeType: string) => {
      setPhase("processing");
      setStatusMessage("Converting audio to 16 kHz WAV and transcribing…");
      try {
        const rawBlob = new Blob(chunks, { type: mimeType || "audio/webm" });
        const wavBytes = await blobToWav16kMono(rawBlob);
        const audioWavBase64 = bytesToBase64(wavBytes);
        const result = await transcribeAudioServerFn({ data: { audioWavBase64 } });

        if (result.ok && result.transcript) {
          setLastTranscript(result.transcript);
          setStatusMessage("Transcribed with Gnani (Prisma v3.0).");
          await onTranscript(result.transcript, "gnani");
          setPhase("idle");
          inFlightRef.current = false;
          return;
        }

        if (result.fallbackReason === "empty") {
          setStatusMessage(result.message ?? "No speech heard. Try again or type below.");
          setPhase("idle");
          inFlightRef.current = false;
          return;
        }

        tryBrowserSpeechFallback(result.message ?? "Gnani STT unavailable.");
      } catch {
        tryBrowserSpeechFallback("Transcription failed.");
      }
    },
    [onTranscript, tryBrowserSpeechFallback],
  );

  const stopRecording = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop();
    } else if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
  }, []);

  const startRecording = async () => {
    if (disabled || inFlightRef.current || phase !== "idle") return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      tryBrowserSpeechFallback("Microphone recorder unavailable.");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      tryBrowserSpeechFallback("MediaRecorder unavailable.");
      return;
    }

    inFlightRef.current = true;
    chunksRef.current = [];
    setSecondsLeft(MAX_RECORDING_SECONDS);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "";
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        if (mediaStreamRef.current) {
          for (const track of mediaStreamRef.current.getTracks()) {
            track.stop();
          }
          mediaStreamRef.current = null;
        }
        const recordedMime = recorder.mimeType || mimeType || "audio/webm";
        const chunks = [...chunksRef.current];
        chunksRef.current = [];
        recorderRef.current = null;
        if (chunks.length === 0) {
          setStatusMessage("No audio captured. Try again or type below.");
          setPhase("idle");
          inFlightRef.current = false;
          return;
        }
        void processRecording(chunks, recordedMime);
      };

      recorder.start();
      setPhase("recording");
      setStatusMessage("Recording… speak Hindi, English, or Hinglish.");

      const startedAtMs = Date.now();
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAtMs) / 1000);
        const left = Math.max(0, MAX_RECORDING_SECONDS - elapsed);
        setSecondsLeft(left);
        if (left <= 0) {
          stopRecording();
        }
      }, 250);
    } catch (error) {
      inFlightRef.current = false;
      setPhase("idle");
      const name = error instanceof Error ? error.name : "";
      if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setStatusMessage("No microphone found. Type your command below instead.");
      } else if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setStatusMessage("Microphone permission denied. Type your command below instead.");
      } else {
        setStatusMessage("Microphone unavailable. Type your command below instead.");
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {phase === "recording" ? (
          <Button
            type="button"
            className="min-h-11 gap-2 bg-stress-high font-semibold text-destructive-foreground hover:bg-stress-high/90"
            onClick={stopRecording}
          >
            <Square className="size-4" aria-hidden="true" />
            Stop ({secondsLeft}s)
          </Button>
        ) : (
          <Button
            type="button"
            disabled={disabled || phase === "processing"}
            className="min-h-11 gap-2 bg-sunshine font-semibold text-primary-foreground hover:bg-sunshine/90"
            onClick={() => void startRecording()}
          >
            {phase === "processing" ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : disabled ? (
              <MicOff className="size-4" aria-hidden="true" />
            ) : (
              <Mic className="size-4" aria-hidden="true" />
            )}
            {phase === "processing" ? "Transcribing…" : "Push to talk"}
          </Button>
        )}
        <p className="text-xs text-muted-foreground" role="status" aria-live="polite">
          {statusMessage}
        </p>
      </div>
      {lastTranscript ? (
        <p className="rounded-lg border border-border/70 bg-muted/40 px-3 py-2 text-xs text-foreground">
          <span className="font-semibold text-muted-foreground">Heard: </span>“{lastTranscript}”
        </p>
      ) : null}
    </div>
  );
}
