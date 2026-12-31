import type { Effort, NeuroMode, NeuroTask, StressLevel } from "@/lib/engines/storage";

/**
 * Heuristic weights for the Phase 2 overload estimate.
 * These are plain, inspectable rules—NOT a medical measurement or clinical score.
 */
export const OVERLOAD_WEIGHTS = {
  mood: {
    1: 55,
    2: 42,
    3: 22,
    4: 8,
    5: 0,
  } as Record<number, number>,
  openTasks: {
    freeTasks: 2,
    perExtraTask: 4,
    maxPoints: 25,
  },
  abandonedTimers: {
    perAbandoned: 10,
    maxPoints: 20,
  },
  timeSinceBreak: {
    thresholdMinutes: 60,
    perExtra15Min: 5,
    maxPoints: 20,
  },
} as const;

/**
 * Sensitivity controls how early NeuroEase offers Calm Mode:
 * - "high" sensitivity offers earlier (score >= 45)
 * - "medium" sensitivity offers at balanced threshold (score >= 60)
 * - "low" sensitivity offers only when very high (score >= 75)
 */
export const OVERLOAD_THRESHOLDS: Record<StressLevel, number> = {
  high: 45,
  medium: 60,
  low: 75,
};

export const CALM_SNOOZE_MS = 10 * 60 * 1000;

export interface OverloadInput {
  latestMood: number | null;
  openTaskCount: number;
  abandonedTimersToday: number;
  minutesSinceLastBreak: number | null;
  sensitivity: StressLevel;
}

export interface OverloadResult {
  score: number | null;
  hasSignals: boolean;
  level: StressLevel;
  threshold: number;
  reasons: string[];
  summary: string;
}

function joinNaturalReasons(reasons: string[]): string {
  if (reasons.length === 0) return "";
  if (reasons.length === 1) return reasons[0] ?? "";
  if (reasons.length === 2) return `${reasons[0]} and ${reasons[1]}`;
  return `${reasons.slice(0, -1).join(", ")}, and ${reasons[reasons.length - 1]}`;
}

