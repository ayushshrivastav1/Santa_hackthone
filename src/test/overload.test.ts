import { describe, expect, it } from "vitest";

import {
  CALM_SNOOZE_MS,
  OVERLOAD_THRESHOLDS,
  calculateOverload,
  getMinutesSinceBreakToday,
  pickCalmTask,
  shouldOfferCalmMode,
} from "@/lib/engines/overload";
import type { NeuroTask } from "@/lib/engines/storage";

describe("Overload score engine", () => {
  it("returns no score and 'Check in to get started' when no signals exist", () => {
    const result = calculateOverload({
      latestMood: null,
      openTaskCount: 0,
      abandonedTimersToday: 0,
      minutesSinceLastBreak: null,
      sensitivity: "medium",
    });

    expect(result.hasSignals).toBe(false);
    expect(result.score).toBeNull();
    expect(result.reasons).toEqual([]);
    expect(result.summary).toBe("Check in to get started");
    expect(shouldOfferCalmMode(result, "focus", null, 1_000)).toBe(false);
  });

  it("scores latest mood check-in input and includes reason for mood <= 3", () => {
    const lowMood = calculateOverload({
      latestMood: 2,
      openTaskCount: 0,
      abandonedTimersToday: 0,
      minutesSinceLastBreak: null,
      sensitivity: "medium",
    });
    expect(lowMood.hasSignals).toBe(true);
    expect(lowMood.score).toBe(50);
    expect(lowMood.reasons).toEqual(["you rated 2/5"]);

    const greatMood = calculateOverload({
      latestMood: 5,
      openTaskCount: 0,
      abandonedTimersToday: 0,
      minutesSinceLastBreak: null,
      sensitivity: "medium",
    });
    expect(greatMood.score).toBe(0);
    expect(greatMood.reasons).toEqual([]);
  });

  it("scores open tasks above freeTasks threshold and caps contribution at 25", () => {
    const twoTasks = calculateOverload({
      latestMood: null,
      openTaskCount: 2,
      abandonedTimersToday: 0,
      minutesSinceLastBreak: null,
      sensitivity: "medium",
    });
    expect(twoTasks.score).toBe(0);

    const nineTasks = calculateOverload({
      latestMood: null,
      openTaskCount: 9,
      abandonedTimersToday: 0,
      minutesSinceLastBreak: null,
      sensitivity: "medium",
    });
    expect(nineTasks.score).toBe(25);
    expect(nineTasks.reasons).toEqual(["have 9 open tasks"]);
  });

  it("scores abandoned timers today and caps contribution at 20", () => {
    const oneAbandoned = calculateOverload({
      latestMood: null,
      openTaskCount: 0,
      abandonedTimersToday: 1,
      minutesSinceLastBreak: null,
      sensitivity: "medium",
    });
    expect(oneAbandoned.score).toBe(10);
    expect(oneAbandoned.reasons).toEqual(["stopped 1 timer early today"]);

    const fiveAbandoned = calculateOverload({
      latestMood: null,
      openTaskCount: 0,
      abandonedTimersToday: 5,
      minutesSinceLastBreak: null,
      sensitivity: "medium",
    });
    expect(fiveAbandoned.score).toBe(20);
    expect(fiveAbandoned.reasons).toEqual(["stopped 5 timers early today"]);
  });

  it("scores time since last break starting at 60 min and caps at 20", () => {
    const underThreshold = calculateOverload({
      latestMood: null,
      openTaskCount: 0,
      abandonedTimersToday: 0,
      minutesSinceLastBreak: 45,
      sensitivity: "medium",
    });
    expect(underThreshold.score).toBe(0);

    const ninetyMin = calculateOverload({
      latestMood: null,
      openTaskCount: 0,
      abandonedTimersToday: 0,
      minutesSinceLastBreak: 90,
      sensitivity: "medium",
    });
    expect(ninetyMin.score).toBe(15);
    expect(ninetyMin.reasons).toEqual(["90 min since your last break"]);

    const threeHours = calculateOverload({
      latestMood: null,
      openTaskCount: 0,
      abandonedTimersToday: 0,
      minutesSinceLastBreak: 180,
      sensitivity: "medium",
    });
    expect(threeHours.score).toBe(20);
  });

  it("combines reasons clearly and applies sensitivity thresholds", () => {
    const medium = calculateOverload({
      latestMood: 2,
      openTaskCount: 5,
      abandonedTimersToday: 0,
      minutesSinceLastBreak: null,
      sensitivity: "medium",
    });
    expect(medium.score).toBe(62);
    expect(medium.threshold).toBe(OVERLOAD_THRESHOLDS.medium);
    expect(medium.summary).toBe("You rated 2/5 and have 5 open tasks");
    expect(shouldOfferCalmMode(medium, "focus", null)).toBe(true);

    const lowSensitivity = calculateOverload({
      latestMood: 2,
      openTaskCount: 5,
      abandonedTimersToday: 0,
      minutesSinceLastBreak: null,
      sensitivity: "low",
    });
    expect(lowSensitivity.threshold).toBe(OVERLOAD_THRESHOLDS.low);
    expect(shouldOfferCalmMode(lowSensitivity, "focus", null)).toBe(false);

    const highSensitivity = calculateOverload({
      latestMood: 2,
      openTaskCount: 2,
      abandonedTimersToday: 0,
      minutesSinceLastBreak: null,
      sensitivity: "high",
    });
    expect(highSensitivity.score).toBe(50);
    expect(shouldOfferCalmMode(highSensitivity, "focus", null)).toBe(true);

    const veryLowMood = calculateOverload({
      latestMood: 1,
      openTaskCount: 0,
      abandonedTimersToday: 0,
      minutesSinceLastBreak: null,
      sensitivity: "medium",
    });
    expect(veryLowMood.score).toBe(65);
    expect(shouldOfferCalmMode(veryLowMood, "focus", null)).toBe(true);
  });

  it("respects 10-minute snooze and does not offer when already in Calm Mode", () => {
    const now = 1_000_000;
    const high = calculateOverload({
      latestMood: 1,
      openTaskCount: 5,
      abandonedTimersToday: 1,
      minutesSinceLastBreak: 60,
      sensitivity: "medium",
    });
    expect(high.score).toBe(92);

    const snoozedUntil = now + CALM_SNOOZE_MS;
    expect(shouldOfferCalmMode(high, "focus", snoozedUntil, now + 60_000)).toBe(false);
    expect(shouldOfferCalmMode(high, "focus", snoozedUntil, snoozedUntil - 1)).toBe(false);
    expect(shouldOfferCalmMode(high, "focus", snoozedUntil, snoozedUntil)).toBe(true);
    expect(shouldOfferCalmMode(high, "calm", null, now)).toBe(false);
  });

  it("picks one unfinished low-effort task for Calm Mode", () => {
    const tasks: NeuroTask[] = [
      { id: "done-low", title: "Done low", effort: "low", completed: true, priority: 9 },
      { id: "high", title: "Big task", effort: "high", completed: false, priority: 5 },
      { id: "low-1", title: "Low p1", effort: "low", completed: false, priority: 1 },
      { id: "low-4", title: "Low p4", effort: "low", completed: false, priority: 4 },
    ];
    expect(pickCalmTask(tasks)?.id).toBe("low-4");
    expect(pickCalmTask([tasks[0]!])).toBeNull();
  });

  it("computes minutes since break only for same local calendar day", () => {
    const now = new Date(2026, 11, 31, 12, 0, 0);
    const ninetyMinAgo = new Date(2026, 11, 31, 10, 30, 0).toISOString();
    const yesterday = new Date(2026, 11, 30, 23, 0, 0).toISOString();

    expect(getMinutesSinceBreakToday(null, now.getTime())).toBeNull();
    expect(getMinutesSinceBreakToday(yesterday, now.getTime())).toBeNull();
    expect(getMinutesSinceBreakToday(ninetyMinAgo, now.getTime())).toBe(90);
  });
});
