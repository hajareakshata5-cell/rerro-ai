import type { SupportedLanguageCode } from "./incident-schema";
import { createHash } from "node:crypto";

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

interface RateLimiterOptions {
  limit?: number;
  windowMs?: number;
  maxClients?: number;
}

interface HybridRateLimiterOptions extends RateLimiterOptions {
  redisUrl?: string;
  redisToken?: string;
  fetcher?: typeof fetch;
}

const FALLBACK_LIMIT = 5;
const FALLBACK_WINDOW_MS = 60_000;

const UPSTASH_SLIDING_WINDOW_SCRIPT = `
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local windowMs = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local requestId = ARGV[4]

redis.call("ZREMRANGEBYSCORE", key, "-inf", now - windowMs)
local count = redis.call("ZCARD", key)
if count >= limit then
  local oldest = redis.call("ZRANGE", key, 0, 0, "WITHSCORES")
  local retryAfterMs = windowMs
  if oldest[2] then
    retryAfterMs = math.max(1, tonumber(oldest[2]) + windowMs - now)
  end
  return {0, math.ceil(retryAfterMs / 1000)}
end

redis.call("ZADD", key, now, requestId)
redis.call("PEXPIRE", key, windowMs)
return {1, 0}
`;

function hashClientId(clientId: string): string {
  return createHash("sha256").update(clientId).digest("hex").slice(0, 16);
}

function logRateLimitEvent(
  clientId: string,
  decision: RateLimitDecision,
  source: "upstash" | "in-memory" | "fallback",
): void {
  if (!decision.allowed) {
    console.warn("Rate limit blocked", {
      clientId: hashClientId(clientId),
      status: 429,
      timestamp: new Date().toISOString(),
      source,
      retryAfterSeconds: decision.retryAfterSeconds,
    });
  }
}

export function createRateLimiter({
  limit = 15,
  windowMs = 60_000,
  maxClients = 25_000,
}: RateLimiterOptions = {}) {
  interface ClientState {
    count: number;
    expiresAt: number;
  }

  const requestsByClient = new Map<string, ClientState>();

  return {
    consume(clientId: string, now = Date.now()): RateLimitDecision {
      const state = requestsByClient.get(clientId);

      // O(1) per-key expiry: reset window when expired
      if (!state || now >= state.expiresAt) {
        // When map is full and this is a new client, prune expired entries first
        if (!requestsByClient.has(clientId) && requestsByClient.size >= maxClients) {
          for (const [existingId, existingState] of requestsByClient) {
            if (now >= existingState.expiresAt) {
              requestsByClient.delete(existingId);
            }
          }
          if (!requestsByClient.has(clientId) && requestsByClient.size >= maxClients) {
            return {
              allowed: false,
              retryAfterSeconds: Math.max(1, Math.ceil(windowMs / 1000)),
            };
          }
        }
        requestsByClient.set(clientId, { count: 1, expiresAt: now + windowMs });
        return { allowed: true, retryAfterSeconds: 0 };
      }

      if (state.count >= limit) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((state.expiresAt - now) / 1000),
        );
        logRateLimitEvent(clientId, { allowed: false, retryAfterSeconds }, "in-memory");
        return { allowed: false, retryAfterSeconds };
      }

      state.count += 1;
      requestsByClient.set(clientId, state);
      return { allowed: true, retryAfterSeconds: 0 };
    },

    size(): number {
      return requestsByClient.size;
    },
  };
}

