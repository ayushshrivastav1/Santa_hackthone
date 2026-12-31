import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  CALM_SNOOZE_MS,
  calculateOverload,
  getMinutesSinceBreakToday,
  shouldOfferCalmMode,
  type OverloadResult,
} from "@/lib/engines/overload";
import {
  clearPersistedState,
  computeRemainingSeconds,
  createEmptyPersistedState,
  deriveMoodEstimate,
  getDailyStatsForDate,
  getLast7DaysRhythm,
  getLocalDateKey,
  hasAnyRhythmData,
  loadPersistedState,
  savePersistedState,
  STORAGE_VERSION,
  updateDailyStats,
  type AccessibilitySettings,
  type ActivityItem,
  type CustomCommand,
  type Effort,
  type FocusSessionRecord,
  type FocusTimerState,
  type LightState,
  type MoodCheckIn,
  type NeuroCommand,
  type NeuroMode,
  type NeuroTask,
  type PersistedState,
  type RhythmDayPoint,
  type StressLevel,
} from "@/lib/engines/storage";

export type {
  AccessibilitySettings,
  ActivityItem,
  CustomCommand,
  Effort,
  FocusSessionRecord,
  MoodCheckIn,
  NeuroCommand,
  NeuroMode,
  NeuroTask,
  OverloadResult,
  RhythmDayPoint,
  StressLevel,
};

export type Gesture = "none" | "move" | "click" | "scroll";

interface NeuroEaseContextValue {
  stress: number | null;
  wellnessScore: number | null;
  overload: OverloadResult;
  calmOfferVisible: boolean;
  calmSnoozedUntilMs: number | null;
  timersAbandonedToday: number;
  level: StressLevel;
  gesture: Gesture;
  listening: boolean;
  mode: NeuroMode;
  isCalmMode: boolean;
  tasks: NeuroTask[];
  lights: LightState;
  activities: ActivityItem[];
  lastCommand: NeuroCommand;
  focusMinutes: number;
  breaksTaken: number;
  commandsUsed: number;
  emergencyStop: boolean;
  settings: AccessibilitySettings;
  customCommands: CustomCommand[];
  moodCheckIns: MoodCheckIn[];
  showOnboarding: boolean;
  focusLength: number;
  breakLength: number;
  effectiveFocusLength: number;
  focusPhase: "focus" | "break";
  focusSecondsRemaining: number;
  focusRunning: boolean;
  focusSessions: FocusSessionRecord[];
  weeklyRhythm: RhythmDayPoint[];
  hasRhythmData: boolean;
  setMode: (mode: NeuroMode) => void;
  snoozeCalmOffer: () => void;
  startShortFocus: (minutes?: number) => void;
  addTask: (title: string, effort: Effort) => void;
  toggleTask: (id: string) => void;
  completeTaskByQuery: (query: string) => NeuroTask | null;
  deleteTask: (id: string) => void;
  setBrightness: (brightness: number) => void;
  updateSettings: (next: Partial<AccessibilitySettings>) => void;
  toggleEmergencyStop: () => void;
  simulateCommand: (text: string) => void;
  logCommand: (text: string, intent: string, feedback: string) => void;
  addCustomCommand: (command: CustomCommand) => void;
  addMoodCheckIn: (mood: number, note: string) => void;
  recordBreak: () => void;
  recordFocusMinutes: (minutes: number) => void;
  setFocusLength: (minutes: number) => void;
  setBreakLength: (minutes: number) => void;
  toggleFocusRunning: () => void;
  pauseFocusTimer: () => void;
  resetFocusTimer: () => void;
  startBreakNow: () => void;
  completeOnboarding: (sensitivity: StressLevel) => void;
  deletePersonalData: () => void;
}

export function getEffectiveFocusLength(
  focusLength: number,
  adaptiveTiming: boolean,
  level: StressLevel,
): number {
  return adaptiveTiming && level !== "low"
    ? Math.max(10, Math.round(focusLength * 0.75))
    : focusLength;
}

export function getStressLevel(stress: number): StressLevel {
  if (stress >= 70) return "high";
  if (stress >= 45) return "medium";
  return "low";
}

export function shouldEnterCalmMode(
  level: StressLevel,
  mode: NeuroMode,
  dismissed = false,
): boolean {
  if (mode === "calm") return true;
  if (dismissed) return false;
  return level === "high";
}

