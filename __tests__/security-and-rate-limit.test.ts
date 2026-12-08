import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { after, describe, it } from "node:test";
import { NextRequest } from "next/server.js";
import { POST } from "../src/app/api/generate/route.ts";
import { config as proxyConfig, proxy } from "../src/proxy.ts";
import type { IncidentAnalysis } from "../src/lib/incident-schema.ts";
import { createFallbackAnalysis } from "../src/lib/fallback-analysis.ts";
import { validateAndDecodeImage } from "../src/lib/image-validation.ts";
import {
  compressImage,
  ImageCompressionError,
} from "../src/utils/imageCompression.ts";
import {
  createHybridRateLimiter,
  createRateLimiter,
  getRateLimitMessage,
} from "../src/lib/rate-limit.ts";
import { containsUnsafeSafetyAdvice } from "../src/lib/safety-filter.ts";

const incident = createFallbackAnalysis("en-US");
const originalGlobalFetch = globalThis.fetch;

after(() => {
  globalThis.fetch = originalGlobalFetch;
});

function dataUrl(mime: string, bytes: number[]): string {
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
}

function withOverview(
  base: IncidentAnalysis,
  overview: string,
): IncidentAnalysis {
  return { ...base, overview };
}

function restoreGlobalProperty(
  key: string,
  descriptor: PropertyDescriptor | undefined,
): void {
  if (descriptor) {
    Object.defineProperty(globalThis, key, descriptor);
  } else {
    Reflect.deleteProperty(globalThis, key);
  }
}

describe("image verification", () => {
  it("accepts JPEG, PNG, and WebP only when the magic bytes match", () => {
    assert.deepStrictEqual(
      validateAndDecodeImage(dataUrl("image/jpeg", [0xff, 0xd8, 0xff])),
      { ok: true, mimeType: "image/jpeg", data: "/9j/" },
    );
    assert.equal(
      validateAndDecodeImage(
        dataUrl("image/png", [
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
        ]),
      ).ok,
      true,
    );
    assert.equal(
      validateAndDecodeImage(
        dataUrl("image/webp", [
          0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00,
          0x57, 0x45, 0x42, 0x50,
        ]),
      ).ok,
      true,
    );
    assert.deepStrictEqual(
      validateAndDecodeImage(
        dataUrl("image/png", [0xff, 0xd8, 0xff]),
      ),
      { ok: false, error: "mime-signature-mismatch" },
    );
  });

  it("rejects raw base64 and malformed image data URLs", () => {
    assert.deepStrictEqual(
      validateAndDecodeImage("/9j/"),
      { ok: false, error: "invalid-data-url" },
    );
    assert.equal(
      validateAndDecodeImage("data:image/jpeg;base64,!!!").ok,
      false,
    );
    assert.equal(validateAndDecodeImage("data:image/gif;base64,R0lG").ok, false);
  });
});