async function consumeUpstashRateLimit(
  url: string,
  token: string,
  clientId: string,
  limit: number,
  windowMs: number,
  now: number,
  fetcher: typeof fetch,
): Promise<RateLimitDecision> {
  const requestId = globalThis.crypto?.randomUUID?.() ??
    `${now}:${Math.random().toString(36).slice(2)}`;
  const response = await fetcher(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(2_000),
    body: JSON.stringify([
      "EVAL",
      UPSTASH_SLIDING_WINDOW_SCRIPT,
      "1",
      `rerro:rate-limit:${encodeURIComponent(clientId)}`,
      String(limit),
      String(windowMs),
      String(now),
      requestId,
    ]),
  });

  if (!response.ok) {
    throw new Error(`Upstash rate-limit request failed (${response.status}).`);
  }

  const payload: unknown = await response.json();
  if (typeof payload !== "object" || payload === null) {
    throw new Error("Upstash returned an invalid rate-limit response.");
  }
  if ("error" in payload && typeof payload.error === "string") {
    throw new Error("Upstash rejected the rate-limit request.");
  }
  if (!("result" in payload) || !Array.isArray(payload.result)) {
    throw new Error("Upstash returned an invalid rate-limit result.");
  }

  const allowed = Number(payload.result[0]);
  const retryAfterSeconds = Number(payload.result[1]);
  if (
    (allowed !== 0 && allowed !== 1) ||
    !Number.isFinite(retryAfterSeconds)
  ) {
    throw new Error("Upstash returned an invalid rate-limit decision.");
  }

  return {
    allowed: allowed === 1,
    retryAfterSeconds:
      allowed === 1 ? 0 : Math.max(1, Math.ceil(retryAfterSeconds)),
  };
}

export function createHybridRateLimiter(
  options: HybridRateLimiterOptions = {},
) {
  const fallback = createRateLimiter(options);
  const redisUrl =
    options.redisUrl ?? process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken =
    options.redisToken ?? process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (Boolean(redisUrl) !== Boolean(redisToken)) {
    throw new Error(
      "Both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required.",
    );
  }

  if (!redisUrl || !redisToken) {
    return {
      async consume(clientId: string, now = Date.now()): Promise<RateLimitDecision> {
        return fallback.consume(clientId, now);
      },
    };
  }

  const fetcher =
    options.fetcher ??
    ((input: RequestInfo | URL, init?: RequestInit) =>
      globalThis.fetch(input, init));

  const tighterFallback = createRateLimiter({
    limit: Math.min(options.limit ?? 15, FALLBACK_LIMIT),
    windowMs: FALLBACK_WINDOW_MS,
  });
  let fallbackLogged = false;

  return {
    async consume(
      clientId: string,
      now = Date.now(),
    ): Promise<RateLimitDecision> {
      try {
        return await consumeUpstashRateLimit(
          redisUrl,
          redisToken,
          clientId,
          options.limit ?? 15,
          options.windowMs ?? 60_000,
          now,
          fetcher,
        );
      } catch (error) {
        if (!fallbackLogged) {
          console.warn(
            "Upstash rate limiting failed; degrading to tighter in-memory limit.",
            {
              provider: "upstash",
              fallback: "in-memory",
              reason:
                error instanceof Error && error.name === "TimeoutError"
                  ? "timeout"
                  : "redis-error",
            },
          );
          fallbackLogged = true;
        }
        const decision = tighterFallback.consume(clientId, now);
        return decision;
      }
    },
  };
}

export function shouldTrustProxyHeaders(): boolean {
  return (
    process.env.TRUST_PROXY_HEADERS === "1" ||
    process.env.VERCEL === "1"
  );
}

const localizedRateLimitMessages: Record<SupportedLanguageCode, string> = {
  "mr-IN": "खूप विनंत्या आल्या आहेत. कृपया {seconds} सेकंदांनी पुन्हा प्रयत्न करा.",
  "hi-IN": "बहुत अधिक अनुरोध आए हैं। कृपया {seconds} सेकंड बाद फिर प्रयास करें।",
  "kn-IN": "ಹೆಚ್ಚಿನ ವಿನಂತಿಗಳು ಬಂದಿವೆ. ದಯವಿಟ್ಟು {seconds} ಸೆಕೆಂಡುಗಳ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
  "en-US": "Too many requests. Please try again in {seconds} seconds.",
};

export function getRateLimitMessage(
  languageCode: SupportedLanguageCode,
  retryAfterSeconds = 60,
): string {
  return localizedRateLimitMessages[languageCode].replace(
    "{seconds}",
    String(retryAfterSeconds),
  );
}