export function sortTasksForEnergy(tasks: NeuroTask[], level: StressLevel): NeuroTask[] {
  return [...tasks].sort((a, b) => {
    if (level === "high") {
      const effortRank: Record<Effort, number> = { low: 0, medium: 1, high: 2 };
      return effortRank[a.effort] - effortRank[b.effort] || b.priority - a.priority;
    }
    return b.priority - a.priority;
  });
}

function formatTime(date = new Date()): string {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}`;
}

function makeActivity(title: string, detail: string, kind: ActivityItem["kind"]): ActivityItem {
  const now = new Date();
  return {
    id: createId("act"),
    title,
    detail,
    time: formatTime(now),
    kind,
    createdAt: now.toISOString(),
  };
}

const NeuroEaseContext = createContext<NeuroEaseContextValue | null>(null);

export function NeuroEaseProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => createEmptyPersistedState());
  const [hydrated, setHydrated] = useState(false);
  const [emergencyStop, setEmergencyStop] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [todayKey, setTodayKey] = useState(() => getLocalDateKey());
  const completingRef = useRef(false);

  // Hydrate persisted client-side state after mount (never read localStorage during SSR).
  useEffect(() => {
    const loaded = loadPersistedState();
    const currentNowMs = Date.now();
    let timer = loaded.focusTimer;

    if (timer.running && timer.endAtMs !== null) {
      const remaining = computeRemainingSeconds(timer.endAtMs, currentNowMs);
      timer = { ...timer, secondsRemaining: remaining };
    }

    setState({ ...loaded, focusTimer: timer });
    setNowMs(currentNowMs);
    setTodayKey(getLocalDateKey(new Date(currentNowMs)));
    setHydrated(true);
  }, []);

  // Periodic minute tick so break-elapsed time and Calm Mode snooze expiry stay accurate.
  useEffect(() => {
    const tick = () => {
      const currentNowMs = Date.now();
      setNowMs(currentNowMs);
      const nextKey = getLocalDateKey(new Date(currentNowMs));
      setTodayKey((prev) => (prev === nextKey ? prev : nextKey));
    };
    const intervalId = window.setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  // Persist every change once hydrated.
  useEffect(() => {
    if (!hydrated) return;
    savePersistedState({ ...state, version: STORAGE_VERSION });
  }, [hydrated, state]);

  const todayStats = useMemo(
    () => getDailyStatsForDate(state.dailyStats, todayKey),
    [state.dailyStats, todayKey],
  );

  const openTaskCount = useMemo(
    () => state.tasks.filter((task) => !task.completed).length,
    [state.tasks],
  );

  const minutesSinceLastBreak = useMemo(
    () => getMinutesSinceBreakToday(state.lastBreakAt, nowMs),
    [nowMs, state.lastBreakAt],
  );

  const overload = useMemo<OverloadResult>(
    () =>
      calculateOverload({
        latestMood: state.moodCheckIns[0]?.mood ?? null,
        openTaskCount,
        abandonedTimersToday: todayStats.timersAbandoned,
        minutesSinceLastBreak,
        sensitivity: state.settings.sensitivity,
      }),
    [
      minutesSinceLastBreak,
      openTaskCount,
      state.moodCheckIns,
      state.settings.sensitivity,
      todayStats.timersAbandoned,
    ],
  );

  const { wellnessScore } = useMemo(
    () => deriveMoodEstimate(state.moodCheckIns),
    [state.moodCheckIns],
  );

  const stress = overload.score;
  const level = overload.level;

  const effectiveFocusLength = useMemo(
    () =>
      getEffectiveFocusLength(state.focusTimer.focusLength, state.settings.adaptiveTiming, level),
    [level, state.focusTimer.focusLength, state.settings.adaptiveTiming],
  );
  const prevEffectiveLengthRef = useRef(effectiveFocusLength);

  useEffect(() => {
    if (!hydrated) return;
    if (prevEffectiveLengthRef.current === effectiveFocusLength) return;
    prevEffectiveLengthRef.current = effectiveFocusLength;
    setState((current) => {
      if (current.focusTimer.running || current.focusTimer.phase !== "focus") return current;
      return {
        ...current,
        focusTimer: {
          ...current.focusTimer,
          secondsRemaining: effectiveFocusLength * 60,
          endAtMs: null,
        },
      };
    });
  }, [effectiveFocusLength, hydrated]);

  // Complete the active focus or break phase cleanly (idempotent per phase transition).
  const completeCurrentPhase = useCallback((current: PersistedState): PersistedState => {
    const now = new Date();
    const dateKey = getLocalDateKey(now);
    const timer = current.focusTimer;
    const stats = getDailyStatsForDate(current.dailyStats, dateKey);
    const currentOverload = calculateOverload({
      latestMood: current.moodCheckIns[0]?.mood ?? null,
      openTaskCount: current.tasks.filter((task) => !task.completed).length,
      abandonedTimersToday: stats.timersAbandoned,
      minutesSinceLastBreak: getMinutesSinceBreakToday(current.lastBreakAt, now.getTime()),
      sensitivity: current.settings.sensitivity,
    });
    const effectiveDuration = getEffectiveFocusLength(
      timer.focusLength,
      current.settings.adaptiveTiming,
      currentOverload.level,
    );

    if (timer.phase === "focus") {
      const session: FocusSessionRecord = {
        id: createId("session"),
        label: "Focus session",
        time: formatTime(now),
        duration: effectiveDuration,
        completedAt: now.toISOString(),
      };
      return {
        ...current,
        focusSessions: [session, ...current.focusSessions].slice(0, 25),
        dailyStats: updateDailyStats(current.dailyStats, dateKey, (entry) => ({
          ...entry,
          focusMinutes: entry.focusMinutes + effectiveDuration,
        })),
        activities: [
          makeActivity("Focus completed", `${effectiveDuration} min session finished`, "mode"),
          ...current.activities,
        ].slice(0, 20),
        focusTimer: {
          ...timer,
          phase: "break",
          running: false,
          endAtMs: null,
          secondsRemaining: timer.breakLength * 60,
          breakCounted: false,
        },
      };
    }

    // Count the break here only if it was not already counted when the user clicked "Take a break".
    const nextDailyStats = timer.breakCounted
      ? current.dailyStats
      : updateDailyStats(current.dailyStats, dateKey, (entry) => ({
          ...entry,
          breaks: entry.breaks + 1,
        }));

    return {
      ...current,
      dailyStats: nextDailyStats,
      lastBreakAt: now.toISOString(),
      activities: [
        makeActivity("Break completed", "Ready for your next focus block", "reminder"),
        ...current.activities,
      ].slice(0, 20),
      focusTimer: {
        ...timer,
        phase: "focus",
        running: false,
        endAtMs: null,
        secondsRemaining: effectiveDuration * 60,
        breakCounted: false,
      },
    };
  }, []);

  // Drift-free timer loop synced against wall-clock endAtMs (including background tab wakeups).
  useEffect(() => {
    if (!state.focusTimer.running || state.focusTimer.endAtMs === null) return;
    completingRef.current = false;

    const syncRemaining = () => {
      const dateNow = new Date();
      const currentNowMs = dateNow.getTime();
      setNowMs(currentNowMs);
      const nextKey = getLocalDateKey(dateNow);
      setTodayKey((prev) => (prev === nextKey ? prev : nextKey));

      setState((current) => {
        const timer = current.focusTimer;
        if (!timer.running || timer.endAtMs === null) return current;
        const remaining = computeRemainingSeconds(timer.endAtMs, currentNowMs);
        if (remaining <= 0) {
          if (completingRef.current) return current;
          completingRef.current = true;
          return completeCurrentPhase(current);
        }
        if (remaining === timer.secondsRemaining) return current;
        return {
          ...current,
          focusTimer: {
            ...timer,
            secondsRemaining: remaining,
          },
        };
      });
    };

    syncRemaining();
    const intervalId = window.setInterval(syncRemaining, 500);
    const onVisibilityOrFocus = () => syncRemaining();
    document.addEventListener("visibilitychange", onVisibilityOrFocus);
    window.addEventListener("focus", onVisibilityOrFocus);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      window.removeEventListener("focus", onVisibilityOrFocus);
    };
  }, [completeCurrentPhase, state.focusTimer.endAtMs, state.focusTimer.running]);

  const setMode = useCallback((nextMode: NeuroMode) => {
    setState((current) => ({
      ...current,
      mode: nextMode,
      calmDismissed: nextMode === "focus",
      calmSnoozedUntilMs:
        nextMode === "focus" ? Date.now() + CALM_SNOOZE_MS : current.calmSnoozedUntilMs,
      activities: [
        makeActivity(
          nextMode === "calm" ? "Calm mode started" : "Focus mode resumed",
          nextMode === "calm" ? "A quieter workspace is ready" : "Your full workspace is back",
          "mode",
        ),
        ...current.activities,
      ].slice(0, 20),
    }));
    if (nextMode === "focus") {
      setNowMs(Date.now());
    }
  }, []);

  const snoozeCalmOffer = useCallback(() => {
    const currentNowMs = Date.now();
    const snoozedUntil = currentNowMs + CALM_SNOOZE_MS;
    setNowMs(currentNowMs);
    setState((current) => ({
      ...current,
      calmSnoozedUntilMs: snoozedUntil,
      activities: [
        makeActivity("Calm Mode snoozed", "We’ll hold off offering for 10 minutes", "mode"),
        ...current.activities,
      ].slice(0, 20),
    }));
  }, []);

  const startShortFocus = useCallback((minutes = 10) => {
    const clamped = Math.min(60, Math.max(10, Math.round(minutes)));
    const currentNowMs = Date.now();
    setNowMs(currentNowMs);
    setState((current) => ({
      ...current,
      mode: "focus",
      calmDismissed: true,
      calmSnoozedUntilMs: currentNowMs + CALM_SNOOZE_MS,
      activities: [
        makeActivity("Short focus started", `${clamped} min gentle start`, "mode"),
        ...current.activities,
      ].slice(0, 20),
      focusTimer: {
        ...current.focusTimer,
        focusLength: clamped,
        phase: "focus",
        secondsRemaining: clamped * 60,
        running: true,
        endAtMs: currentNowMs + clamped * 60 * 1000,
        breakCounted: false,
      },
    }));
  }, []);

  const addTask = useCallback((title: string, effort: Effort) => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    const task: NeuroTask = {
      id: createId("task"),
      title: trimmedTitle,
      effort,
      completed: false,
      priority: 1,
      createdAt: new Date().toISOString(),
    };
    setState((current) => ({
      ...current,
      tasks: [task, ...current.tasks],
      activities: [makeActivity("Task added", trimmedTitle, "task"), ...current.activities].slice(
        0,
        20,
      ),
    }));
  }, []);

  const toggleTask = useCallback((id: string) => {
    setState((current) => {
      const target = current.tasks.find((task) => task.id === id);
      if (!target) return current;
      const nextCompleted = !target.completed;
      return {
        ...current,
        tasks: current.tasks.map((task) =>
          task.id === id ? { ...task, completed: nextCompleted } : task,
        ),
        activities: [
          makeActivity(nextCompleted ? "Task completed" : "Task reopened", target.title, "task"),
          ...current.activities,
        ].slice(0, 20),
      };
    });
  }, []);

  const completeTaskByQuery = useCallback(
    (query: string): NeuroTask | null => {
      const normalized = query.trim().toLowerCase();
      if (!normalized) return null;
      const match =
        state.tasks.find((task) => !task.completed && task.title.toLowerCase() === normalized) ??
        state.tasks.find(
          (task) => !task.completed && task.title.toLowerCase().includes(normalized),
        ) ??
        null;
      if (!match) return null;
      setState((current) => ({
        ...current,
        tasks: current.tasks.map((task) =>
          task.id === match.id ? { ...task, completed: true } : task,
        ),
        activities: [
          makeActivity("Task completed", match.title, "task"),
          ...current.activities,
        ].slice(0, 20),
      }));
      return match;
    },
    [state.tasks],
  );

  const logCommand = useCallback((text: string, intent: string, feedback: string) => {
    const cleaned = text.trim();
    if (!cleaned) return;
    const now = new Date();
    const dateKey = getLocalDateKey(now);
    setNowMs(now.getTime());
    setState((current) => ({
      ...current,
      lastCommand: {
        text: cleaned,
        intent,
        feedback,
        ts: formatTime(now),
      },
      dailyStats: updateDailyStats(current.dailyStats, dateKey, (entry) => ({
        ...entry,
        commandsUsed: entry.commandsUsed + 1,
      })),
      activities: [
        makeActivity("Command", `“${cleaned}” · ${feedback}`, "voice"),
        ...current.activities,
      ].slice(0, 20),
    }));
  }, []);

  const pauseFocusTimer = useCallback(() => {
    const currentNowMs = Date.now();
    setNowMs(currentNowMs);
    setState((current) => {
      const timer = current.focusTimer;
      if (!timer.running) return current;
      const remaining =
        timer.endAtMs !== null
          ? computeRemainingSeconds(timer.endAtMs, currentNowMs)
          : timer.secondsRemaining;
      return {
        ...current,
        focusTimer: {
          ...timer,
          running: false,
          endAtMs: null,
          secondsRemaining: remaining,
        },
      };
    });
  }, []);

  const deleteTask = useCallback((id: string) => {
    setState((current) => {
      const target = current.tasks.find((task) => task.id === id);
      if (!target) return current;
      return {
        ...current,
        tasks: current.tasks.filter((task) => task.id !== id),
        activities: [
          makeActivity("Task removed", target.title, "task"),
          ...current.activities,
        ].slice(0, 20),
      };
    });
  }, []);

  const setBrightness = useCallback((brightness: number) => {
    const clamped = Math.max(0, Math.min(100, brightness));
    setState((current) => ({
      ...current,
      lights: { on: clamped > 0, brightness: clamped },
    }));
  }, []);

  const updateSettings = useCallback((next: Partial<AccessibilitySettings>) => {
    setState((current) => ({
      ...current,
      settings: { ...current.settings, ...next },
    }));
  }, []);

  const toggleEmergencyStop = useCallback(() => {
    setEmergencyStop((enabled) => {
      const next = !enabled;
      setState((current) => ({
        ...current,
        activities: [
          makeActivity(
            next ? "Emergency stop enabled" : "Controls restored",
            next ? "Hands-free controls are paused" : "Hands-free controls are available",
            "mode",
          ),
          ...current.activities,
        ].slice(0, 20),
      }));
      return next;
    });
  }, []);

  const recordBreak = useCallback(() => {
    const now = new Date();
    const dateKey = getLocalDateKey(now);
    setNowMs(now.getTime());
    setState((current) => ({
      ...current,
      lastBreakAt: now.toISOString(),
      dailyStats: updateDailyStats(current.dailyStats, dateKey, (entry) => ({
        ...entry,
        breaks: entry.breaks + 1,
      })),
    }));
  }, []);

  const recordFocusMinutes = useCallback((minutes: number) => {
    const amount = Math.max(0, Math.round(minutes));
    if (amount === 0) return;
    const dateKey = getLocalDateKey();
    setState((current) => ({
      ...current,
      dailyStats: updateDailyStats(current.dailyStats, dateKey, (entry) => ({
        ...entry,
        focusMinutes: entry.focusMinutes + amount,
      })),
    }));
  }, []);

  const startBreakNow = useCallback(() => {
    const now = new Date();
    const dateKey = getLocalDateKey(now);
    setNowMs(now.getTime());
    setState((current) => {
      const alreadyOnCountedBreak =
        current.focusTimer.phase === "break" && current.focusTimer.breakCounted;
      const nextDailyStats = alreadyOnCountedBreak
        ? current.dailyStats
        : updateDailyStats(current.dailyStats, dateKey, (entry) => ({
            ...entry,
            breaks: entry.breaks + 1,
          }));
      return {
        ...current,
        lastBreakAt: now.toISOString(),
        dailyStats: nextDailyStats,
        activities: alreadyOnCountedBreak
          ? current.activities
          : [
              makeActivity(
                "Break started",
                `${current.focusTimer.breakLength} min reset ready`,
                "reminder",
              ),
              ...current.activities,
            ].slice(0, 20),
        focusTimer: {
          ...current.focusTimer,
          phase: "break",
          running: false,
          endAtMs: null,
          secondsRemaining: current.focusTimer.breakLength * 60,
          breakCounted: true,
        },
      };
    });
  }, []);

  const simulateCommand = useCallback((text: string) => {
    const cleaned = text.trim();
    if (!cleaned) return;
    const lower = cleaned.toLowerCase();
    const now = new Date();
    const dateKey = getLocalDateKey(now);
    setNowMs(now.getTime());

    setState((current) => {
      let feedback = "Command logged locally. Full agent parsing arrives in Phase 3.";
      let intent = "custom";
      let nextMode = current.mode;
      let nextCalmDismissed = current.calmDismissed;
      let nextLastBreakAt = current.lastBreakAt;
      let nextDailyStats = updateDailyStats(current.dailyStats, dateKey, (entry) => ({
        ...entry,
        commandsUsed: entry.commandsUsed + 1,
      }));
      let nextTimer: FocusTimerState = current.focusTimer;

      if (lower.includes("stress") || lower.includes("calm")) {
        feedback = "Opening Calm Mode.";
        intent = "calm";
        nextMode = "calm";
        nextCalmDismissed = false;
      } else if (lower.includes("focus")) {
        feedback = "Switching to Focus Mode.";
        intent = "set_mode";
        nextMode = "focus";
        nextCalmDismissed = true;
      } else if (lower.includes("break")) {
        feedback = `A ${current.focusTimer.breakLength}-minute break is ready.`;
        intent = "break";
        nextLastBreakAt = now.toISOString();
        const alreadyCounted =
          current.focusTimer.phase === "break" && current.focusTimer.breakCounted;
        if (!alreadyCounted) {
          nextDailyStats = updateDailyStats(nextDailyStats, dateKey, (entry) => ({
            ...entry,
            breaks: entry.breaks + 1,
          }));
        }
        nextTimer = {
          ...current.focusTimer,
          phase: "break",
          running: false,
          endAtMs: null,
          secondsRemaining: current.focusTimer.breakLength * 60,
          breakCounted: true,
        };
      }

      const command: NeuroCommand = {
        text: cleaned,
        intent,
        feedback,
        ts: formatTime(now),
      };

      return {
        ...current,
        mode: nextMode,
        calmDismissed: nextCalmDismissed,
        lastBreakAt: nextLastBreakAt,
        dailyStats: nextDailyStats,
        focusTimer: nextTimer,
        lastCommand: command,
        activities: [
          makeActivity("Command", `“${cleaned}” · ${feedback}`, "voice"),
          ...current.activities,
        ].slice(0, 20),
      };
    });
  }, []);

  const addCustomCommand = useCallback((command: CustomCommand) => {
    setState((current) => ({
      ...current,
      customCommands: [command, ...current.customCommands],
    }));
  }, []);

  const addMoodCheckIn = useCallback((mood: number, note: string) => {
    const clampedMood = Math.max(1, Math.min(5, Math.round(mood)));
    const now = new Date();
    const dateKey = getLocalDateKey(now);
    const checkIn: MoodCheckIn = {
      mood: clampedMood,
      note: note.trim(),
      createdAt: now.toISOString(),
    };
    setNowMs(now.getTime());
    setState((current) => ({
      ...current,
      moodCheckIns: [checkIn, ...current.moodCheckIns].slice(0, 100),
      calmDismissed: clampedMood <= 2 ? false : current.calmDismissed,
      calmSnoozedUntilMs: clampedMood <= 2 ? null : current.calmSnoozedUntilMs,
      dailyStats: updateDailyStats(current.dailyStats, dateKey, (entry) => ({
        ...entry,
        moodSum: entry.moodSum + clampedMood,
        moodCount: entry.moodCount + 1,
      })),
      activities: [
        makeActivity("Mood check-in", `You logged a ${clampedMood}/5 check-in`, "reminder"),
        ...current.activities,
      ].slice(0, 20),
    }));
  }, []);

  const setFocusLength = useCallback((minutes: number) => {
    const clamped = Math.min(60, Math.max(10, Math.round(minutes || 10)));
    setState((current) => {
      const stats = getDailyStatsForDate(current.dailyStats, getLocalDateKey());
      const currentOverload = calculateOverload({
        latestMood: current.moodCheckIns[0]?.mood ?? null,
        openTaskCount: current.tasks.filter((task) => !task.completed).length,
        abandonedTimersToday: stats.timersAbandoned,
        minutesSinceLastBreak: getMinutesSinceBreakToday(current.lastBreakAt),
        sensitivity: current.settings.sensitivity,
      });
      const nextEffective = getEffectiveFocusLength(
        clamped,
        current.settings.adaptiveTiming,
        currentOverload.level,
      );
      const shouldUpdateRemaining =
        !current.focusTimer.running && current.focusTimer.phase === "focus";
      return {
        ...current,
        focusTimer: {
          ...current.focusTimer,
          focusLength: clamped,
          secondsRemaining: shouldUpdateRemaining
            ? nextEffective * 60
            : current.focusTimer.secondsRemaining,
        },
      };
    });
  }, []);

  const setBreakLength = useCallback((minutes: number) => {
    const clamped = Math.min(20, Math.max(1, Math.round(minutes || 1)));
    setState((current) => {
      const shouldUpdateRemaining =
        !current.focusTimer.running && current.focusTimer.phase === "break";
      return {
        ...current,
        focusTimer: {
          ...current.focusTimer,
          breakLength: clamped,
          secondsRemaining: shouldUpdateRemaining
            ? clamped * 60
            : current.focusTimer.secondsRemaining,
        },
      };
    });
  }, []);

  const toggleFocusRunning = useCallback(() => {
    const currentNowMs = Date.now();
    setNowMs(currentNowMs);
    setState((current) => {
      const timer = current.focusTimer;
      if (timer.running) {
        const remaining =
          timer.endAtMs !== null
            ? computeRemainingSeconds(timer.endAtMs, currentNowMs)
            : timer.secondsRemaining;
        return {
          ...current,
          focusTimer: {
            ...timer,
            running: false,
            endAtMs: null,
            secondsRemaining: remaining,
          },
        };
      }
      const stats = getDailyStatsForDate(current.dailyStats, getLocalDateKey());
      const currentOverload = calculateOverload({
        latestMood: current.moodCheckIns[0]?.mood ?? null,
        openTaskCount: current.tasks.filter((task) => !task.completed).length,
        abandonedTimersToday: stats.timersAbandoned,
        minutesSinceLastBreak: getMinutesSinceBreakToday(current.lastBreakAt, currentNowMs),
        sensitivity: current.settings.sensitivity,
      });
      const nextSeconds =
        timer.secondsRemaining > 0
          ? timer.secondsRemaining
          : timer.phase === "focus"
            ? getEffectiveFocusLength(
                timer.focusLength,
                current.settings.adaptiveTiming,
                currentOverload.level,
              ) * 60
            : timer.breakLength * 60;
      return {
        ...current,
        focusTimer: {
          ...timer,
          running: true,
          secondsRemaining: nextSeconds,
          endAtMs: currentNowMs + nextSeconds * 1000,
        },
      };
    });
  }, []);

  const resetFocusTimer = useCallback(() => {
    const now = new Date();
    const dateKey = getLocalDateKey(now);
    setNowMs(now.getTime());
    setState((current) => {
      const stats = getDailyStatsForDate(current.dailyStats, dateKey);
      const currentOverload = calculateOverload({
        latestMood: current.moodCheckIns[0]?.mood ?? null,
        openTaskCount: current.tasks.filter((task) => !task.completed).length,
        abandonedTimersToday: stats.timersAbandoned,
        minutesSinceLastBreak: getMinutesSinceBreakToday(current.lastBreakAt, now.getTime()),
        sensitivity: current.settings.sensitivity,
      });
      const nextEffective = getEffectiveFocusLength(
        current.focusTimer.focusLength,
        current.settings.adaptiveTiming,
        currentOverload.level,
      );
      const wasAbandoned =
        current.focusTimer.phase === "focus" &&
        (current.focusTimer.running || current.focusTimer.secondsRemaining < nextEffective * 60);

      const nextDailyStats = wasAbandoned
        ? updateDailyStats(current.dailyStats, dateKey, (entry) => ({
            ...entry,
            timersAbandoned: entry.timersAbandoned + 1,
          }))
        : current.dailyStats;

      return {
        ...current,
        dailyStats: nextDailyStats,
        activities: wasAbandoned
          ? [
              makeActivity("Focus stopped early", "Reset before finishing the session", "mode"),
              ...current.activities,
            ].slice(0, 20)
          : current.activities,
        focusTimer: {
          ...current.focusTimer,
          running: false,
          endAtMs: null,
          phase: "focus",
          secondsRemaining: nextEffective * 60,
          breakCounted: false,
        },
      };
    });
  }, []);

  const completeOnboarding = useCallback((sensitivity: StressLevel) => {
    setState((current) => ({
      ...current,
      settings: { ...current.settings, sensitivity },
      onboardingComplete: true,
    }));
  }, []);

  const deletePersonalData = useCallback(() => {
    clearPersistedState();
    setEmergencyStop(false);
    setNowMs(Date.now());
    setState(createEmptyPersistedState());
  }, []);

  const weeklyRhythm = useMemo<RhythmDayPoint[]>(
    () => getLast7DaysRhythm(state.dailyStats),
    [state.dailyStats],
  );

  const hasRhythmData = useMemo(() => hasAnyRhythmData(weeklyRhythm), [weeklyRhythm]);

  // Phase 2 rule: never force Calm Mode automatically—offer it above threshold instead.
  const isCalmMode = state.mode === "calm";
  const calmOfferVisible = shouldOfferCalmMode(
    overload,
    state.mode,
    state.calmSnoozedUntilMs,
    nowMs,
  );

  const value = useMemo<NeuroEaseContextValue>(
    () => ({
      stress,
      wellnessScore,
      overload,
      calmOfferVisible,
      calmSnoozedUntilMs: state.calmSnoozedUntilMs,
      timersAbandonedToday: todayStats.timersAbandoned,
      level,
      gesture: "none",
      listening: false,
      mode: state.mode,
      isCalmMode,
      tasks: state.tasks,
      lights: state.lights,
      activities: state.activities,
      lastCommand: state.lastCommand,
      focusMinutes: todayStats.focusMinutes,
      breaksTaken: todayStats.breaks,
      commandsUsed: todayStats.commandsUsed,
      emergencyStop,
      settings: state.settings,
      customCommands: state.customCommands,
      moodCheckIns: state.moodCheckIns,
      showOnboarding: hydrated && !state.onboardingComplete,
      focusLength: state.focusTimer.focusLength,
      breakLength: state.focusTimer.breakLength,
      effectiveFocusLength,
      focusPhase: state.focusTimer.phase,
      focusSecondsRemaining: state.focusTimer.secondsRemaining,
      focusRunning: state.focusTimer.running,
      focusSessions: state.focusSessions,
      weeklyRhythm,
      hasRhythmData,
      setMode,
      snoozeCalmOffer,
      startShortFocus,
      addTask,
      toggleTask,
      completeTaskByQuery,
      deleteTask,
      setBrightness,
      updateSettings,
      toggleEmergencyStop,
      simulateCommand,
      logCommand,
      addCustomCommand,
      addMoodCheckIn,
      recordBreak,
      recordFocusMinutes,
      setFocusLength,
      setBreakLength,
      toggleFocusRunning,
      pauseFocusTimer,
      resetFocusTimer,
      startBreakNow,
      completeOnboarding,
      deletePersonalData,
    }),
    [
      stress,
      wellnessScore,
      overload,
      calmOfferVisible,
      state,
      todayStats,
      level,
      isCalmMode,
      emergencyStop,
      hydrated,
      effectiveFocusLength,
      weeklyRhythm,
      hasRhythmData,
      setMode,
      snoozeCalmOffer,
      startShortFocus,
      addTask,
      toggleTask,
      completeTaskByQuery,
      deleteTask,
      setBrightness,
      updateSettings,
      toggleEmergencyStop,
      simulateCommand,
      logCommand,
      addCustomCommand,
      addMoodCheckIn,
      recordBreak,
      recordFocusMinutes,
      setFocusLength,
      setBreakLength,
      toggleFocusRunning,
      pauseFocusTimer,
      resetFocusTimer,
      startBreakNow,
      completeOnboarding,
      deletePersonalData,
    ],
  );

  return <NeuroEaseContext.Provider value={value}>{children}</NeuroEaseContext.Provider>;
}

export function useNeuroEase(): NeuroEaseContextValue {
  const context = useContext(NeuroEaseContext);
  if (!context) throw new Error("useNeuroEase must be used inside NeuroEaseProvider");
  return context;
}
