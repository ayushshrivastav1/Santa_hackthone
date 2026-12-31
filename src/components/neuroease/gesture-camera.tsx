import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Hand, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  createGestureTrackerState,
  HAND_SIGN_LABELS,
  processGestureFrame,
  type GestureTrackerState,
  type HandSignAction,
  type SupportedHandSign,
} from "@/lib/engines/gestures";

const MEDIAPIPE_WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const GESTURE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";

interface RecognizerLike {
  recognizeForVideo: (
    video: HTMLVideoElement,
    timestampMs: number,
  ) => { gestures?: Array<Array<{ categoryName?: string; score?: number }>> };
  close: () => void;
}

export function GestureCamera({
  disabled,
  sensitivity,
  onAction,
}: {
  disabled: boolean;
  sensitivity: number;
  onAction: (action: HandSignAction) => void;
}) {
  const [status, setStatus] = useState<"idle" | "loading" | "active" | "error">("idle");
  const [message, setMessage] = useState(
    "Camera is off. Video stays on this device (model needs internet on first load).",
  );
  const [detectedSign, setDetectedSign] = useState<SupportedHandSign | null>(null);
  const [holdProgress, setHoldProgress] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognizerRef = useRef<RecognizerLike | null>(null);
  const rafRef = useRef<number | null>(null);
  const trackerRef = useRef<GestureTrackerState>(createGestureTrackerState());
  const sensitivityRef = useRef(sensitivity);
  const onActionRef = useRef(onAction);

  sensitivityRef.current = sensitivity;
  onActionRef.current = onAction;

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (recognizerRef.current) {
      try {
        recognizerRef.current.close();
      } catch {
        // Ignore close errors during teardown.
      }
      recognizerRef.current = null;
    }
    trackerRef.current = createGestureTrackerState();
    setDetectedSign(null);
    setHoldProgress(0);
  }, []);

  // Emergency stop immediately releases camera tracks.
  useEffect(() => {
    if (disabled) {
      stopCamera();
      setStatus("idle");
      setMessage("Camera stopped by emergency stop.");
    }
  }, [disabled, stopCamera]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const startCamera = async () => {
    if (disabled || status === "loading" || status === "active") return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setStatus("error");
      setMessage("Camera is unavailable in this browser. Use buttons or voice instead.");
      return;
    }

    setStatus("loading");
    setMessage("Loading MediaPipe hand-sign recognizer…");

    try {
      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
      const recognizer = (await vision.GestureRecognizer.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: GESTURE_MODEL_URL },
        runningMode: "VIDEO",
        numHands: 1,
      })) as unknown as RecognizerLike;
      recognizerRef.current = recognizer;

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 320, height: 240 },
        audio: false,
      });
      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) {
        stopCamera();
        setStatus("error");
        setMessage("Video preview unavailable.");
        return;
      }

      video.srcObject = stream;
      await video.play();

      setStatus("active");
      setMessage("Thumb up: start · Open palm: pause · Fist (1.5s): emergency stop.");

      let lastTs = -1;
      const loop = () => {
        if (!videoRef.current || !recognizerRef.current) return;
        const videoEl = videoRef.current;
        if (videoEl.readyState >= 2) {
          const nowMs = performance.now();
          if (nowMs > lastTs) {
            lastTs = nowMs;
            const output = recognizerRef.current.recognizeForVideo(videoEl, nowMs);
            const top = output.gestures?.[0]?.[0];
            const result = processGestureFrame(
              trackerRef.current,
              top?.categoryName ?? null,
              top?.score ?? 0,
              sensitivityRef.current,
              Date.now(),
            );
            trackerRef.current = result.state;
            setDetectedSign(result.detectedSign);
            setHoldProgress(result.progress);

            if (result.triggeredAction) {
              setMessage(`Triggered: ${result.triggeredAction.replace("_", " ")}`);
              onActionRef.current(result.triggeredAction);
              if (result.triggeredAction === "emergency_stop") {
                stopCamera();
                setStatus("idle");
                return;
              }
            }
          }
        }
        rafRef.current = window.requestAnimationFrame(loop);
      };
      rafRef.current = window.requestAnimationFrame(loop);
    } catch (error) {
      stopCamera();
      setStatus("error");
      const name = error instanceof Error ? error.name : "";
      if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setMessage("No camera detected on this device. Use buttons or voice instead.");
      } else if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setMessage("Camera permission denied. Allow camera access or use buttons instead.");
      } else {
        setMessage(
          "Hand-sign model couldn’t load (network offline or blocked). Use buttons or voice instead.",
        );
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {status === "active" ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-10 gap-2 border-coral/60"
            onClick={() => {
              stopCamera();
              setStatus("idle");
              setMessage("Camera stopped. Video stayed on this device.");
            }}
          >
            <CameraOff className="size-4" aria-hidden="true" />
            Stop camera
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            disabled={disabled || status === "loading"}
            className="min-h-10 gap-2 bg-sky/45 text-foreground hover:bg-sky/60"
            onClick={() => void startCamera()}
          >
            {status === "loading" ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Camera className="size-4" aria-hidden="true" />
            )}
            {status === "loading" ? "Starting…" : "Start camera"}
          </Button>
        )}
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Hand className="size-3.5 text-calm" aria-hidden="true" />
          {detectedSign ? HAND_SIGN_LABELS[detectedSign] : "No sign detected"}
        </span>
      </div>

      <div className={status === "active" ? "space-y-2" : "hidden"}>
        <video
          ref={videoRef}
          muted
          playsInline
          aria-label="Local hand-sign camera preview"
          className="aspect-[4/3] w-full max-w-[260px] -scale-x-100 rounded-xl border border-border bg-muted object-cover"
        />
        <div className="h-1.5 w-full max-w-[260px] overflow-hidden rounded-full bg-muted">
          <div
            className="h-full bg-sunshine transition-all duration-75"
            style={{ width: `${Math.round(holdProgress * 100)}%` }}
          />
        </div>
      </div>

      <p className="text-[11px] leading-4 text-muted-foreground" role="status" aria-live="polite">
        {message}
      </p>
    </div>
  );
}
