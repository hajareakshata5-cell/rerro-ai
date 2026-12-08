import type { SupportedLanguageCode } from "./incident-schema";

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

interface RateLimiterOptions {
  limit?: number;
  windowMs?: number;
  maxClients?: number;
}

export function createRateLimiter({
  limit = 15,
  windowMs = 60_000,
  maxClients = 25_000,
}: RateLimiterOptions = {}) {
  const requestsByClient = new Map<string, number[]>();
  let requestCount = 0;

  const pruneExpiredClients = (now: number) => {
    for (const [clientId, timestamps] of requestsByClient) {
      const active = timestamps.filter((timestamp) => timestamp > now - windowMs);
      if (active.length) requestsByClient.set(clientId, active);
      else requestsByClient.delete(clientId);
    }
  };

  return {
    consume(clientId: string, now = Date.now()): RateLimitDecision {
      requestCount += 1;
      if (requestCount % 128 === 0) pruneExpiredClients(now);

      const active = (requestsByClient.get(clientId) ?? []).filter(
        (timestamp) => timestamp > now - windowMs,
      );
      if (active.length >= limit) {
        requestsByClient.set(clientId, active);
        return {
          allowed: false,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((active[0] + windowMs - now) / 1000),
          ),
        };
      }

      if (!requestsByClient.has(clientId) && requestsByClient.size >= maxClients) {
        pruneExpiredClients(now);
        if (requestsByClient.size >= maxClients) {
          return {
            allowed: false,
            retryAfterSeconds: Math.max(1, Math.ceil(windowMs / 1000)),
          };
        }
      }

      active.push(now);
      requestsByClient.set(clientId, active);
      return { allowed: true, retryAfterSeconds: 0 };
    },
  };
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
