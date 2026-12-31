import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CalmModeView } from "@/components/neuroease/calm-mode-view";
import { NeuroEaseProvider, shouldEnterCalmMode, useNeuroEase } from "@/hooks/useNeuroEase";
import {
  clearPersistedState,
  computeRemainingSeconds,
  getLast7DaysRhythm,
  getLocalDateKey,
  hasAnyRhythmData,
  LEGACY_CUSTOM_COMMANDS_KEY,
  LEGACY_ONBOARDING_KEY,
  LEGACY_SETTINGS_KEY,
  loadPersistedState,
  STORAGE_KEY,
} from "@/lib/engines/storage";

function StoreHarness() {
  const store = useNeuroEase();
  return (
    <div>
      <span data-testid="task-count">{store.tasks.length}</span>
      <span data-testid="first-task">{store.tasks[0]?.title ?? ""}</span>
      <span data-testid="mood-count">{store.moodCheckIns.length}</span>
      <span data-testid="breaks">{store.breaksTaken}</span>
      <span data-testid="focus-minutes">{store.focusMinutes}</span>
      <span data-testid="sessions">{store.focusSessions.length}</span>
      <span data-testid="remaining">{store.focusSecondsRemaining}</span>
      <span data-testid="phase">{store.focusPhase}</span>
      <span data-testid="calm">{String(store.isCalmMode)}</span>
      <span data-testid="stress">{store.stress === null ? "null" : String(store.stress)}</span>
      <span data-testid="has-rhythm">{String(store.hasRhythmData)}</span>
      <button type="button" onClick={() => store.addTask("Write unit tests", "low")}>
        AddTask
      </button>
      <button type="button" onClick={() => store.tasks[0] && store.deleteTask(store.tasks[0].id)}>
        DeleteFirstTask
      </button>
      <button type="button" onClick={() => store.addMoodCheckIn(2, "Feeling stretched")}>
        LowMood
      </button>
      <button type="button" onClick={() => store.setMode("focus")}>
        ExitCalm
      </button>
      <button type="button" onClick={store.startBreakNow}>
        StartBreak
      </button>
      <button type="button" onClick={store.toggleFocusRunning}>
        ToggleTimer
      </button>
      <button type="button" onClick={() => store.setBreakLength(1)}>
        Break1m
      </button>
      <button type="button" onClick={store.deletePersonalData}>
        ClearAll
      </button>
    </div>
  );
}

function click(container: HTMLElement, label: string) {
  const button = Array.from(container.querySelectorAll("button")).find(
    (el) => el.textContent === label,
  );
  if (!button) throw new Error(`Button "${label}" not found`);
  button.click();
}

function text(container: HTMLElement, testId: string): string {
  return container.querySelector(`[data-testid="${testId}"]`)?.textContent ?? "";
}

