import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { describe, it } from "node:test";
import { NextRequest } from "next/server.js";
import { POST } from "../src/app/api/generate/route.ts";
import { proxy } from "../src/proxy.ts";
import type { IncidentAnalysis } from "../src/lib/incident-schema.ts";
import { createFallbackAnalysis } from "../src/lib/fallback-analysis.ts";
import { validateAndDecodeImage } from "../src/lib/image-validation.ts";
import {
  createRateLimiter,
  getRateLimitMessage,
} from "../src/lib/rate-limit.ts";
import { containsUnsafeSafetyAdvice } from "../src/lib/safety-filter.ts";

const incident = createFallbackAnalysis("en-US");

function dataUrl(mime: string, bytes: number[]): string {
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
}

function withOverview(
  base: IncidentAnalysis,
  overview: string,
): IncidentAnalysis {
  return { ...base, overview };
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
});
