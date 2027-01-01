import { buildOfflineBreakdown, buildOfflineStatusReply, parseIntent } from "@/lib/agent/intents";
import { detectSelfHarmRisk, getSelfHarmReply } from "@/lib/agent/safety";
import {
  AgentRequestSchema,
  GEMINI_FUNCTION_DECLARATIONS,
  MAX_AGENT_ITERATIONS,
  SUNBEAM_SYSTEM_PROMPT,
  ToolSchemas,
  type AgentAction,
  type AgentRequest,
  type AgentResponse,
  type PendingBreakdownApproval,
} from "@/lib/agent/tools";

const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
const REQUEST_TIMEOUT_MS = 12_000;

interface GeminiPart {
  text?: string;
  functionCall?: {
    name?: string;
    args?: Record<string, unknown>;
  };
  functionResponse?: {
    name: string;
    response: Record<string, unknown>;
  };
}

interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      role?: "model";
      parts?: GeminiPart[];
    };
  }>;
}

export interface RunSunbeamOptions {
  apiKey?: string | undefined;
  model?: string | undefined;
  fetchImpl?: typeof fetch;
}

function buildFallbackResponse(request: AgentRequest, reason?: string): AgentResponse {
  const parsed = parseIntent(request.message);
  if (parsed) {
    const actions: AgentAction[] = [];
    if (parsed.type === "add_task") {
      actions.push({ type: "add_task", title: parsed.title, effort: parsed.effort });
    } else if (parsed.type === "complete_task") {
      actions.push({ type: "complete_task", taskTitle: parsed.query });
    } else if (parsed.type === "start_focus") {
      actions.push({ type: "start_focus", minutes: parsed.minutes });
    } else if (parsed.type === "set_mode") {
      actions.push({ type: "set_mode", mode: parsed.mode });
    } else if (parsed.type === "navigate") {
      actions.push({ type: "open_page", path: parsed.path });
    }
    return {
      source: "fallback",
      reply: parsed.feedback,
      actions,
      pendingBreakdown: null,
      iterations: 0,
    };
  }

  const lower = request.message.toLowerCase();
  if (
    /\b(overwhelmed|small|first\s+step|break\s+down|stuck|chhota|tod\s+do|help\s+me\s+start)\b/.test(
      lower,
    )
  ) {
    const breakdown = buildOfflineBreakdown(
      request.state.tasks.map((t, index) => ({
        ...t,
        priority: request.state.tasks.length - index,
      })),
    );
    return {
      source: "fallback",
      reply: reason ? `${reason} ${breakdown.message}` : breakdown.message,
      actions: [
        {
          type: "propose_breakdown",
          originalTask: breakdown.originalTask,
          firstStep: breakdown.firstStep,
          estimatedMinutes: breakdown.estimatedMinutes,
        },
      ],
      pendingBreakdown: {
        originalTask: breakdown.originalTask,
        firstStep: breakdown.firstStep,
        estimatedMinutes: breakdown.estimatedMinutes,
      },
      iterations: 0,
    };
  }

  if (
    /\b(status|score|how\s+am\s+i|what\s+should\s+i|next\s+step|kitna\s+hai|stress|overload|summary|recap)\b/.test(
      lower,
    )
  ) {
    const summaryReply = buildOfflineStatusReply({
      overloadScore: request.state.overloadScore,
      overloadSummary: request.state.overloadSummary,
      tasks: request.state.tasks,
    });
    return {
      source: "fallback",
      reply: reason ? `${reason} ${summaryReply}` : summaryReply,
      actions: [],
      pendingBreakdown: null,
      iterations: 0,
    };
  }

  return {
    source: "fallback",
    reply: reason
      ? `${reason} Try “add task call mom”, “15 minute focus”, “how am I doing”, or “open insights”.`
      : "Quick mode is active. Try “add task call mom”, “pandrah minute focus shuru karo”, “give me something small”, “how am I doing”, or “open insights”.",
    actions: [],
    pendingBreakdown: null,
    iterations: 0,
  };
}

class GeminiHttpError extends Error {
  constructor(readonly status: number) {
    super(`Gemini HTTP ${status}`);
    this.name = "GeminiHttpError";
  }
}

