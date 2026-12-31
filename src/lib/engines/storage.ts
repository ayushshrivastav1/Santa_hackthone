import { z } from "zod";

export const STORAGE_KEY = "neuroease-state-v1";
export const STORAGE_VERSION = 1;

export const LEGACY_SETTINGS_KEY = "neuroease-accessibility-settings";
export const LEGACY_ONBOARDING_KEY = "neuroease-onboarding-complete";
export const LEGACY_CUSTOM_COMMANDS_KEY = "neuroease-custom-commands";
export const LEGACY_KEYS = [
  LEGACY_SETTINGS_KEY,
  LEGACY_ONBOARDING_KEY,
  LEGACY_CUSTOM_COMMANDS_KEY,
] as const;

export const StressLevelSchema = z.enum(["low", "medium", "high"]);
export const NeuroModeSchema = z.enum(["focus", "calm"]);
export const EffortSchema = z.enum(["low", "medium", "high"]);
export const ActivityKindSchema = z.enum(["voice", "gesture", "mode", "reminder", "task"]);
export const FocusPhaseSchema = z.enum(["focus", "break"]);
export const FontSizeSchema = z.enum(["standard", "large", "x-large"]);

export const TaskSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  effort: EffortSchema,
  completed: z.boolean(),
  priority: z.number(),
  createdAt: z.string().optional(),
});

export const ActivityItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  detail: z.string(),
  time: z.string(),
  kind: ActivityKindSchema,
  createdAt: z.string().optional(),
});

export const NeuroCommandSchema = z.object({
  text: z.string(),
  intent: z.string(),
  feedback: z.string(),
  ts: z.string(),
});

export const MoodCheckInSchema = z.object({
  mood: z.number().int().min(1).max(5),
  note: z.string(),
  createdAt: z.string(),
});

export const CustomCommandSchema = z.object({
  phrase: z.string().min(1),
  action: z.string().min(1),
});

export const FocusSessionSchema = z.object({
  id: z.string(),
  label: z.string(),
  time: z.string(),
  duration: z.number().nonnegative(),
  completedAt: z.string(),
});

export const DailyStatsEntrySchema = z.object({
  focusMinutes: z.number().nonnegative(),
  breaks: z.number().int().nonnegative(),
  commandsUsed: z.number().int().nonnegative(),
  moodSum: z.number().nonnegative(),
  moodCount: z.number().int().nonnegative(),
  timersAbandoned: z.number().int().nonnegative().default(0),
});

export const AccessibilitySettingsSchema = z.object({
  sensitivity: StressLevelSchema,
  fontSize: FontSizeSchema,
  dyslexiaFont: z.boolean(),
  highContrast: z.boolean(),
  reducedMotion: z.boolean(),
  colorBlindSafe: z.boolean(),
  voiceFeedback: z.boolean(),
  adaptiveTiming: z.boolean(),
  breakReminders: z.boolean(),
  focusNotifications: z.boolean(),
  gestureSensitivity: z.number().min(0).max(100),
});

export const LightStateSchema = z.object({
  on: z.boolean(),
  brightness: z.number().min(0).max(100),
});

export const FocusTimerStateSchema = z.object({
  focusLength: z.number().int().min(10).max(60),
  breakLength: z.number().int().min(1).max(20),
  phase: FocusPhaseSchema,
  secondsRemaining: z.number().int().nonnegative(),
  running: z.boolean(),
  endAtMs: z.number().nullable(),
  breakCounted: z.boolean(),
});

export const PersistedStateSchema = z.object({
  version: z.literal(STORAGE_VERSION),
  tasks: z.array(TaskSchema),
  focusSessions: z.array(FocusSessionSchema),
  dailyStats: z.record(z.string(), DailyStatsEntrySchema),
  moodCheckIns: z.array(MoodCheckInSchema),
  activities: z.array(ActivityItemSchema),
  customCommands: z.array(CustomCommandSchema),
  settings: AccessibilitySettingsSchema,
  onboardingComplete: z.boolean(),
  lights: LightStateSchema,
  mode: NeuroModeSchema,
  calmDismissed: z.boolean(),
  calmSnoozedUntilMs: z.number().nullable().default(null),
  lastBreakAt: z.string().nullable().default(null),
  lastCommand: NeuroCommandSchema,
  focusTimer: FocusTimerStateSchema,
});

