import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Check, Send, Sparkles, Volume2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useNeuroEase } from "@/hooks/useNeuroEase";
import { runCommandPipeline } from "@/lib/agent/pipeline";
import { MAX_AGENT_INPUT_LENGTH, type PendingBreakdownApproval } from "@/lib/agent/tools";
import { speakShortReply, stopShortReplySpeech } from "@/lib/voice/client-tts";

type HelpMessage = {
  id: number;
  sender: "you" | "buddy";
  text: string;
  badge?: string;
  isSafety?: boolean;
};

const welcomeMessage: HelpMessage = {
  id: 0,
  sender: "buddy",
  text: "Hi, I’m Sunbeam! Try a quick command (“add task call mom”, “pandrah minute focus shuru karo”) or tell me if you feel overwhelmed and I’ll help break one step down.",
};

export function HelpCompanion() {
  const navigate = useNavigate();
  const {
    mode,
    overload,
    tasks,
    settings,
    setMode,
    addTask,
    completeTaskByQuery,
    startShortFocus,
    pauseFocusTimer,
    startBreakNow,
    logCommand,
  } = useNeuroEase();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<HelpMessage[]>([welcomeMessage]);
  const [pendingBreakdown, setPendingBreakdown] = useState<PendingBreakdownApproval | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    logEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [busy, messages, open, pendingBreakdown]);

  const closeHelp = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setDraft("");
      setBusy(false);
      setPendingBreakdown(null);
      setMessages([welcomeMessage]);
      stopShortReplySpeech();
    }
  };

  const readAloud = (text: string) => {
    void speakShortReply(text, settings.voiceFeedback);
  };

  const ask = async (question: string) => {
    const cleanQuestion = question.trim().slice(0, MAX_AGENT_INPUT_LENGTH);
    if (!cleanQuestion || busy) return;

    const userMsgId = Date.now();
    setMessages((current) => [...current, { id: userMsgId, sender: "you", text: cleanQuestion }]);
    setDraft("");
    setBusy(true);
    setPendingBreakdown(null);

    try {
      const result = await runCommandPipeline(cleanQuestion, {
        mode,
        overloadScore: overload.score,
        overloadSummary: overload.summary,
        tasks,
      });

      if (result.kind === "safety") {
        setMessages((current) => [
          ...current,
          {
            id: userMsgId + 1,
            sender: "buddy",
            text: result.reply,
            badge: `Support · Tele-MANAS ${result.helpline}`,
            isSafety: true,
          },
        ]);
        return;
      }

      if (result.kind === "intent") {
        const intent = result.intent;
        let finalReply = result.reply;
        if (intent.type === "add_task") {
          addTask(intent.title, intent.effort);
        } else if (intent.type === "complete_task") {
          const matched = completeTaskByQuery(intent.query);
          finalReply = matched
            ? `Marked “${matched.title}” complete.`
            : `I couldn’t find an unfinished task matching “${intent.query}”.`;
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
        logCommand(cleanQuestion, intent.type, finalReply);
        setMessages((current) => [
          ...current,
          { id: userMsgId + 1, sender: "buddy", text: finalReply, badge: "Quick parser" },
        ]);
        return;
      }

      for (const action of result.actions) {
        if (action.type === "add_task") {
          addTask(action.title, action.effort);
        } else if (action.type === "complete_task") {
          completeTaskByQuery(action.taskTitle);
        } else if (action.type === "start_focus") {
          startShortFocus(action.minutes);
        } else if (action.type === "set_mode") {
          setMode(action.mode);
        } else if (action.type === "open_page") {
          navigate({ to: action.path });
        }
      }

      if (result.pendingBreakdown) {
        setPendingBreakdown(result.pendingBreakdown);
      }

      logCommand(
        cleanQuestion,
        result.response.source === "gemini" ? "sunbeam_agent" : "fallback",
        result.reply,
      );

      setMessages((current) => [
        ...current,
        {
          id: userMsgId + 1,
          sender: "buddy",
          text: result.reply,
          badge: result.response.source === "gemini" ? "Sunbeam AI" : "Offline fallback",
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const approveBreakdown = () => {
    if (!pendingBreakdown) return;
    addTask(pendingBreakdown.firstStep, "low");
    setMessages((current) => [
      ...current,
      {
        id: Date.now(),
        sender: "buddy",
        text: `Saved “${pendingBreakdown.firstStep}” as a low-effort task. Start a 10-minute block whenever you’re ready.`,
        badge: "Saved",
      },
    ]);
    setPendingBreakdown(null);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void ask(draft);
  };

  return (
    <>
      <Button
        type="button"
        onClick={() => setOpen(true)}
        className={`fixed bottom-4 right-4 z-40 size-16 rounded-full border-4 border-background bg-sunshine p-1 text-foreground shadow-lg hover:bg-sunshine/90 sm:bottom-6 sm:right-6 ${settings.reducedMotion ? "" : "mascot-pop"}`}
        aria-label="Open Sunbeam, the NeuroEase help assistant"
        title="Open Sunbeam, the NeuroEase help assistant"
      >
        <img
          src="/neuroease-sunbeam-buddy.png"
          alt=""
          className="size-full rounded-full object-cover"
        />
      </Button>

      <Dialog open={open} onOpenChange={closeHelp}>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md flex-col gap-0 overflow-hidden rounded-2xl border-2 border-sunshine/70 p-0 shadow-xl">
          <DialogHeader className="shrink-0 border-b border-border bg-sunshine/25 p-5 pr-14">
            <div className="flex items-center gap-3">
              <img
                src="/neuroease-sunbeam-buddy.png"
                alt=""
                className="size-14 shrink-0 rounded-full bg-background object-cover"
              />
              <div>
                <DialogTitle className="flex items-center gap-2 text-xl">
                  Sunbeam <Sparkles className="size-5 text-coral" aria-hidden="true" />
                </DialogTitle>
                <DialogDescription className="mt-1 leading-5">
                  Parser first · Gemini helper when configured
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4"
            role="log"
            aria-label="Conversation with Sunbeam"
            aria-live="polite"
            aria-relevant="additions"
          >
            {messages.map((message) => (
              <div
                key={message.id}
                className={`max-w-[92%] rounded-lg p-3 ${
                  message.isSafety
                    ? "mr-auto border border-stress-high/50 bg-coral/15 text-foreground"
                    : message.sender === "you"
                      ? "ml-auto bg-sunshine/50 text-foreground"
                      : "mr-auto bg-mint/35 text-foreground"
                }`}
              >
                {message.badge ? (
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {message.badge}
                  </p>
                ) : null}
                <p className="text-sm leading-6">{message.text}</p>
                {message.sender === "buddy" && settings.voiceFeedback ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => readAloud(message.text)}
                    className="mt-1 min-h-10 px-2 text-xs"
                    aria-label="Read Sunbeam’s reply aloud"
                  >
                    <Volume2 className="size-4" aria-hidden="true" /> Read aloud
                  </Button>
                ) : null}
              </div>
            ))}

            {pendingBreakdown ? (
              <div className="rounded-xl border border-sunshine/70 bg-sunshine/20 p-3.5 text-left">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-marigold">
                  Approve before saving · ~{pendingBreakdown.estimatedMinutes} min
                </p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {pendingBreakdown.firstStep}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  From: {pendingBreakdown.originalTask}
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="min-h-10 bg-sunshine font-semibold text-primary-foreground hover:bg-sunshine/90"
                    onClick={approveBreakdown}
                  >
                    <Check className="size-4" aria-hidden="true" /> Approve &amp; save
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-10 bg-card"
                    onClick={() => setPendingBreakdown(null)}
                  >
                    <X className="size-4" aria-hidden="true" /> Dismiss
                  </Button>
                </div>
              </div>
            ) : null}

            {busy ? (
              <p className="mr-auto rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                Thinking…
              </p>
            ) : null}
            <div ref={logEndRef} />
          </div>

          <div className="shrink-0 border-t border-border bg-card p-4">
            <div className="mb-3 flex flex-wrap gap-2" aria-label="Suggested questions">
              {[
                {
                  label: "Give me something small",
                  question: "I'm overwhelmed, give me something small",
                },
                { label: "15 min focus", question: "pandrah minute focus shuru karo" },
                { label: "Add task", question: "add task call mom" },
              ].map((suggestion) => (
                <Button
                  key={suggestion.label}
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void ask(suggestion.question)}
                  className="min-h-10 rounded-full border-sky/70 bg-sky/15 px-3 text-xs hover:bg-sky/25"
                >
                  {suggestion.label}
                </Button>
              ))}
            </div>
            <form onSubmit={submit} className="flex items-center gap-2">
              <label htmlFor="sunbeam-message" className="sr-only">
                Ask Sunbeam a question
              </label>
              <Input
                id="sunbeam-message"
                value={draft}
                maxLength={MAX_AGENT_INPUT_LENGTH}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="What would help right now?"
                className="min-h-12 flex-1 text-base"
              />
              <Button
                type="submit"
                size="icon"
                disabled={busy || !draft.trim()}
                className="min-h-12 min-w-12 bg-sunshine text-primary-foreground hover:bg-sunshine/90"
                aria-label="Send message to Sunbeam"
              >
                <Send className="size-4" aria-hidden="true" />
              </Button>
            </form>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
