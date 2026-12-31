import type { Effort, NeuroMode, NeuroTask } from "@/lib/engines/storage";

export type AppPagePath =
  "/dashboard" | "/focus" | "/wellness" | "/insights" | "/controls" | "/settings";

export type ParsedIntent =
  | { type: "add_task"; title: string; effort: Effort; feedback: string }
  | { type: "complete_task"; query: string; feedback: string }
  | { type: "start_focus"; minutes: number; feedback: string }
  | { type: "pause_focus"; feedback: string }
  | { type: "start_break"; feedback: string }
  | { type: "set_mode"; mode: NeuroMode; feedback: string }
  | { type: "navigate"; path: AppPagePath; label: string; feedback: string };

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  ek: 1,
  two: 2,
  do: 2,
  three: 3,
  teen: 3,
  four: 4,
  char: 4,
  chaar: 4,
  five: 5,
  paanch: 5,
  panch: 5,
  ten: 10,
  das: 10,
  dus: 10,
  fifteen: 15,
  pandrah: 15,
  pandra: 15,
  twenty: 20,
  bees: 20,
  bis: 20,
  twentyfive: 25,
  pachis: 25,
  pachchees: 25,
  pachees: 25,
  thirty: 30,
  tees: 30,
  tis: 30,
  fortyfive: 45,
  paintalis: 45,
  sixty: 60,
  saath: 60,
};

function clampFocusMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 25;
  return Math.min(60, Math.max(10, Math.round(minutes)));
}

export function extractMinutes(input: string): number | null {
  const lower = input.toLowerCase();

  // Direct digits followed by minute/min/m
  const digitMatch = lower.match(/\b(\d{1,3})\s*(?:minutes?|mins?|min|m)\b/);
  if (digitMatch?.[1]) {
    return Number(digitMatch[1]);
  }

  // Compound English words ("twenty five", "forty five")
  if (/\btwenty[- ]?five\b/.test(lower)) return 25;
  if (/\bforty[- ]?five\b/.test(lower)) return 45;

  // Single English or Hinglish number words
  const tokens = lower.split(/[^a-z0-9]+/).filter(Boolean);
  for (const token of tokens) {
    const val = NUMBER_WORDS[token];
    if (typeof val === "number") return val;
  }

  return null;
}

function detectEffort(input: string): Effort {
  const lower = input.toLowerCase();
  if (/\b(high|hard|big|tough|heavy|mushkil|bada)\b/.test(lower)) return "high";
  if (/\b(low|small|easy|quick|chhota|aasan|halka)\b/.test(lower)) return "low";
  return "medium";
}

function cleanTaskTitle(raw: string): string {
  return raw
    .replace(/\b(low|medium|high)\s+effort\b/gi, "")
    .replace(/\b(please|pls|karo|kar\s+do|add\s+karo|jodo)\b/gi, "")
    .replace(/^[:\-–,\s]+|[:\-–,\s]+$/g, "")
    .trim();
}

/**
 * Deterministic parser run BEFORE any Gemini model call.
 * Supports English and Hinglish commands plus number words (e.g. "pandrah minute ka timer").
 * Returns null when the input should fall through to the Sunbeam AI agent.
 */
