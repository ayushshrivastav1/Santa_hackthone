/**
 * Lightweight in-memory sliding-window rate limiter per client key (e.g. IP).
 * Note: on serverless platforms (Vercel), state is per warm instance—still useful
 * to cap bursts from a single caller and protect API credits.
 */
interface Bucket {
  timestamps: number[];
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
  ) {}

  allow(key: string, nowMs = Date.now()): boolean {
    const bucket = this.buckets.get(key) ?? { timestamps: [] };
    const cutoff = nowMs - this.windowMs;
    bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

    if (bucket.timestamps.length >= this.maxRequests) {
      this.buckets.set(key, bucket);
      return false;
    }

    bucket.timestamps.push(nowMs);
    this.buckets.set(key, bucket);

    // Opportunistic cleanup to keep memory bounded.
    if (this.buckets.size > 500) {
      for (const [k, b] of this.buckets.entries()) {
        if (b.timestamps.every((ts) => ts <= cutoff)) {
          this.buckets.delete(k);
        }
      }
    }

    return true;
  }
}

export function extractClientKey(headers: Headers | undefined): string {
  if (!headers) return "unknown";
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return headers.get("x-real-ip")?.trim() || "unknown";
}
