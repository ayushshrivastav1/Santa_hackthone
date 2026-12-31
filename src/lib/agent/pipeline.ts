import {
  buildOfflineBreakdown,
  buildOfflineStatusReply,
  parseIntent,
  type ParsedIntent,
} from "@/lib/agent/intents";
import { detectSelfHarmRisk, getSelfHarmReply } from "@/lib/agent/safety";
import { askSunbeamServerFn } from "@/lib/agent/sunbeam-fn";
import {
  MAX_AGENT_INPUT_LENGTH,
  type AgentAction,
  type AgentResponse,
  type PendingBreakdownApproval,
} from "@/lib/agent/tools";
import type { NeuroMode, NeuroTask } from "@/lib/engines/storage";

export type PipelineResult =
  | {
      kind: "safety";
      reply: string;
      helpline: string;
    }
  | {
      kind: "intent";
      intent: ParsedIntent;
      reply: string;
    }
  | {
      kind: "agent";
      response: AgentResponse;
      reply: string;
      actions: AgentAction[];
      pendingBreakdown: PendingBreakdownApproval | null;
    };

/**
 * Shared command pipeline used by Sunbeam dialog, typed Controls commands,
 * and Phase 4 voice transcripts:
 *   1) Self-harm check (local, never hits model)
 *   2) Deterministic English/Hinglish parser (works offline / without keys)
 *   3) Sunbeam Gemini server function (with offline fallback)
 */
export async function runCommandPipeline(
  rawText: string,
  state: {
    mode: NeuroMode;
    overloadScore: number | null;
    overloadSummary: string;
    tasks: NeuroTask[];
  },
): Promise<PipelineResult> {
  const text = rawText.trim().slice(0, MAX_AGENT_INPUT_LENGTH);
  if (!text) {
    return {
      kind: "agent",
      response: {
        source: "fallback",
        reply: "Say or type a short command to get started.",
        actions: [],
        pendingBreakdown: null,
        iterations: 0,
      },
      reply: "Say or type a short command to get started.",
      actions: [],
      pendingBreakdown: null,
    };
  }

  // 1. Self-harm check ALWAYS runs first.
  if (detectSelfHarmRisk(text)) {
    const support = getSelfHarmReply();
    return {
      kind: "safety",
      reply: support.message,
      helpline: support.helpline,
    };
  }

  // 2. Deterministic parser runs before any AI model call.
  const parsed = parseIntent(text);
  if (parsed) {
    return {
      kind: "intent",
      intent: parsed,
      reply: parsed.feedback,
    };
  }

  // 3. Call server-side Gemini Sunbeam agent (with safe offline fallback).
  try {
    const response = await askSunbeamServerFn({
      data: {
        message: text,
        state: {
          mode: state.mode,
          overloadScore: state.overloadScore,
          overloadSummary: state.overloadSummary.slice(0, 240),
          tasks: state.tasks.slice(0, 30).map((t) => ({
            id: t.id,
            title: t.title.slice(0, 140),
            effort: t.effort,
            completed: t.completed,
          })),
        },
      },
    });
    return {
      kind: "agent",
      response,
      reply: response.reply,
      actions: response.actions,
      pendingBreakdown: response.pendingBreakdown,
    };
  } catch {
    const lower = text.toLowerCase();
    if (
      /\b(overwhelmed|small|first\s+step|break\s+down|stuck|chhota|tod\s+do|help\s+me\s+start)\b/.test(
        lower,
      )
    ) {
      const breakdown = buildOfflineBreakdown(state.tasks);
      const pending: PendingBreakdownApproval = {
        originalTask: breakdown.originalTask,
        firstStep: breakdown.firstStep,
        estimatedMinutes: breakdown.estimatedMinutes,
      };
      return {
        kind: "agent",
        response: {
          source: "fallback",
          reply: breakdown.message,
          actions: [{ type: "propose_breakdown", ...pending }],
          pendingBreakdown: pending,
          iterations: 0,
        },
        reply: breakdown.message,
        actions: [{ type: "propose_breakdown", ...pending }],
        pendingBreakdown: pending,
      };
    }

    if (
      /\b(status|score|how\s+am\s+i|what\s+should\s+i|next\s+step|kitna\s+hai|stress|overload|summary|recap)\b/.test(
        lower,
      )
    ) {
      const reply = buildOfflineStatusReply({
        overloadScore: state.overloadScore,
        overloadSummary: state.overloadSummary,
        tasks: state.tasks,
      });
      return {
        kind: "agent",
        response: {
          source: "fallback",
          reply,
          actions: [],
          pendingBreakdown: null,
          iterations: 0,
        },
        reply,
        actions: [],
        pendingBreakdown: null,
      };
    }

    const reply =
      "Quick mode is active. Try “add task call mom”, “pandrah minute focus shuru karo”, “give me something small”, “how am I doing”, or “open insights”.";
    return {
      kind: "agent",
      response: {
        source: "fallback",
        reply,
        actions: [],
        pendingBreakdown: null,
        iterations: 0,
      },
      reply,
      actions: [],
      pendingBreakdown: null,
    };
  }
}