export function parseIntent(input: string): ParsedIntent | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();

  // 1. Add task (English + Hinglish)
  const addMatch =
    trimmed.match(/^(?:please\s+)?(?:add|create|new)\s+(?:a\s+)?task[:\s]+(.+)$/i) ??
    trimmed.match(/^(?:task|kaam)\s+(?:add|jod|jodo)\s*(?:karo|kar\s+do)?[:\s]+(.+)$/i) ??
    trimmed.match(/^(.+?)\s+(?:task\s+)?add\s+(?:karo|kar\s+do)$/i);
  if (addMatch?.[1]) {
    const title = cleanTaskTitle(addMatch[1]);
    if (title.length > 0 && title.length <= 120) {
      return {
        type: "add_task",
        title,
        effort: detectEffort(trimmed),
        feedback: `Added task: “${title}”.`,
      };
    }
  }

  // 2. Complete task (English + Hinglish)
  const completeMatch =
    trimmed.match(/^(?:complete|finish|done\s+with|mark\s+done)[:\s]+(.+)$/i) ??
    trimmed.match(/^mark\s+(.+?)\s+(?:as\s+)?(?:done|complete|completed)$/i) ??
    trimmed.match(/^(.+?)\s+(?:ho\s+gaya|complete\s+karo|khatam\s+karo)$/i);
  if (completeMatch?.[1]) {
    const query = completeMatch[1].replace(/^task\s+/i, "").trim();
    if (query.length > 0) {
      return {
        type: "complete_task",
        query,
        feedback: `Looking for “${query}” to mark complete.`,
      };
    }
  }

  // 3. Pause / stop timer
  if (
    /\b(pause|stop)\b/.test(lower) &&
    (/\b(timer|focus|session|clock)\b/.test(lower) || /^(pause|stop)$/.test(lower))
  ) {
    return { type: "pause_focus", feedback: "Paused your focus timer." };
  }
  if (/^(ruko|rok\s+do|timer\s+roko|timer\s+pause\s+karo)$/i.test(trimmed)) {
    return { type: "pause_focus", feedback: "Paused your focus timer." };
  }

  // 4. Take a break
  if (
    /\b(take\s+a\s+break|short\s+break|start\s+break|need\s+a\s+break|break\s+lo|break\s+chahiye|aaram\s+karo|thoda\s+break)\b/.test(
      lower,
    ) ||
    lower === "break"
  ) {
    return { type: "start_break", feedback: "Starting a break now." };
  }

  // 5. Calm mode (simple explicit toggle commands; emotional help like "I'm overwhelmed, give me something small" falls through to agent!)
  const wantsBreakdown =
    /\b(small|smaller|break\s+down|first\s+step|overwhelmed|stuck|chhota|tod\s+do|help\s+me\s+start)\b/.test(
      lower,
    );
  if (
    !wantsBreakdown &&
    /\b(calm\s+mode|open\s+calm|enter\s+calm|panic|shant\s+mode|calm\s+now|i\s+feel\s+stressed)\b/.test(
      lower,
    )
  ) {
    return {
      type: "set_mode",
      mode: "calm",
      feedback: "Opening Calm Mode so you can slow down.",
    };
  }

  // 6. Focus mode / start timer (handles "pandrah minute ka timer", "pandrah minute focus shuru karo")
  const hasStartCue = /\b(start|begin|run|shuru|chalu|lagao|laga\s+do|set|ka)\b/.test(lower);
  const hasTimerCue = /\b(timer|focus|pomodoro|session|minute|minutes|min)\b/.test(lower);
  if (!wantsBreakdown && hasTimerCue && (hasStartCue || extractMinutes(lower) !== null)) {
    const minutes = extractMinutes(lower);
    if (minutes !== null || /\b(timer|pomodoro)\b/.test(lower)) {
      const clamped = clampFocusMinutes(minutes ?? 25);
      return {
        type: "start_focus",
        minutes: clamped,
        feedback: `Starting a ${clamped}-minute focus session.`,
      };
    }
    if (/\bfocus\s+mode\b/.test(lower)) {
      return {
        type: "set_mode",
        mode: "focus",
        feedback: "Switched back to Focus Mode.",
      };
    }
  }

  // Explicit Focus Mode switch without timer minutes
  if (!wantsBreakdown && /\b(focus\s+mode|exit\s+calm|back\s+to\s+focus)\b/.test(lower)) {
    return {
      type: "set_mode",
      mode: "focus",
      feedback: "Switched back to Focus Mode.",
    };
  }

  // 7. Navigate to a page
  const pageMap: Array<{ pattern: RegExp; path: AppPagePath; label: string }> = [
    { pattern: /\b(dashboard|home|main\s+page)\b/i, path: "/dashboard", label: "Dashboard" },
    { pattern: /\b(insights?|charts?|stats?|trends?)\b/i, path: "/insights", label: "Insights" },
    {
      pattern: /\b(wellness|breath(?:e|ing)?|mood|check[- ]?in|stretch)\b/i,
      path: "/wellness",
      label: "Wellness",
    },
    {
      pattern: /\b(controls?|voice|gesture|camera|mic)\b/i,
      path: "/controls",
      label: "Hands-Free Controls",
    },
    { pattern: /\b(settings?|preferences?|accessib)\b/i, path: "/settings", label: "Settings" },
    { pattern: /\b(focus\s+page|timer\s+page)\b/i, path: "/focus", label: "Focus" },
  ];

  const hasNavVerb = /\b(open|go\s+to|show|navigate|kholo|jao|dikhao)\b/i.test(lower);
  if (hasNavVerb) {
    for (const entry of pageMap) {
      if (entry.pattern.test(lower)) {
        return {
          type: "navigate",
          path: entry.path,
          label: entry.label,
          feedback: `Opening ${entry.label}.`,
        };
      }
    }
  }

  return null;
}

/**
 * Deterministic fallback when Gemini is unavailable or unconfigured.
 * Turns the simplest open task (or a prompt) into a sub-10-minute proposed first step
 * that still requires user approval before being saved.
 */
export function buildOfflineBreakdown(tasks: NeuroTask[]): {
  originalTask: string;
  firstStep: string;
  estimatedMinutes: number;
  message: string;
} {
  const open = tasks.filter((task) => !task.completed);
  const effortRank: Record<Effort, number> = { low: 0, medium: 1, high: 2 };
  const target = [...open].sort(
    (a, b) => effortRank[a.effort] - effortRank[b.effort] || b.priority - a.priority,
  )[0];

  if (!target) {
    return {
      originalTask: "Getting started",
      firstStep: "Write down one tiny task that takes under 10 minutes",
      estimatedMinutes: 5,
      message: "Here is a small first step (under 10 minutes). Approve it to add it to your queue.",
    };
  }

  const firstStep = `Spend 5 minutes starting: ${target.title}`;
  return {
    originalTask: target.title,
    firstStep: firstStep.slice(0, 120),
    estimatedMinutes: 5,
    message: "Here is a small first step (under 10 minutes). Approve it to save it to your queue.",
  };
}

/**
 * Deterministic status / next-step reply built purely from real local state.
 * Works with zero external API keys and never invents numbers.
 */
export function buildOfflineStatusReply(state: {
  overloadScore: number | null;
  overloadSummary: string;
  tasks: Array<{ title: string; effort: Effort; completed: boolean }>;
}): string {
  const open = state.tasks.filter((task) => !task.completed);
  const effortRank: Record<Effort, number> = { low: 0, medium: 1, high: 2 };
  const nextTask = [...open].sort((a, b) => effortRank[a.effort] - effortRank[b.effort])[0];
  const scorePart =
    state.overloadScore !== null
      ? `Overload estimate: ${state.overloadScore}/100 (${state.overloadSummary}).`
      : "No check-in yet — log a quick mood check-in in Wellness to see your overload estimate.";
  const nextPart = nextTask
    ? ` Simplest open step: “${nextTask.title}” (${nextTask.effort} effort).`
    : " Your task queue is clear — add one small step whenever you’re ready.";
  return `${scorePart}${nextPart}`;
}
