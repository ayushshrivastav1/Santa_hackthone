import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, Film, Leaf, RotateCcw, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CalmVideoCard } from "@/components/neuroease/shared";
import { pickCalmTask } from "@/lib/engines/overload";
import type { NeuroTask } from "@/hooks/useNeuroEase";

const prompts = [
  "What evidence do I have for this thought?",
  "What would I tell someone I care about right now?",
  "Is there a smaller, kinder next step?",
  "What is within my control in this moment?",
];

const breathPhases = ["Inhale", "Hold", "Exhale"] as const;

export function CalmModeView({
  stress,
  tasks,
  reducedMotion,
  onToggleTask,
  onReturn,
  onStartShortFocus,
}: {
  stress: number | null;
  tasks: NeuroTask[];
  reducedMotion: boolean;
  onToggleTask: (id: string) => void;
  onReturn: () => void;
  onStartShortFocus?: () => void;
}) {
  const systemPrefersReducedMotion = useReducedMotion();
  const staticMotion = Boolean(reducedMotion || systemPrefersReducedMotion);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [promptIndex, setPromptIndex] = useState(0);
  const [showGardenVideo, setShowGardenVideo] = useState(true);
  const nextTask = pickCalmTask(tasks);
  const cycleSeconds = elapsedSeconds % 14;
  const phaseIndex = cycleSeconds < 4 ? 0 : cycleSeconds < 8 ? 1 : 2;
  const phase = breathPhases[phaseIndex] ?? "Inhale";
  const secondsLeft =
    phaseIndex === 0 ? 4 - cycleSeconds : phaseIndex === 1 ? 8 - cycleSeconds : 14 - cycleSeconds;
  const cycle = Math.floor(elapsedSeconds / 14) + 1;

  useEffect(() => {
    const startedAt = Date.now();
    const sync = () => setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    const timer = window.setInterval(sync, 250);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <motion.section
      className="mx-auto flex min-h-[calc(100vh-7rem)] w-full max-w-5xl flex-col items-center justify-center py-8 text-center sm:py-12"
      initial={staticMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: staticMotion ? 0 : 0.6, ease: "easeOut" }}
      aria-labelledby="calm-title"
    >
      <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
        <div className="inline-flex min-h-11 items-center gap-2 rounded-full border border-calm/25 bg-card/80 px-4 py-2 text-sm font-medium text-calm shadow-xs">
          <Leaf className="size-4" aria-hidden="true" />
          <span>Calm mode is on</span>
          {stress !== null ? (
            <span className="ml-1 rounded-full bg-sunshine/45 px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
              Overload est. {stress}
            </span>
          ) : null}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 gap-2 rounded-full bg-card/80"
          onClick={() => setShowGardenVideo((value) => !value)}
        >
          <Film className="size-4 text-marigold" aria-hidden="true" />
          {showGardenVideo ? "Hide garden video" : "Show garden video"}
        </Button>
      </div>

      <h1
        id="calm-title"
        className="max-w-2xl text-3xl font-semibold leading-tight text-foreground sm:text-4xl"
      >
        We noticed you may be overwhelmed. Let’s slow down.
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
        Nothing needs to be solved all at once. Stay here for a few breaths.
      </p>

      <div className="my-8 grid w-full items-center gap-8 lg:my-10 lg:grid-cols-12">
        <div className="flex flex-col items-center lg:col-span-4">
          <motion.div
            className="relative flex size-48 items-center justify-center rounded-full border-2 border-calm/25 bg-gradient-to-br from-sky/35 via-mint/25 to-sunshine/25 shadow-sm sm:size-56"
            animate={staticMotion ? false : { scale: phaseIndex === 2 ? 0.9 : 1.08 }}
            transition={{
              duration: phaseIndex === 0 ? 4 : phaseIndex === 1 ? 4 : 6,
              ease: "easeInOut",
            }}
            aria-hidden="true"
          >
            <div className="flex size-36 items-center justify-center rounded-full bg-card/50 backdrop-blur sm:size-44">
              <div className="flex size-24 items-center justify-center rounded-full bg-calm/20 sm:size-32">
                <span className="text-2xl font-medium text-calm">
                  {staticMotion ? "Breathe" : phase}
                </span>
              </div>
            </div>
          </motion.div>
          <p className="mt-5 text-xl font-medium text-foreground" aria-live="polite">
            {staticMotion ? "Inhale 4 · Hold 4 · Exhale 6" : `${phase} · ${secondsLeft}s`}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Cycle {cycle}</p>
        </div>

        {showGardenVideo ? (
          <div className="text-left lg:col-span-4">
            <CalmVideoCard
              title="Sunlit garden breather"
              description="Watch the breeze or pause anytime."
              reducedMotion={staticMotion}
              autoPlayWhenAllowed={!staticMotion}
              compact
            />
          </div>
        ) : null}

        <div
          className={`w-full text-left ${showGardenVideo ? "lg:col-span-4" : "mx-auto max-w-md lg:col-span-8"}`}
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Sparkles className="size-4 text-marigold" aria-hidden="true" />
              One small next step
            </h2>
            <span className="rounded-full bg-card/80 px-2.5 py-0.5 text-xs text-muted-foreground">
              {nextTask ? "1 task" : "0 tasks"}
            </span>
          </div>
          {nextTask ? (
            <div className="space-y-3">
              <label className="flex min-h-[68px] cursor-pointer items-center gap-3 rounded-xl border border-border/80 bg-card/80 px-4 py-3 transition-colors hover:bg-card">
                <Checkbox
                  checked={nextTask.completed}
                  onCheckedChange={() => onToggleTask(nextTask.id)}
                  aria-label={`Mark ${nextTask.title} ${nextTask.completed ? "incomplete" : "complete"}`}
                />
                <div className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-5 text-foreground">
                    {nextTask.title}
                  </span>
                  <span className="mt-1 block text-xs capitalize text-muted-foreground">
                    {nextTask.effort} effort
                  </span>
                </div>
              </label>
              {onStartShortFocus ? (
                <Button
                  type="button"
                  className="min-h-11 w-full bg-sunshine font-semibold text-primary-foreground hover:bg-sunshine/90"
                  onClick={onStartShortFocus}
                >
                  Start 10-minute focus <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="rounded-xl bg-card/65 p-4 text-sm text-muted-foreground">
                No unfinished tasks waiting right now.
              </p>
              {onStartShortFocus ? (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full bg-card/80"
                  onClick={onStartShortFocus}
                >
                  Start a 10-minute timer
                </Button>
              ) : null}
            </div>
          )}
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-card/65 p-3 text-xs leading-5 text-muted-foreground">
            <RotateCcw className="mt-0.5 size-4 shrink-0 text-calm" aria-hidden="true" />
            Just one low-effort step. Return to your full workspace whenever you’re ready.
          </div>
        </div>
      </div>

      <div className="neuro-card w-full max-w-2xl p-5 text-left sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-calm">
          A CBT-inspired prompt
        </p>
        <p className="mt-3 text-xl font-medium leading-8 text-foreground" aria-live="polite">
          “{prompts[promptIndex] ?? prompts[0]}”
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-between">
          <Button
            variant="ghost"
            className="min-h-11 justify-start"
            onClick={() => setPromptIndex((index) => (index + 1) % prompts.length)}
          >
            Next prompt <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
          <Button
            className="min-h-11 bg-sunshine text-primary-foreground hover:bg-sunshine/90"
            onClick={onReturn}
          >
            <Check className="size-4" aria-hidden="true" /> I feel better
          </Button>
        </div>
      </div>

      <Button variant="outline" className="mt-6 min-h-11" onClick={onReturn}>
        Return to Focus Mode
      </Button>
    </motion.section>
  );
}