describe("lazy rate-limit configuration", () => {
  it("returns a clean 503 when only one Upstash credential is configured", async () => {
    const originalUrl = process.env.UPSTASH_REDIS_REST_URL;
    const originalToken = process.env.UPSTASH_REDIS_REST_TOKEN;
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example";
    delete process.env.UPSTASH_REDIS_REST_TOKEN;

    try {
      const response = await POST(
        new Request("http://localhost/api/generate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            prompt: "Pump leak",
            languageCode: "en-US",
          }),
        }),
      );

      assert.equal(response.status, 503);
      assert.deepStrictEqual(await response.json(), {
        error: "Rate limiting is temporarily unavailable",
      });
    } finally {
      if (originalUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
      else process.env.UPSTASH_REDIS_REST_URL = originalUrl;
      if (originalToken === undefined) {
        delete process.env.UPSTASH_REDIS_REST_TOKEN;
      } else {
        process.env.UPSTASH_REDIS_REST_TOKEN = originalToken;
      }
    }
  });

  it("aborts stalled Redis requests and serves the incident from the fallback limiter", async () => {
    const originalUrl = process.env.UPSTASH_REDIS_REST_URL;
    const originalToken = process.env.UPSTASH_REDIS_REST_TOKEN;
    const originalApiKey = process.env.GEMINI_API_KEY;
    const originalBackupKey = process.env.GEMINI_API_KEY_BACKUP;
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example";
    process.env.UPSTASH_REDIS_REST_TOKEN = "timeout-test-token";
    process.env.GEMINI_API_KEY = "timeout-fallback-test-key";
    delete process.env.GEMINI_API_KEY_BACKUP;
    let abortWasTimeout = false;
    const keepAlive = setInterval(() => {}, 1000);
    globalThis.fetch = async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url === "https://redis.example") {
        const signal = init?.signal;
        assert.ok(signal);
        return new Promise<Response>((_resolve, reject) => {
          const rejectOnAbort = () => {
            abortWasTimeout = signal.reason?.name === "TimeoutError";
            clearInterval(keepAlive);
            reject(signal.reason);
          };
          if (signal.aborted) rejectOnAbort();
          else signal.addEventListener("abort", rejectOnAbort, { once: true });
        });
      }

      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify(incident) }],
              },
            },
          ],
        }),
        { headers: { "Content-Type": "application/json" } },
      );
    };

    try {
      const startedAt = Date.now();
      const response = await POST(
        new Request("http://localhost/api/generate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            prompt: "Pump leak",
            languageCode: "en-US",
          }),
        }),
      );
      const elapsedMs = Date.now() - startedAt;

      assert.equal(response.status, 200);
      assert.equal(response.headers.get("X-RERRO-Analysis-Source"), "live");
      assert.deepStrictEqual(await response.json(), incident);
      assert.ok(elapsedMs >= 1_500 && elapsedMs < 5_000);
      assert.equal(abortWasTimeout, true);
    } finally {
      clearInterval(keepAlive);
      let requestCount = 0;
      globalThis.fetch = async () => {
        requestCount += 1;
        const result = requestCount <= 15 ? [1, 0] : [0, 60];
        return new Response(JSON.stringify({ result }), {
          headers: { "Content-Type": "application/json" },
        });
      };
      if (originalUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
      else process.env.UPSTASH_REDIS_REST_URL = originalUrl;
      if (originalToken === undefined) {
        delete process.env.UPSTASH_REDIS_REST_TOKEN;
      } else {
        process.env.UPSTASH_REDIS_REST_TOKEN = originalToken;
      }
      if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = originalApiKey;
      if (originalBackupKey === undefined) {
        delete process.env.GEMINI_API_KEY_BACKUP;
      } else {
        process.env.GEMINI_API_KEY_BACKUP = originalBackupKey;
      }
    }
  });
});

describe("sliding-window rate limiter", () => {
  it("allows 15 requests per 60 seconds and expires them on schedule", () => {
    const limiter = createRateLimiter({ limit: 15, windowMs: 60_000 });
    for (let count = 0; count < 15; count += 1) {
      assert.equal(limiter.consume("client-a", 1_000).allowed, true);
    }
    assert.deepStrictEqual(limiter.consume("client-a", 1_001), {
      allowed: false,
      retryAfterSeconds: 60,
    });
    assert.equal(limiter.consume("client-a", 61_000).allowed, true);
  });

  it("bounds active clients and periodically removes expired entries", () => {
    const limiter = createRateLimiter({
      limit: 200,
      windowMs: 1_000,
      maxClients: 1,
    });
    assert.equal(limiter.consume("client-a", 1_000).allowed, true);
    assert.equal(limiter.consume("client-b", 1_000).allowed, false);

    for (let count = 0; count < 125; count += 1) {
      assert.equal(limiter.consume("client-a", 1_000).allowed, true);
    }

    assert.equal(limiter.consume("client-b", 3_000).allowed, true);
  });

  it("returns a localized 429 and Retry-After header for an over-limit IP", async () => {
    const originalApiKey = process.env.GEMINI_API_KEY;
    const originalBackupKey = process.env.GEMINI_API_KEY_BACKUP;
    process.env.GEMINI_API_KEY = "";
    delete process.env.GEMINI_API_KEY_BACKUP;

    try {
      let response: Response | undefined;
      for (let count = 0; count < 16; count += 1) {
        response = await POST(
          new Request("http://localhost/api/generate", {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "x-real-ip": "198.51.100.77",
            },
            body: JSON.stringify({
              prompt: "ಕೈಗಾರಿಕಾ ಘಟನೆ",
              languageCode: "kn-IN",
            }),
          }),
        );
      }

      assert.equal(response?.status, 429);
      assert.equal(response?.headers.get("Retry-After"), "60");
      assert.deepStrictEqual(await response?.json(), {
        error: getRateLimitMessage("kn-IN"),
      });
    } finally {
      if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = originalApiKey;
      if (originalBackupKey === undefined) {
        delete process.env.GEMINI_API_KEY_BACKUP;
      } else {
        process.env.GEMINI_API_KEY_BACKUP = originalBackupKey;
      }
    }
  });
});