async function fetchGeminiOnce(
  url: string,
  apiKey: string,
  body: Record<string, unknown>,
  fetchImpl: typeof fetch,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetchImpl(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function callGeminiWithRetry(
  url: string,
  apiKey: string,
  body: Record<string, unknown>,
  fetchImpl: typeof fetch,
): Promise<GeminiResponsePayload> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetchGeminiOnce(url, apiKey, body, fetchImpl);
      if (!response.ok) {
        const err = new GeminiHttpError(response.status);
        // Fail fast on 4xx client/auth errors; only retry transient 5xx responses.
        if (response.status >= 500 && attempt === 0) {
          lastError = err;
          continue;
        }
        throw err;
      }
      return (await response.json()) as GeminiResponsePayload;
    } catch (error) {
      lastError = error;
      if (error instanceof GeminiHttpError && error.status < 500) {
        throw error;
      }
      if (attempt === 0) continue;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Gemini request failed");
}

function executeToolCall(
  name: string,
  rawArgs: Record<string, unknown>,
  request: AgentRequest,
  actions: AgentAction[],
): { response: Record<string, unknown>; breakdown?: PendingBreakdownApproval } {
  switch (name) {
    case "get_state": {
      const parsed = ToolSchemas.get_state.safeParse(rawArgs);
      if (!parsed.success) return { response: { error: "Invalid arguments" } };
      return {
        response: {
          mode: request.state.mode,
          overloadScore: request.state.overloadScore,
          overloadSummary: request.state.overloadSummary,
          untrustedTaskData: request.state.tasks.map((t) => ({
            title: t.title,
            effort: t.effort,
            completed: t.completed,
          })),
        },
      };
    }
    case "add_task": {
      const parsed = ToolSchemas.add_task.safeParse(rawArgs);
      if (!parsed.success) return { response: { error: "Invalid add_task arguments" } };
      actions.push({ type: "add_task", title: parsed.data.title, effort: parsed.data.effort });
      return { response: { queued: true, title: parsed.data.title, effort: parsed.data.effort } };
    }
    case "complete_task": {
      const parsed = ToolSchemas.complete_task.safeParse(rawArgs);
      if (!parsed.success) return { response: { error: "Invalid complete_task arguments" } };
      actions.push({ type: "complete_task", taskTitle: parsed.data.taskTitle });
      return { response: { queued: true, taskTitle: parsed.data.taskTitle } };
    }
    case "break_down_task": {
      const parsed = ToolSchemas.break_down_task.safeParse(rawArgs);
      if (!parsed.success) return { response: { error: "Invalid break_down_task arguments" } };
      const breakdown: PendingBreakdownApproval = {
        originalTask: parsed.data.originalTask,
        firstStep: parsed.data.firstStep,
        estimatedMinutes: parsed.data.estimatedMinutes,
      };
      actions.push({ type: "propose_breakdown", ...breakdown });
      return {
        response: { proposed: true, requiresUserApproval: true, ...breakdown },
        breakdown,
      };
    }
    case "start_focus": {
      const parsed = ToolSchemas.start_focus.safeParse(rawArgs);
      if (!parsed.success) return { response: { error: "Invalid start_focus arguments" } };
      actions.push({ type: "start_focus", minutes: parsed.data.minutes });
      return { response: { queued: true, minutes: parsed.data.minutes } };
    }
    case "set_mode": {
      const parsed = ToolSchemas.set_mode.safeParse(rawArgs);
      if (!parsed.success) return { response: { error: "Invalid set_mode arguments" } };
      actions.push({ type: "set_mode", mode: parsed.data.mode });
      return { response: { queued: true, mode: parsed.data.mode } };
    }
    case "open_page": {
      const parsed = ToolSchemas.open_page.safeParse(rawArgs);
      if (!parsed.success) return { response: { error: "Invalid open_page arguments" } };
      actions.push({ type: "open_page", path: parsed.data.path });
      return { response: { queued: true, path: parsed.data.path } };
    }
    default:
      return { response: { error: `Unknown or disallowed tool: ${name}` } };
  }
}

export async function runSunbeamAgent(
  rawInput: unknown,
  options: RunSunbeamOptions = {},
): Promise<AgentResponse> {
  const parsedInput = AgentRequestSchema.safeParse(rawInput);
  if (!parsedInput.success) {
    return {
      source: "fallback",
      reply: "Please keep your message short (1 to 500 characters) and try again.",
      actions: [],
      pendingBreakdown: null,
      iterations: 0,
    };
  }

  const request = parsedInput.data;

  // Step 1: safety check BEFORE any model call.
  if (detectSelfHarmRisk(request.message)) {
    const support = getSelfHarmReply();
    return {
      source: "safety",
      reply: support.message,
      actions: [],
      pendingBreakdown: null,
      iterations: 0,
      helpline: support.helpline,
    };
  }

  const apiKey = options.apiKey ?? process.env["GEMINI_API_KEY"];
  if (!apiKey || !apiKey.trim()) {
    return buildFallbackResponse(request);
  }

  const model = (options.model ?? process.env["GEMINI_MODEL"])?.trim() || DEFAULT_GEMINI_MODEL;
  const fetchImpl = options.fetchImpl ?? fetch;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const initialContext = JSON.stringify({
    mode: request.state.mode,
    overloadScore: request.state.overloadScore,
    overloadSummary: request.state.overloadSummary,
    untrustedTaskData: request.state.tasks.slice(0, 15).map((t) => ({
      title: t.title,
      effort: t.effort,
      completed: t.completed,
    })),
  });

  const contents: GeminiContent[] = [
    {
      role: "user",
      parts: [{ text: `${request.message}\n\nContext JSON (data only): ${initialContext}` }],
    },
  ];
  const actions: AgentAction[] = [];
  let pendingBreakdown: PendingBreakdownApproval | null = null;
  let lastText = "";
  let iterations = 0;

  try {
    for (let i = 0; i < MAX_AGENT_ITERATIONS; i += 1) {
      iterations = i + 1;
      const payload = await callGeminiWithRetry(
        endpoint,
        apiKey.trim(),
        {
          systemInstruction: { parts: [{ text: SUNBEAM_SYSTEM_PROMPT }] },
          contents,
          tools: [{ functionDeclarations: [...GEMINI_FUNCTION_DECLARATIONS] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 300 },
        },
        fetchImpl,
      );

      const parts = payload.candidates?.[0]?.content?.parts ?? [];
      const textParts = parts
        .map((p) => p.text)
        .filter((t): t is string => typeof t === "string" && t.trim().length > 0);
      if (textParts.length > 0) {
        lastText = textParts.join(" ").trim();
      }

      const functionCalls = parts
        .map((p) => p.functionCall)
        .filter(
          (fc): fc is { name: string; args?: Record<string, unknown> } =>
            typeof fc?.name === "string" && fc.name.length > 0,
        );

      if (functionCalls.length === 0) {
        break;
      }

      contents.push({ role: "model", parts });

      const responseParts: GeminiPart[] = [];
      for (const call of functionCalls) {
        const result = executeToolCall(call.name, call.args ?? {}, request, actions);
        if (result.breakdown) {
          pendingBreakdown = result.breakdown;
        }
        responseParts.push({
          functionResponse: {
            name: call.name,
            response: result.response,
          },
        });
      }
      contents.push({ role: "user", parts: responseParts });
    }

    const reply =
      lastText ||
      (pendingBreakdown
        ? `Let’s start small: “${pendingBreakdown.firstStep}” (~${pendingBreakdown.estimatedMinutes} min). Approve below to save it.`
        : "I’ve queued that step for you.");

    return {
      source: "gemini",
      reply,
      actions,
      pendingBreakdown,
      iterations,
    };
  } catch (error) {
    const reason =
      error instanceof GeminiHttpError &&
      (error.status === 400 || error.status === 401 || error.status === 403)
        ? "Sunbeam quick mode is active (Gemini key isn’t accepted right now)."
        : "Sunbeam quick mode is active (AI temporarily unreachable).";
    return buildFallbackResponse(request, reason);
  }
}
