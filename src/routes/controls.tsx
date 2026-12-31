import { useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Hand, Mic, ShieldAlert, Sparkles, Volume2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GestureCamera } from "@/components/neuroease/gesture-camera";
import { IllustratedBanner, PageHeading, Panel } from "@/components/neuroease/shared";
import { VoicePushToTalk } from "@/components/neuroease/voice-push-to-talk";
import { useNeuroEase } from "@/hooks/useNeuroEase";
import { runCommandPipeline } from "@/lib/agent/pipeline";
import type { HandSignAction } from "@/lib/engines/gestures";
import { neuroEaseHead } from "@/lib/neuroease-seo";
import { speakShortReply } from "@/lib/voice/client-tts";

export const Route = createFileRoute("/controls")({
  head: () =>
    neuroEaseHead(
      "Hands-free controls | NeuroEase",
      "Manage voice and gesture controls, try a command, and pause inputs at any time.",
    ),
  component: ControlsPage,
});

const quickVoicePhrases = [
  "add task call mom",
  "pandrah minute focus shuru karo",
  "Take a short break",
  "I feel stressed",
] as const;

function ControlsPage() {
  const navigate = useNavigate();
  const {
    emergencyStop,
    mode,
    overload,
    tasks,
    gesture,
    lastCommand,
    settings,
    customCommands,
    toggleEmergencyStop,
    addTask,
    completeTaskByQuery,
    startShortFocus,
    pauseFocusTimer,
    startBreakNow,
    setMode,
    logCommand,
    addCustomCommand,
    updateSettings,
  } = useNeuroEase();
  const [commandText, setCommandText] = useState("");
  const [phrase, setPhrase] = useState("");
  const [action, setAction] = useState("");
  const [safetyAlert, setSafetyAlert] = useState("");

  const handleCommandInput = async (rawText: string) => {
    const cleaned = rawText.trim();
    if (!cleaned) return;
    setSafetyAlert("");

    const result = await runCommandPipeline(cleaned, {
      mode,
      overloadScore: overload.score,
      overloadSummary: overload.summary,
      tasks,
    });

    if (result.kind === "safety") {
      setSafetyAlert(result.reply);
      return;
    }

    if (result.kind === "intent") {
      const intent = result.intent;
      let feedback = result.reply;
      if (intent.type === "add_task") {
        addTask(intent.title, intent.effort);
      } else if (intent.type === "complete_task") {
        const matched = completeTaskByQuery(intent.query);
        feedback = matched
          ? `Marked “${matched.title}” complete.`
          : `No open task matched “${intent.query}”.`;
      } else if (intent.type === "start_focus") {
        startShortFocus(intent.minutes);
        navigate({ to: "/focus" });
      } else if (intent.type === "pause_focus") {
        pauseFocusTimer();
      } else if (intent.type === "start_break") {
        startBreakNow();
        navigate({ to: "/focus" });
      } else if (intent.type === "set_mode") {
        setMode(intent.mode);
      } else if (intent.type === "navigate") {
        navigate({ to: intent.path });
      }
      logCommand(cleaned, intent.type, feedback);
      void speakShortReply(feedback, settings.voiceFeedback);
      return;
    }

    for (const act of result.actions) {
      if (act.type === "add_task") addTask(act.title, act.effort);
      else if (act.type === "complete_task") completeTaskByQuery(act.taskTitle);
      else if (act.type === "start_focus") startShortFocus(act.minutes);
      else if (act.type === "set_mode") setMode(act.mode);
      else if (act.type === "open_page") navigate({ to: act.path });
    }
    logCommand(
      cleaned,
      result.response.source === "gemini" ? "sunbeam_agent" : "fallback",
      result.reply,
    );
    void speakShortReply(result.reply, settings.voiceFeedback);
  };

  const submitCommand = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!commandText.trim()) return;
    const text = commandText;
    setCommandText("");
    void handleCommandInput(text);
  };

  const submitCustomCommand = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!phrase.trim() || !action.trim()) return;
    addCustomCommand({ phrase: phrase.trim(), action: action.trim() });
    setPhrase("");
    setAction("");
  };

  return (
    <div>
      <PageHeading
        eyebrow="Controls"
        title="Your hands-free setup"
        description="Speak English, Hindi, or Hinglish via push-to-talk, type a command, or stop all inputs instantly."
        icon={Hand}
        tone="sky"
      />

      {safetyAlert ? (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-stress-high/50 bg-coral/15 p-4 text-sm leading-6 text-foreground"
        >
          {safetyAlert}
        </div>
      ) : null}

      <IllustratedBanner
        imageSrc="/neuroease-handsfree-studio.jpg"
        imageAlt="Clay illustration of a smiling warm-yellow desk orb emitting sky-blue and mint soundwaves."
        badge="Voice & gesture studio"
        title="Start tasks by voice or a quick phrase"
        description="Push-to-talk sends audio to Gnani for transcription (or your browser vendor on fallback). NeuroEase does not store audio."
        icon={Sparkles}
        tone="sky"
        className="mb-5"
        action={
          <div className="flex flex-wrap gap-2">
            {quickVoicePhrases.map((sample) => (
              <Button
                key={sample}
                type="button"
                size="sm"
                variant="outline"
                className="min-h-9 rounded-full bg-card text-xs hover:bg-sunshine/35"
                onClick={() => void handleCommandInput(sample)}
              >
                “{sample}”
              </Button>
            ))}
          </div>
        }
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Panel title="Voice input" description="Push-to-talk (15s cap)">
          <VoicePushToTalk
            disabled={emergencyStop}
            onTranscript={(transcript) => handleCommandInput(transcript)}
          />
          <p className="mt-3 text-[11px] leading-4 text-muted-foreground">
            Uses Gnani Prisma v3.0 (transliterated Hinglish) with Web Speech &amp; text fallback.
          </p>
        </Panel>
        <Panel title="Gesture input" description="On-device MediaPipe (video never leaves device)">
          <GestureCamera
            disabled={emergencyStop}
            sensitivity={settings.gestureSensitivity}
            onAction={(handAction: HandSignAction) => {
              if (handAction === "start_timer") {
                startShortFocus(10);
                logCommand("Thumb up (hand sign)", "start_focus", "Started a 10-minute timer.");
              } else if (handAction === "pause_timer") {
                pauseFocusTimer();
                logCommand("Open palm (hand sign)", "pause_focus", "Paused the focus timer.");
              } else if (handAction === "emergency_stop") {
                if (!emergencyStop) toggleEmergencyStop();
                logCommand(
                  "Closed fist (1.5s hand sign)",
                  "emergency_stop",
                  "Emergency stop engaged. Mic and camera released.",
                );
              }
            }}
          />
        </Panel>
        <Panel title="Last command" description="Most recent response">
          <div className="flex items-center gap-3 rounded-xl border border-sunshine/45 bg-sunshine/18 p-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sunshine/55 text-primary-foreground">
              <Volume2 className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {lastCommand.text ? `“${lastCommand.text}”` : "No command yet"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">
                {lastCommand.feedback || "Try a phrase below."}
              </p>
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Panel
            title="Emergency stop"
            description="Immediately releases microphone and camera and pauses all hands-free input."
          >
            <Button
              variant={emergencyStop ? "default" : "outline"}
              className={`min-h-12 w-full justify-center gap-2 ${emergencyStop ? "bg-sunshine font-semibold text-primary-foreground hover:bg-sunshine/90" : "border-coral/50 hover:bg-coral/15"}`}
              onClick={toggleEmergencyStop}
              aria-pressed={emergencyStop}
            >
              <ShieldAlert className="size-4 text-stress-high" aria-hidden="true" />
              {emergencyStop ? "Restore controls" : "Pause all controls"}
            </Button>
            <p
              className="mt-3 text-xs leading-5 text-muted-foreground"
              role="status"
              aria-live="polite"
            >
              {emergencyStop
                ? "All hands-free controls are paused."
                : "Controls are available. You can pause them at any time."}
            </p>
          </Panel>

          <Panel
            title="Gesture sensitivity"
            description="Adjust how responsive hand-sign detection is."
          >
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="gesture-sensitivity">Sensitivity</Label>
              <span className="rounded-full bg-sky/30 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-foreground">
                {settings.gestureSensitivity}%
              </span>
            </div>
            <input
              id="gesture-sensitivity"
              type="range"
              min="0"
              max="100"
              value={settings.gestureSensitivity}
              onChange={(event) =>
                updateSettings({ gestureSensitivity: Number(event.target.value) })
              }
              className="mt-4 h-2 w-full cursor-pointer accent-sunshine"
            />
            <div className="mt-2 flex justify-between text-xs text-muted-foreground">
              <span>Gentler</span>
              <span>More sensitive</span>
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel
            title="Type a command"
            description="Uses the same safety check, Hinglish parser, and Sunbeam agent as voice."
          >
            <form onSubmit={submitCommand} className="flex flex-col gap-2 sm:flex-row">
              <Label htmlFor="test-command" className="sr-only">
                Voice command
              </Label>
              <Input
                id="test-command"
                value={commandText}
                onChange={(event) => setCommandText(event.target.value)}
                placeholder="Try: pandrah minute focus shuru karo"
                className="min-h-11 flex-1"
              />
              <Button
                type="submit"
                className="min-h-11 bg-sunshine font-semibold text-primary-foreground hover:bg-sunshine/90"
              >
                <Mic className="size-4" aria-hidden="true" /> Run command
              </Button>
            </form>
          </Panel>

          <Panel
            title="Custom commands"
            description="Keep a short list of phrases that feel natural to you."
          >
            <form onSubmit={submitCustomCommand} className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="custom-phrase">Phrase</Label>
                <Input
                  id="custom-phrase"
                  value={phrase}
                  onChange={(event) => setPhrase(event.target.value)}
                  placeholder="For example, ‘show my priorities’"
                  className="min-h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="custom-action">What it should do</Label>
                <Input
                  id="custom-action"
                  value={action}
                  onChange={(event) => setAction(event.target.value)}
                  placeholder="Describe the action"
                  className="min-h-11"
                />
              </div>
              <Button type="submit" variant="outline" className="min-h-11 w-full">
                Save phrase
              </Button>
            </form>
            {customCommands.length > 0 ? (
              <ul className="mt-4 space-y-2 border-t border-border pt-4">
                {customCommands.map((item, idx) => (
                  <li
                    key={`${item.phrase}-${idx}`}
                    className="rounded-lg bg-muted/50 px-3 py-2 text-xs"
                  >
                    <p className="font-semibold text-foreground">“{item.phrase}”</p>
                    <p className="mt-0.5 text-muted-foreground">{item.action}</p>
                  </li>
                ))}
              </ul>
            ) : null}
          </Panel>
        </div>
      </div>
    </div>
  );
}