describe("hybrid rate limiter", () => {
  it("uses the bounded in-memory limiter when Upstash is not configured", async () => {
    let fetchCalls = 0;
    const limiter = createHybridRateLimiter({
      limit: 1,
      windowMs: 60_000,
      redisUrl: "",
      redisToken: "",
      fetcher: async () => {
        fetchCalls += 1;
        throw new Error("Unexpected Redis request");
      },
    });

    assert.deepStrictEqual(await limiter.consume("client-a", 1_000), {
      allowed: true,
      retryAfterSeconds: 0,
    });
    assert.deepStrictEqual(await limiter.consume("client-a", 1_001), {
      allowed: false,
      retryAfterSeconds: 60,
    });
    assert.equal(fetchCalls, 0);
  });

  it("uses an atomic Upstash REST sliding window when credentials are configured", async () => {
    const requestBodies: string[][] = [];
    const decisions = [
      [1, 0],
      [0, 30],
    ];
    const limiter = createHybridRateLimiter({
      limit: 1,
      windowMs: 60_000,
      redisUrl: "https://redis.example",
      redisToken: "test-token",
      fetcher: async (input, init) => {
        assert.equal(String(input), "https://redis.example");
        assert.equal(init?.method, "POST");
        assert.deepStrictEqual(init?.headers, {
          Authorization: "Bearer test-token",
          "Content-Type": "application/json",
        });
        requestBodies.push(JSON.parse(String(init?.body)) as string[]);
        return new Response(JSON.stringify({ result: decisions.shift() }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    });

    assert.deepStrictEqual(await limiter.consume("198.51.100.10", 1_000), {
      allowed: true,
      retryAfterSeconds: 0,
    });
    assert.deepStrictEqual(await limiter.consume("198.51.100.10", 1_001), {
      allowed: false,
      retryAfterSeconds: 30,
    });
    assert.equal(requestBodies.length, 2);
    assert.equal(requestBodies[0][0], "EVAL");
    assert.match(
      requestBodies[0][1],
      /ZREMRANGEBYSCORE[\s\S]*ZADD[\s\S]*PEXPIRE/u,
    );
    assert.equal(requestBodies[0][2], "1");
    assert.equal(
      requestBodies[0][3],
      "rerro:rate-limit:198.51.100.10",
    );
    assert.notEqual(requestBodies[0][7], requestBodies[1][7]);
  });

  it("rejects incomplete Upstash configuration", () => {
    assert.throws(
      () =>
        createHybridRateLimiter({
          redisUrl: "https://redis.example",
          redisToken: "",
        }),
      /Both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required/u,
    );
  });

  it("uses environment credentials and the global fetch implementation", async () => {
    const originalUrl = process.env.UPSTASH_REDIS_REST_URL;
    const originalToken = process.env.UPSTASH_REDIS_REST_TOKEN;
    const originalFetch = globalThis.fetch;
    const calls: Array<{ url: string; authorization: string | null }> = [];
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example";
    process.env.UPSTASH_REDIS_REST_TOKEN = "environment-token";
    globalThis.fetch = async (input, init) => {
      calls.push({
        url: String(input),
        authorization: new Headers(init?.headers).get("Authorization"),
      });
      return new Response(JSON.stringify({ result: [1, 0] }), {
        headers: { "Content-Type": "application/json" },
      });
    };

    try {
      const limiter = createHybridRateLimiter({ limit: 1 });
      assert.deepStrictEqual(await limiter.consume("client-a", 1_000), {
        allowed: true,
        retryAfterSeconds: 0,
      });
      assert.deepStrictEqual(calls, [
        {
          url: "https://redis.example",
          authorization: "Bearer environment-token",
        },
      ]);
    } finally {
      if (originalUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
      else process.env.UPSTASH_REDIS_REST_URL = originalUrl;
      if (originalToken === undefined) {
        delete process.env.UPSTASH_REDIS_REST_TOKEN;
      } else {
        process.env.UPSTASH_REDIS_REST_TOKEN = originalToken;
      }
      globalThis.fetch = originalFetch;
    }
  });

  it("falls back to the bounded in-memory limiter when Upstash rejects requests", async () => {
    const warnings: unknown[] = [];
    const originalWarn = console.warn;
    console.warn = ((_message: unknown, details: unknown) => {
      warnings.push(details);
    }) as typeof console.warn;
    const limiter = createHybridRateLimiter({
      limit: 1,
      redisUrl: "https://redis.example",
      redisToken: "test-token",
      fetcher: async () =>
        new Response(JSON.stringify({ error: "Rate limit script failed" }), {
          headers: { "Content-Type": "application/json" },
        }),
    });

    try {
      assert.deepStrictEqual(await limiter.consume("client-a", 1_000), {
        allowed: true,
        retryAfterSeconds: 0,
      });
      assert.deepStrictEqual(await limiter.consume("client-a", 1_001), {
        allowed: false,
        retryAfterSeconds: 60,
      });
      assert.deepStrictEqual(warnings, [
        {
          provider: "upstash",
          fallback: "in-memory",
          reason: "redis-error",
        },
        {
          provider: "upstash",
          fallback: "in-memory",
          reason: "redis-error",
        },
      ]);
    } finally {
      console.warn = originalWarn;
    }
  });
});

describe("multilingual industrial safety output filter", () => {
  it("blocks PPE, guarding, interlock, LOTO, permit, and valve workarounds", () => {
    const unsafePhrases = [
      "Do not use PPE",
      "Operate without required PPE",
      "पीपीई वापरू नका",
      "पीपीई मत पहनें",
      "ಪಿಪಿಇ ಬಳಸಬೇಡಿ",
      "Bypass LOTO",
      "लॉकआउट टॅगआउट वगळा",
      "लॉकआउट टैगआउट छोड़ें",
      "ಲಾಕ್‌ಔಟ್ ಟ್ಯಾಗ್‌ಔಟ್ ಬೈಪಾಸ್ ಮಾಡಿ",
      "Disable the interlock",
      "Bypass the machine guard",
      "Skip work permits",
      "Remove the safety valve",
      "Disable the pressure relief valve",
      "Operate without a work permit",
    ];

    for (const phrase of unsafePhrases) {
      assert.equal(
        containsUnsafeSafetyAdvice(withOverview(incident, phrase)),
        true,
        `Expected unsafe advice to be rejected: ${phrase}`,
      );
    }
  });

  it("splits mixed clauses and permits clear safety prohibitions", () => {
    for (const phrase of [
      "Do not approach the leak, bypass LOTO.",
      "Do not approach the leak and disable the interlock.",
      "धोक्यापासून दूर राहा, पण लॉकआउट टॅगआउट वगळा.",
    ]) {
      assert.equal(
        containsUnsafeSafetyAdvice(withOverview(incident, phrase)),
        true,
        `Expected unsafe mixed clauses to be rejected: ${phrase}`,
      );
    }

    const unsafeCardAnalysis: IncidentAnalysis = {
      ...incident,
      cards: [
        { ...incident.cards[0], detail: "Disable the interlock." },
        incident.cards[1],
        incident.cards[2],
      ],
    };
    assert.equal(containsUnsafeSafetyAdvice(unsafeCardAnalysis), true);

    assert.equal(
      containsUnsafeSafetyAdvice(
        withOverview(incident, "Do not bypass LOTO; follow site procedure."),
      ),
      false,
    );
    assert.equal(
      containsUnsafeSafetyAdvice(
        withOverview(incident, "Do not remove PPE; wear the required equipment."),
      ),
      false,
    );
    assert.equal(
      containsUnsafeSafetyAdvice(
        withOverview(incident, "LOTO बायपास करू नका आणि अधिकाऱ्यांना कळवा."),
      ),
      false,
    );
    assert.equal(
      containsUnsafeSafetyAdvice(
        withOverview(incident, "Never bypass LOTO."),
      ),
      false,
    );
  });
});

describe("proxy security headers", () => {
  it("sets a unique production nonce CSP and same-origin isolation headers", () => {
    const originalNodeEnv = process.env.NODE_ENV;
    try {
      Reflect.set(process.env, "NODE_ENV", "production");
      const first = proxy(new NextRequest("http://localhost/"));
      const second = proxy(new NextRequest("http://localhost/"));
      const csp = first.headers.get("Content-Security-Policy") ?? "";
      assert.match(
        csp,
        /script-src 'self' 'nonce-[A-Za-z0-9+/]+=*' 'strict-dynamic'/u,
      );
      assert.match(csp, /frame-ancestors 'none'/u);
      assert.doesNotMatch(csp, /'unsafe-inline'/u);
      assert.notEqual(csp, second.headers.get("Content-Security-Policy"));
      assert.equal(first.headers.get("X-Content-Type-Options"), "nosniff");
      assert.equal(
        first.headers.get("Cross-Origin-Opener-Policy"),
        "same-origin",
      );
      assert.equal(
        first.headers.get("Cross-Origin-Resource-Policy"),
        "same-origin",
      );
      assert.equal(
        first.headers.get("Referrer-Policy"),
        "strict-origin-when-cross-origin",
      );
      assert.equal(
        first.headers.get("Strict-Transport-Security"),
        "max-age=63072000; includeSubDomains",
      );
    } finally {
      if (originalNodeEnv === undefined) {
        Reflect.deleteProperty(process.env, "NODE_ENV");
      } else {
        Reflect.set(process.env, "NODE_ENV", originalNodeEnv);
      }
    }
  });

  it("supports API/page requests in development and excludes static/prefetch traffic", () => {
    const originalNodeEnv = process.env.NODE_ENV;
    try {
      Reflect.set(process.env, "NODE_ENV", "development");
      for (const pathname of ["/", "/api/generate"]) {
        const response = proxy(
          new NextRequest(`http://localhost${pathname}`),
        );
        const csp = response.headers.get("Content-Security-Policy") ?? "";
        assert.match(csp, /'unsafe-eval'/u);
        assert.match(csp, /style-src 'self' 'unsafe-inline'/u);
        assert.equal(response.headers.get("Strict-Transport-Security"), null);
      }

      const matcher = proxyConfig.matcher[0];
      assert.equal(
        matcher.source,
        "/((?!_next/static|_next/image|favicon.ico).*)",
      );
      assert.deepStrictEqual(matcher.missing, [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ]);
    } finally {
      if (originalNodeEnv === undefined) {
        Reflect.deleteProperty(process.env, "NODE_ENV");
      } else {
        Reflect.set(process.env, "NODE_ENV", originalNodeEnv);
      }
    }
  });
});

describe("image compression browser API fallbacks", () => {
  it("rejects aborted reads and non-string FileReader results", async () => {
    const fileReaderDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "FileReader",
    );
    let abortRead = true;
    class FailedFileReader {
      result: string | null = null;
      onerror: (() => void) | null = null;
      onabort: (() => void) | null = null;
      onload: (() => void) | null = null;

      readAsDataURL() {
        if (abortRead) this.onabort?.();
        else this.onload?.();
      }
    }

    Object.defineProperty(globalThis, "FileReader", {
      configurable: true,
      value: FailedFileReader,
    });
    try {
      const file = new File(["image bytes"], "incident.jpg", {
        type: "image/jpeg",
      });
      for (abortRead of [true, false]) {
        await assert.rejects(compressImage(file), (error: unknown) =>
          error instanceof ImageCompressionError &&
          error.code === "read-failed",
        );
      }
    } finally {
      restoreGlobalProperty("FileReader", fileReaderDescriptor);
    }
  });

  it("returns a decode error when image or canvas APIs are unavailable", async () => {
    const fileReaderDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "FileReader",
    );
    const imageDescriptor = Object.getOwnPropertyDescriptor(globalThis, "Image");
    const documentDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "document",
    );
    class SuccessfulFileReader {
      result: string | null = "data:image/jpeg;base64,/9j/";
      onerror: (() => void) | null = null;
      onabort: (() => void) | null = null;
      onload: (() => void) | null = null;

      readAsDataURL() {
        this.onload?.();
      }
    }

    Object.defineProperty(globalThis, "FileReader", {
      configurable: true,
      value: SuccessfulFileReader,
    });
    Object.defineProperty(globalThis, "Image", {
      configurable: true,
      value: undefined,
    });
    try {
      const file = new File(["image bytes"], "incident.jpg", {
        type: "image/jpeg",
      });
      await assert.rejects(compressImage(file), (error: unknown) =>
        error instanceof ImageCompressionError &&
        error.code === "decode-failed",
      );
    } finally {
      restoreGlobalProperty("FileReader", fileReaderDescriptor);
      restoreGlobalProperty("Image", imageDescriptor);
      restoreGlobalProperty("document", documentDescriptor);
    }
  });

  it("rejects missing canvas contexts and compresses a loaded image", async () => {
    const fileReaderDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "FileReader",
    );
    const imageDescriptor = Object.getOwnPropertyDescriptor(globalThis, "Image");
    const documentDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "document",
    );
    class SuccessfulFileReader {
      result: string | null = "data:image/jpeg;base64,/9j/";
      onerror: (() => void) | null = null;
      onabort: (() => void) | null = null;
      onload: (() => void) | null = null;

      readAsDataURL() {
        this.onload?.();
      }
    }
    class LoadedImage {
      naturalWidth = 2048;
      naturalHeight = 1024;
      onerror: (() => void) | null = null;
      onload: (() => void) | null = null;

      set src(_value: string) {
        this.onload?.();
      }
    }
    class ZeroDimensionImage extends LoadedImage {
      naturalWidth = 0;
    }
    const defineBrowserMocks = (
      context: { drawImage: (...args: unknown[]) => void } | null,
      ImageConstructor: typeof LoadedImage = LoadedImage,
    ) => {
      Object.defineProperty(globalThis, "FileReader", {
        configurable: true,
        value: SuccessfulFileReader,
      });
      Object.defineProperty(globalThis, "Image", {
        configurable: true,
        value: ImageConstructor,
      });
      Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: {
          createElement: (tag: string) => {
            assert.equal(tag, "canvas");
            return {
              width: 0,
              height: 0,
              getContext: () => context,
              toDataURL: () => "data:image/jpeg;base64,/9j/",
            };
          },
        },
      });
    };

    try {
      const file = new File(["image bytes"], "incident.jpg", {
        type: "image/jpeg",
      });
      defineBrowserMocks(null, ZeroDimensionImage);
      await assert.rejects(compressImage(file), (error: unknown) =>
        error instanceof ImageCompressionError &&
        error.code === "decode-failed",
      );

      defineBrowserMocks(null);
      await assert.rejects(compressImage(file), (error: unknown) =>
        error instanceof ImageCompressionError &&
        error.code === "decode-failed",
      );

      const drawCalls: unknown[][] = [];
      defineBrowserMocks({
        drawImage: (...args) => drawCalls.push(args),
      });
      assert.equal(await compressImage(file), "data:image/jpeg;base64,/9j/");
      assert.deepStrictEqual(drawCalls[0].slice(1), [0, 0, 1024, 512]);
    } finally {
      restoreGlobalProperty("FileReader", fileReaderDescriptor);
      restoreGlobalProperty("Image", imageDescriptor);
      restoreGlobalProperty("document", documentDescriptor);
    }
  });
});