function formatSummary(reasons: string[]): string {
  if (reasons.length === 0) return "Check in to get started";
  const joined = joinNaturalReasons(reasons);
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

/**
 * Pure overload estimate from simple user signals.
 * Returns `{ score: null, hasSignals: false, summary: "Check in to get started" }` when no signals exist.
 */
export function calculateOverload(input: OverloadInput): OverloadResult {
  const threshold = OVERLOAD_THRESHOLDS[input.sensitivity];
  const openTasks = Math.max(0, Math.floor(input.openTaskCount));
  const abandoned = Math.max(0, Math.floor(input.abandonedTimersToday));
  const minutesSinceBreak =
    input.minutesSinceLastBreak !== null && Number.isFinite(input.minutesSinceLastBreak)
      ? Math.max(0, Math.floor(input.minutesSinceLastBreak))
      : null;
  const mood =
    input.latestMood !== null && Number.isFinite(input.latestMood)
      ? Math.max(1, Math.min(5, Math.round(input.latestMood)))
      : null;

  const hasSignals = mood !== null || openTasks > 0 || abandoned > 0 || minutesSinceBreak !== null;

  if (!hasSignals) {
    return {
      score: null,
      hasSignals: false,
      level: "low",
      threshold,
      reasons: [],
      summary: "Check in to get started",
    };
  }

  let total = 0;
  const reasons: string[] = [];

  if (mood !== null) {
    const moodPoints = OVERLOAD_WEIGHTS.mood[mood] ?? 0;
    total += moodPoints;
    if (mood <= 3) {
      reasons.push(`you rated ${mood}/5`);
    }
  }

  if (openTasks > OVERLOAD_WEIGHTS.openTasks.freeTasks) {
    const extra = openTasks - OVERLOAD_WEIGHTS.openTasks.freeTasks;
    const taskPoints = Math.min(
      OVERLOAD_WEIGHTS.openTasks.maxPoints,
      extra * OVERLOAD_WEIGHTS.openTasks.perExtraTask,
    );
    total += taskPoints;
    reasons.push(`have ${openTasks} open ${openTasks === 1 ? "task" : "tasks"}`);
  }

  if (abandoned > 0) {
    const abandonedPoints = Math.min(
      OVERLOAD_WEIGHTS.abandonedTimers.maxPoints,
      abandoned * OVERLOAD_WEIGHTS.abandonedTimers.perAbandoned,
    );
    total += abandonedPoints;
    reasons.push(`stopped ${abandoned} ${abandoned === 1 ? "timer" : "timers"} early today`);
  }

  if (
    minutesSinceBreak !== null &&
    minutesSinceBreak >= OVERLOAD_WEIGHTS.timeSinceBreak.thresholdMinutes
  ) {
    const over = minutesSinceBreak - OVERLOAD_WEIGHTS.timeSinceBreak.thresholdMinutes;
    const steps = Math.floor(over / 15) + 1;
    const breakPoints = Math.min(
      OVERLOAD_WEIGHTS.timeSinceBreak.maxPoints,
      steps * OVERLOAD_WEIGHTS.timeSinceBreak.perExtra15Min,
    );
    total += breakPoints;
    reasons.push(`${minutesSinceBreak} min since your last break`);
  }

  const score = Math.max(0, Math.min(100, Math.round(total)));
  const mediumFloor = Math.max(25, threshold - 20);
  const level: StressLevel = score >= threshold ? "high" : score >= mediumFloor ? "medium" : "low";

  const summary =
    reasons.length > 0 ? formatSummary(reasons) : "Signals look steady so far (estimate only)";

  return {
    score,
    hasSignals: true,
    level,
    threshold,
    reasons,
    summary,
  };
}

/**
 * Offer Calm Mode (never force it) when the overload estimate meets/exceeds the threshold
 * and the user has not snoozed the offer.
 */
export function shouldOfferCalmMode(
  overload: Pick<OverloadResult, "score" | "hasSignals" | "threshold">,
  mode: NeuroMode,
  snoozedUntilMs: number | null,
  nowMs = Date.now(),
): boolean {
  if (mode === "calm") return false;
  if (!overload.hasSignals || overload.score === null) return false;
  if (snoozedUntilMs !== null && nowMs < snoozedUntilMs) return false;
  return overload.score >= overload.threshold;
}

/**
 * Returns one unfinished task for Calm Mode, prioritizing low effort first,
 * then higher priority.
 */
export function pickCalmTask(tasks: NeuroTask[]): NeuroTask | null {
  const open = tasks.filter((task) => !task.completed);
  if (open.length === 0) return null;
  const effortRank: Record<Effort, number> = { low: 0, medium: 1, high: 2 };
  const sorted = [...open].sort(
    (a, b) => effortRank[a.effort] - effortRank[b.effort] || b.priority - a.priority,
  );
  return sorted[0] ?? null;
}

/**
 * Computes minutes since the user's last break on the same local calendar day.
 * Returns null if there is no break timestamp today (so brand-new users are never penalized).
 */
export function getMinutesSinceBreakToday(
  lastBreakAtIso: string | null,
  nowMs = Date.now(),
): number | null {
  if (!lastBreakAtIso) return null;
  const breakMs = Date.parse(lastBreakAtIso);
  if (Number.isNaN(breakMs)) return null;

  const breakDate = new Date(breakMs);
  const nowDate = new Date(nowMs);
  const sameDay =
    breakDate.getFullYear() === nowDate.getFullYear() &&
    breakDate.getMonth() === nowDate.getMonth() &&
    breakDate.getDate() === nowDate.getDate();

  if (!sameDay) return null;
  return Math.max(0, Math.floor((nowMs - breakMs) / 60_000));
}