export type StressLevel = z.infer<typeof StressLevelSchema>;
export type NeuroMode = z.infer<typeof NeuroModeSchema>;
export type Effort = z.infer<typeof EffortSchema>;
export type NeuroTask = z.infer<typeof TaskSchema>;
export type ActivityItem = z.infer<typeof ActivityItemSchema>;
export type NeuroCommand = z.infer<typeof NeuroCommandSchema>;
export type MoodCheckIn = z.infer<typeof MoodCheckInSchema>;
export type CustomCommand = z.infer<typeof CustomCommandSchema>;
export type FocusSessionRecord = z.infer<typeof FocusSessionSchema>;
export type DailyStatsEntry = z.infer<typeof DailyStatsEntrySchema>;
export type AccessibilitySettings = z.infer<typeof AccessibilitySettingsSchema>;
export type LightState = z.infer<typeof LightStateSchema>;
export type FocusTimerState = z.infer<typeof FocusTimerStateSchema>;
export type PersistedState = z.infer<typeof PersistedStateSchema>;

export interface RhythmDayPoint {
  dateKey: string;
  day: string;
  focusMinutes: number;
  calmScore: number | null;
  breaks: number;
  commandsUsed: number;
}

export const defaultSettings: AccessibilitySettings = {
  sensitivity: "medium",
  fontSize: "standard",
  dyslexiaFont: false,
  highContrast: false,
  reducedMotion: false,
  colorBlindSafe: false,
  voiceFeedback: true,
  adaptiveTiming: true,
  breakReminders: true,
  focusNotifications: true,
  gestureSensitivity: 64,
};

export const emptyCommand: NeuroCommand = {
  text: "",
  intent: "",
  feedback: "",
  ts: "",
};

export const defaultFocusTimer: FocusTimerState = {
  focusLength: 25,
  breakLength: 5,
  phase: "focus",
  secondsRemaining: 25 * 60,
  running: false,
  endAtMs: null,
  breakCounted: false,
};

export function createEmptyDailyStatsEntry(): DailyStatsEntry {
  return {
    focusMinutes: 0,
    breaks: 0,
    commandsUsed: 0,
    moodSum: 0,
    moodCount: 0,
    timersAbandoned: 0,
  };
}

export function createEmptyPersistedState(): PersistedState {
  return {
    version: STORAGE_VERSION,
    tasks: [],
    focusSessions: [],
    dailyStats: {},
    moodCheckIns: [],
    activities: [],
    customCommands: [],
    settings: { ...defaultSettings },
    onboardingComplete: false,
    lights: { on: true, brightness: 72 },
    mode: "focus",
    calmDismissed: false,
    calmSnoozedUntilMs: null,
    lastBreakAt: null,
    lastCommand: { ...emptyCommand },
    focusTimer: { ...defaultFocusTimer },
  };
}

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getDailyStatsForDate(
  dailyStats: Record<string, DailyStatsEntry>,
  dateKey: string,
): DailyStatsEntry {
  return dailyStats[dateKey] ?? createEmptyDailyStatsEntry();
}

export function updateDailyStats(
  dailyStats: Record<string, DailyStatsEntry>,
  dateKey: string,
  updater: (entry: DailyStatsEntry) => DailyStatsEntry,
): Record<string, DailyStatsEntry> {
  const current = getDailyStatsForDate(dailyStats, dateKey);
  return {
    ...dailyStats,
    [dateKey]: updater(current),
  };
}

