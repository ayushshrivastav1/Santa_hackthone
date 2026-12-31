export type SupportedHandSign = "Thumb_Up" | "Open_Palm" | "Closed_Fist";
export type HandSignAction = "start_timer" | "pause_timer" | "emergency_stop";

export const HAND_SIGN_LABELS: Record<SupportedHandSign, string> = {
  Thumb_Up: "Thumb up (Start timer)",
  Open_Palm: "Open palm (Pause timer)",
  Closed_Fist: "Closed fist (Emergency stop)",
};

export const HAND_SIGN_HOLD_MS: Record<SupportedHandSign, number> = {
  Thumb_Up: 600,
  Open_Palm: 600,
  Closed_Fist: 1500,
};

export const HAND_SIGN_TO_ACTION: Record<SupportedHandSign, HandSignAction> = {
  Thumb_Up: "start_timer",
  Open_Palm: "pause_timer",
  Closed_Fist: "emergency_stop",
};

export const GESTURE_COOLDOWN_MS = 2000;

export function sensitivityToMinConfidence(sensitivity: number): number {
  const clamped = Math.max(0, Math.min(100, sensitivity));
  // 0% sensitivity -> 0.85 confidence required; 100% sensitivity -> 0.55
  return 0.85 - (clamped / 100) * 0.3;
}

export function isSupportedHandSign(name: string): name is SupportedHandSign {
  return name === "Thumb_Up" || name === "Open_Palm" || name === "Closed_Fist";
}

export interface GestureTrackerState {
  activeSign: SupportedHandSign | null;
  holdStartedAtMs: number | null;
  cooldownUntilMs: number;
}

export interface GestureFrameResult {
  state: GestureTrackerState;
  detectedSign: SupportedHandSign | null;
  progress: number;
  triggeredAction: HandSignAction | null;
  inCooldown: boolean;
}

export function createGestureTrackerState(): GestureTrackerState {
  return {
    activeSign: null,
    holdStartedAtMs: null,
    cooldownUntilMs: 0,
  };
}

/**
 * Pure hold-duration + cooldown state machine for hand signs.
 * Prevents accidental flicker triggers and enforces 1.5s hold for emergency stop.
 */
export function processGestureFrame(
  prev: GestureTrackerState,
  rawSign: string | null,
  confidence: number,
  sensitivity: number,
  nowMs: number,
): GestureFrameResult {
  const minConfidence = sensitivityToMinConfidence(sensitivity);
  const inCooldown = nowMs < prev.cooldownUntilMs;

  if (!rawSign || !isSupportedHandSign(rawSign) || confidence < minConfidence) {
    return {
      state: { ...prev, activeSign: null, holdStartedAtMs: null },
      detectedSign: null,
      progress: 0,
      triggeredAction: null,
      inCooldown,
    };
  }

  if (inCooldown) {
    return {
      state: { ...prev, activeSign: rawSign, holdStartedAtMs: null },
      detectedSign: rawSign,
      progress: 0,
      triggeredAction: null,
      inCooldown: true,
    };
  }

  const holdStartedAtMs =
    prev.activeSign === rawSign && prev.holdStartedAtMs !== null ? prev.holdStartedAtMs : nowMs;
  const elapsed = Math.max(0, nowMs - holdStartedAtMs);
  const required = HAND_SIGN_HOLD_MS[rawSign];
  const progress = Math.min(1, elapsed / required);

  if (elapsed >= required) {
    return {
      state: {
        activeSign: null,
        holdStartedAtMs: null,
        cooldownUntilMs: nowMs + GESTURE_COOLDOWN_MS,
      },
      detectedSign: rawSign,
      progress: 1,
      triggeredAction: HAND_SIGN_TO_ACTION[rawSign],
      inCooldown: false,
    };
  }

  return {
    state: {
      activeSign: rawSign,
      holdStartedAtMs,
      cooldownUntilMs: prev.cooldownUntilMs,
    },
    detectedSign: rawSign,
    progress,
    triggeredAction: null,
    inCooldown: false,
  };
}