describe("Phase 1 persistence and bug fixes", () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
    container.remove();
  });

  it("starts with empty user data (no seeded demo tasks, stats, or sessions)", () => {
    const root = createRoot(container);
    act(() => {
      root.render(
        <NeuroEaseProvider>
          <StoreHarness />
        </NeuroEaseProvider>,
      );
    });

    expect(text(container, "task-count")).toBe("0");
    expect(text(container, "mood-count")).toBe("0");
    expect(text(container, "breaks")).toBe("0");
    expect(text(container, "focus-minutes")).toBe("0");
    expect(text(container, "sessions")).toBe("0");
    expect(text(container, "stress")).toBe("null");
    expect(text(container, "has-rhythm")).toBe("false");

    act(() => root.unmount());
  });

  it("persists tasks, mood check-ins, and task deletion across reload", () => {
    const root1 = createRoot(container);
    act(() => {
      root1.render(
        <NeuroEaseProvider>
          <StoreHarness />
        </NeuroEaseProvider>,
      );
    });

    act(() => {
      click(container, "AddTask");
      click(container, "LowMood");
    });

    expect(text(container, "task-count")).toBe("1");
    expect(text(container, "first-task")).toBe("Write unit tests");
    expect(text(container, "mood-count")).toBe("1");
    expect(text(container, "has-rhythm")).toBe("true");
    act(() => root1.unmount());

    const root2 = createRoot(container);
    act(() => {
      root2.render(
        <NeuroEaseProvider>
          <StoreHarness />
        </NeuroEaseProvider>,
      );
    });

    expect(text(container, "task-count")).toBe("1");
    expect(text(container, "first-task")).toBe("Write unit tests");
    expect(text(container, "mood-count")).toBe("1");

    act(() => {
      click(container, "DeleteFirstTask");
    });
    expect(text(container, "task-count")).toBe("0");
    act(() => root2.unmount());
  });

  it("handles corrupt JSON or wrong storage version safely and migrates legacy keys", () => {
    localStorage.setItem(STORAGE_KEY, "{not valid json");
    expect(loadPersistedState().tasks).toEqual([]);

    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 99, tasks: "bad" }));
    expect(loadPersistedState().tasks).toEqual([]);

    localStorage.removeItem(STORAGE_KEY);
    localStorage.setItem(LEGACY_SETTINGS_KEY, JSON.stringify({ fontSize: "large" }));
    localStorage.setItem(
      LEGACY_CUSTOM_COMMANDS_KEY,
      JSON.stringify([{ phrase: "hi", action: "focus" }]),
    );
    localStorage.setItem(LEGACY_ONBOARDING_KEY, "true");

    const migrated = loadPersistedState();
    expect(migrated.settings.fontSize).toBe("large");
    expect(migrated.customCommands).toEqual([{ phrase: "hi", action: "focus" }]);
    expect(migrated.onboardingComplete).toBe(true);

    clearPersistedState();
    expect(localStorage.getItem(LEGACY_SETTINGS_KEY)).toBeNull();
    expect(localStorage.getItem(LEGACY_CUSTOM_COMMANDS_KEY)).toBeNull();
    expect(localStorage.getItem(LEGACY_ONBOARDING_KEY)).toBeNull();
  });

  it("allows entering and exiting Calm Mode even when check-in stress is high", () => {
    expect(shouldEnterCalmMode("high", "focus", true)).toBe(false);

    const root = createRoot(container);
    act(() => {
      root.render(
        <NeuroEaseProvider>
          <StoreHarness />
        </NeuroEaseProvider>,
      );
    });

    // Phase 2: high overload offers Calm Mode instead of forcing it silently.
    act(() => click(container, "LowMood"));
    expect(text(container, "calm")).toBe("false");

    act(() => click(container, "ExitCalm"));
    expect(text(container, "calm")).toBe("false");

    act(() => root.unmount());
  });

  it("counts a break only once when starting a break manually and letting it finish", () => {
    vi.useFakeTimers();
    const root = createRoot(container);
    act(() => {
      root.render(
        <NeuroEaseProvider>
          <StoreHarness />
        </NeuroEaseProvider>,
      );
    });

    act(() => {
      click(container, "Break1m");
      click(container, "StartBreak");
    });
    expect(text(container, "breaks")).toBe("1");
    expect(text(container, "phase")).toBe("break");

    act(() => click(container, "ToggleTimer"));
    act(() => vi.advanceTimersByTime(61_000));

    expect(text(container, "phase")).toBe("focus");
    expect(text(container, "breaks")).toBe("1");

    act(() => root.unmount());
  });

  it("computes remaining timer seconds from wall-clock time without background drift", () => {
    expect(computeRemainingSeconds(100_000, 70_000)).toBe(30);
    expect(computeRemainingSeconds(100_000, 100_000)).toBe(0);
    expect(computeRemainingSeconds(100_000, 120_000)).toBe(0);
  });

  it("clears all persisted data including tasks, mood, and storage keys", () => {
    const root = createRoot(container);
    act(() => {
      root.render(
        <NeuroEaseProvider>
          <StoreHarness />
        </NeuroEaseProvider>,
      );
    });

    act(() => {
      click(container, "AddTask");
      click(container, "LowMood");
      click(container, "StartBreak");
    });
    expect(text(container, "task-count")).toBe("1");
    expect(text(container, "breaks")).toBe("1");

    act(() => click(container, "ClearAll"));
    expect(text(container, "task-count")).toBe("0");
    expect(text(container, "mood-count")).toBe("0");
    expect(text(container, "breaks")).toBe("0");
    expect(text(container, "has-rhythm")).toBe("false");
    expect(localStorage.getItem(LEGACY_SETTINGS_KEY)).toBeNull();

    // After reload/remount everything remains empty.
    act(() => root.unmount());
    const root2 = createRoot(container);
    act(() => {
      root2.render(
        <NeuroEaseProvider>
          <StoreHarness />
        </NeuroEaseProvider>,
      );
    });
    expect(text(container, "task-count")).toBe("0");
    expect(text(container, "mood-count")).toBe("0");
    expect(text(container, "breaks")).toBe("0");
    act(() => root2.unmount());
  });

  it("builds real last-7-days rhythm points with empty state when no stats exist", () => {
    const now = new Date(2026, 11, 31, 10, 0, 0);
    const empty = getLast7DaysRhythm({}, now);
    expect(empty).toHaveLength(7);
    expect(empty[6]?.day).toBe("Today");
    expect(hasAnyRhythmData(empty)).toBe(false);

    const todayKey = getLocalDateKey(now);
    const filled = getLast7DaysRhythm(
      {
        [todayKey]: {
          focusMinutes: 25,
          breaks: 1,
          commandsUsed: 0,
          moodSum: 4,
          moodCount: 1,
          timersAbandoned: 0,
        },
      },
      now,
    );
    expect(hasAnyRhythmData(filled)).toBe(true);
    expect(filled[6]?.focusMinutes).toBe(25);
    expect(filled[6]?.calmScore).toBe(80);
  });

  it("fixes Calm Mode breathing countdown on cycle 2 and hides completed tasks", () => {
    vi.useFakeTimers();
    const root = createRoot(container);
    act(() => {
      root.render(
        <CalmModeView
          stress={70}
          tasks={[
            { id: "done", title: "Finished task", effort: "low", completed: true, priority: 1 },
            { id: "open", title: "Open task", effort: "low", completed: false, priority: 1 },
          ]}
          reducedMotion={false}
          onToggleTask={vi.fn()}
          onReturn={vi.fn()}
        />,
      );
    });

    expect(container.textContent).not.toContain("Finished task");
    expect(container.textContent).toContain("Open task");
    expect(container.textContent).toContain("Inhale · 4s");

    // Advance into start of cycle 2 (14 seconds): must show 4s, not 2s.
    act(() => vi.advanceTimersByTime(14_000));
    expect(container.textContent).toContain("Cycle 2");
    expect(container.textContent).toContain("Inhale · 4s");

    act(() => root.unmount());
  });
});
