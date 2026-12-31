import { describe, expect, it } from "vitest";

import {
  createGestureTrackerState,
  GESTURE_COOLDOWN_MS,
  processGestureFrame,
  sensitivityToMinConfidence,
} from "@/lib/engines/gestures";

describe("Phase 5 hand-sign hold & cooldown engine", () => {
  it("maps sensitivity inversely to required confidence", () => {
    expect(sensitivityToMinConfidence(0)).toBeCloseTo(0.85);
    expect(sensitivityToMinConfidence(100)).toBeCloseTo(0.55);
  });

  it("triggers Thumb_Up only after holding 600ms", () => {
    let state = createGestureTrackerState();

    const r1 = processGestureFrame(state, "Thumb_Up", 0.9, 64, 1_000);
    expect(r1.triggeredAction).toBeNull();
    expect(r1.progress).toBe(0);
    state = r1.state;

    const r2 = processGestureFrame(state, "Thumb_Up", 0.9, 64, 1_400);
    expect(r2.triggeredAction).toBeNull();
    expect(r2.progress).toBeCloseTo(400 / 600);
    state = r2.state;

    const r3 = processGestureFrame(state, "Thumb_Up", 0.9, 64, 1_600);
    expect(r3.triggeredAction).toBe("start_timer");
    expect(r3.progress).toBe(1);
  });

  it("triggers Open_Palm pause after 600ms and respects cooldown", () => {
    let state = createGestureTrackerState();
    state = processGestureFrame(state, "Open_Palm", 0.9, 64, 1_000).state;
    const trigger = processGestureFrame(state, "Open_Palm", 0.9, 64, 1_600);
    expect(trigger.triggeredAction).toBe("pause_timer");
    state = trigger.state;

    // During cooldown (2s), repeated sign does not re-trigger
    const duringCooldown = processGestureFrame(state, "Open_Palm", 0.9, 64, 2_500);
    expect(duringCooldown.inCooldown).toBe(true);
    expect(duringCooldown.triggeredAction).toBeNull();

    // After cooldown, a fresh hold can start
    const afterCooldown = processGestureFrame(
      duringCooldown.state,
      "Open_Palm",
      0.9,
      64,
      1_600 + GESTURE_COOLDOWN_MS,
    );
    expect(afterCooldown.inCooldown).toBe(false);
    expect(afterCooldown.triggeredAction).toBeNull();
  });

  it("requires 1500ms hold for Closed_Fist emergency stop", () => {
    let state = createGestureTrackerState();
    state = processGestureFrame(state, "Closed_Fist", 0.9, 64, 0).state;

    const midway = processGestureFrame(state, "Closed_Fist", 0.9, 64, 1_000);
    expect(midway.triggeredAction).toBeNull();
    expect(midway.progress).toBeCloseTo(1_000 / 1_500);

    const complete = processGestureFrame(midway.state, "Closed_Fist", 0.9, 64, 1_500);
    expect(complete.triggeredAction).toBe("emergency_stop");
  });

  it("resets hold progress on low confidence or unsupported signs", () => {
    let state = createGestureTrackerState();
    state = processGestureFrame(state, "Thumb_Up", 0.9, 64, 0).state;
    state = processGestureFrame(state, "Thumb_Up", 0.2, 64, 400).state;
    expect(state.holdStartedAtMs).toBeNull();

    const restarted = processGestureFrame(state, "Thumb_Up", 0.9, 64, 500);
    expect(restarted.progress).toBe(0);
    expect(restarted.triggeredAction).toBeNull();
  });
});