export function getLast7DaysRhythm(
  dailyStats: Record<string, DailyStatsEntry>,
  now = new Date(),
): RhythmDayPoint[] {
  const todayKey = getLocalDateKey(now);
  const points: RhythmDayPoint[] = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const dateKey = getLocalDateKey(date);
    const entry = dailyStats[dateKey];
    const label =
      dateKey === todayKey
        ? "Today"
        : new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date);
    const calmScore =
      entry && entry.moodCount > 0 ? Math.round((entry.moodSum / entry.moodCount) * 20) : null;

    points.push({
      dateKey,
      day: label,
      focusMinutes: entry?.focusMinutes ?? 0,
      calmScore,
      breaks: entry?.breaks ?? 0,
      commandsUsed: entry?.commandsUsed ?? 0,
    });
  }

  return points;
}

export function hasAnyRhythmData(points: RhythmDayPoint[]): boolean {
  return points.some(
    (point) =>
      point.focusMinutes > 0 ||
      point.breaks > 0 ||
      point.commandsUsed > 0 ||
      point.calmScore !== null,
  );
}

export function deriveMoodEstimate(moodCheckIns: MoodCheckIn[]): {
  stress: number | null;
  level: StressLevel;
  wellnessScore: number | null;
} {
  const latest = moodCheckIns[0];
  if (!latest) {
    return { stress: null, level: "low", wellnessScore: null };
  }

  const moodToStress: Record<number, number> = {
    1: 85,
    2: 70,
    3: 45,
    4: 25,
    5: 15,
  };
  const stress = moodToStress[latest.mood] ?? 45;
  const level: StressLevel = stress >= 70 ? "high" : stress >= 45 ? "medium" : "low";
  const wellnessScore = Math.max(0, Math.min(100, Math.round(latest.mood * 20)));

  return { stress, level, wellnessScore };
}

export function computeRemainingSeconds(endAtMs: number, nowMs = Date.now()): number {
  return Math.max(0, Math.ceil((endAtMs - nowMs) / 1000));
}

function getBrowserStorage(override?: Storage): Storage | null {
  if (override) return override;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function migrateLegacyState(storage: Storage): PersistedState | null {
  try {
    const rawSettings = storage.getItem(LEGACY_SETTINGS_KEY);
    const rawCommands = storage.getItem(LEGACY_CUSTOM_COMMANDS_KEY);
    const rawOnboarding = storage.getItem(LEGACY_ONBOARDING_KEY);

    if (rawSettings === null && rawCommands === null && rawOnboarding === null) {
      return null;
    }

    const base = createEmptyPersistedState();

    if (rawSettings) {
      const rawObj: unknown = JSON.parse(rawSettings);
      if (rawObj && typeof rawObj === "object" && !Array.isArray(rawObj)) {
        const parsedSettings = AccessibilitySettingsSchema.safeParse({
          ...defaultSettings,
          ...rawObj,
        });
        if (parsedSettings.success) {
          base.settings = parsedSettings.data;
        }
      }
    }

    if (rawCommands) {
      const parsedCommands = z.array(CustomCommandSchema).safeParse(JSON.parse(rawCommands));
      if (parsedCommands.success) {
        base.customCommands = parsedCommands.data;
      }
    }

    if (rawOnboarding === "true") {
      base.onboardingComplete = true;
    }

    return base;
  } catch {
    return null;
  }
}

export function loadPersistedState(override?: Storage): PersistedState {
  const storage = getBrowserStorage(override);
  if (!storage) return createEmptyPersistedState();

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) {
      const parsedJson: unknown = JSON.parse(raw);
      const parsed = PersistedStateSchema.safeParse(parsedJson);
      if (parsed.success) {
        return parsed.data;
      }
    }
  } catch {
    // Fall back to legacy migration or clean empty state.
  }

  return migrateLegacyState(storage) ?? createEmptyPersistedState();
}

export function savePersistedState(state: PersistedState, override?: Storage): void {
  const storage = getBrowserStorage(override);
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota/privacy-mode errors and continue in memory.
  }
}

export function clearPersistedState(override?: Storage): void {
  const storage = getBrowserStorage(override);
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
    for (const key of LEGACY_KEYS) {
      storage.removeItem(key);
    }
  } catch {
    // Ignore storage removal errors.
  }
}
