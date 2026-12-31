import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";

import { extractClientKey, SlidingWindowRateLimiter } from "@/lib/agent/rate-limit";
import { runSunbeamAgent } from "@/lib/agent/sunbeam.server";
import { AgentRequestSchema, type AgentResponse } from "@/lib/agent/tools";

const sunbeamLimiter = new SlidingWindowRateLimiter(15, 60_000);

export const askSunbeamServerFn = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => AgentRequestSchema.parse(data))
  .handler(async ({ data }): Promise<AgentResponse> => {
    const headers = getRequestHeaders();
    const clientKey = extractClientKey(headers);
    if (!sunbeamLimiter.allow(clientKey)) {
      return {
        source: "fallback",
        reply: "Too many requests right now. Please wait a minute and try again.",
        actions: [],
        pendingBreakdown: null,
        iterations: 0,
      };
    }

    return runSunbeamAgent(data);
  });
