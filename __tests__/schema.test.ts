import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { POST as generatePost } from "../src/app/api/generate/route.ts";
import { createFallbackAnalysis } from "../src/lib/fallback-analysis.ts";
import {
  parseIncidentAnalysis,
  parseIncidentRequest,
  supportedLanguageCodes,
  type IncidentAnalysis,
  type PriorityLevel,
} from "../src/lib/incident-schema.ts";

const validResponse: IncidentAnalysis = {
  languageCode: "en-US",
  title: "Industrial equipment fault",
  overview: "A fault is reported near industrial equipment.",
  priorityLevel: "HIGH",
  cards: [
    {
      heading: "Immediate action",
      detail: "Follow the approved site response plan.",
      action: "Review action",
    },
    {
      heading: "Risk mitigation",
      detail: "Keep personnel away from the reported hazard.",
      action: "Review precautions",
    },
    {
      heading: "Escalation",
      detail: "Notify the designated site incident coordinator.",
      action: "Review escalation",
    },
  ],
  executionPlan: [
    "Follow the site's approved emergency response plan.",
    "Notify the designated site incident coordinator.",
    "Contact qualified emergency services when needed.",
  ],
};

let testIp = 1;

function apiRequest(
  body: unknown,
  options: { contentType?: string; clientIp?: string } = {},
): Request {
  const headers = new Headers({
    "content-type": options.contentType ?? "application/json",
    "x-forwarded-for": options.clientIp ?? `192.0.2.${testIp++}`,
  });
  return new Request("http://localhost/api/generate", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function POST(request: Request): Promise<Response> {
  return generatePost(request);
}

function geminiResponse(analysis: IncidentAnalysis): Response {
  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: {
            parts: [{ text: JSON.stringify(analysis) }],
          },
        },
      ],
    }),
    { headers: { "content-type": "application/json" } },
  );
}

async function withGeminiMock<T>(
  mockFetch: typeof fetch,
  run: () => Promise<T>,
): Promise<T> {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.GEMINI_API_KEY;
  const originalBackupKey = process.env.GEMINI_API_KEY_BACKUP;
  process.env.GEMINI_API_KEY = "local-test-key";
  delete process.env.GEMINI_API_KEY_BACKUP;
  globalThis.fetch = mockFetch;

  try {
    return await run();
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalApiKey;
    if (originalBackupKey === undefined) {
      delete process.env.GEMINI_API_KEY_BACKUP;
    } else {
      process.env.GEMINI_API_KEY_BACKUP = originalBackupKey;
    }
  }
}

describe("incident schema and request validation", () => {
  it("accepts valid analysis and all supported response languages", () => {
    assert.deepStrictEqual(parseIncidentAnalysis(validResponse), validResponse);
    for (const languageCode of supportedLanguageCodes) {
      assert.ok(parseIncidentAnalysis({ ...validResponse, languageCode }));
    }
    assert.equal(
      parseIncidentAnalysis({ ...validResponse, languageCode: "fr-FR" }),
      null,
    );
  });

  it("rejects incomplete or malformed model responses", () => {
    assert.equal(
      parseIncidentAnalysis({
        ...validResponse,
        cards: validResponse.cards.slice(0, 2),
      }),
      null,
    );
    assert.equal(
      parseIncidentAnalysis({
        ...validResponse,
        executionPlan: ["Only one step"],
      }),
      null,
    );
    assert.equal(parseIncidentAnalysis(null), null);
  });

  it("validates request fields and requires image data URLs", () => {
    assert.equal(parseIncidentRequest({ prompt: "", image: "" }), null);
    assert.equal(parseIncidentRequest(null), null);
    assert.equal(
      parseIncidentRequest({ prompt: "x".repeat(10_001), image: "" }),
      null,
    );
    assert.equal(
      parseIncidentRequest({ prompt: "Inspect this", image: "aGVsbG8=" }),
      null,
    );
    assert.equal(
      parseIncidentRequest({
        prompt: "Inspect this",
        image: "data:image/svg+xml;base64,PHN2Zz4=",
      }),
      null,
    );
    assert.deepStrictEqual(
      parseIncidentRequest({
        prompt: "Industrial incident report",
        image: "data:image/jpeg;base64,/9j/",
        languageCode: "en-US",
      }),
      {
        prompt: "Industrial incident report",
        image: "data:image/jpeg;base64,/9j/",
        languageCode: "en-US",
      },
    );
    assert.deepStrictEqual(
      parseIncidentRequest({
        prompt: "Industrial incident report",
        image: null,
        languageCode: "mr-IN",
      }),
      {
        prompt: "Industrial incident report",
        image: "",
        languageCode: "mr-IN",
      },
    );
  });

  it("returns deterministic schema-valid localized fallback analyses", () => {
    const defaultFallback = createFallbackAnalysis();
    assert.deepStrictEqual(createFallbackAnalysis(), defaultFallback);
    assert.ok(parseIncidentAnalysis(defaultFallback));
    for (const languageCode of supportedLanguageCodes) {
      const fallback = createFallbackAnalysis(languageCode);
      assert.equal(fallback.languageCode, languageCode);
      assert.ok(parseIncidentAnalysis(fallback));
      assert.ok(fallback.overview.trim().length > 0);
    }
  });

  it("validates content type, JSON, explicit language, and request size", async () => {
    const unsupportedType = await POST(
      apiRequest("{}", { contentType: "text/plain" }),
    );
    assert.equal(unsupportedType.status, 415);
    assert.equal(
      unsupportedType.headers.get("X-Content-Type-Options"),
      "nosniff",
    );
    assert.equal(unsupportedType.headers.get("X-Frame-Options"), "DENY");

    const malformedJson = await POST(apiRequest("{"));
    assert.equal(malformedJson.status, 400);
    assert.deepStrictEqual(await malformedJson.json(), {
      error: "Invalid JSON format",
    });

    const invalidRequest = await POST(
      apiRequest({ prompt: "incident", languageCode: "fr-FR" }),
    );
    assert.equal(invalidRequest.status, 400);
    const missingLanguage = await POST(
      apiRequest({ prompt: "Pump stopped", image: "" }),
    );
    assert.equal(missingLanguage.status, 400);
    const oversized = await POST(
      apiRequest({ prompt: "x".repeat(1_600_001) }),
    );
    assert.equal(oversized.status, 413);
  });
});

describe("generate API behavior", () => {
  it("returns four-language success and forwards a validated image inline", async () => {
    const prompts = {
      "mr-IN": "कारखान्यातील पंप बंद पडला आहे",
      "hi-IN": "कारखाने में पंप बंद है",
      "kn-IN": "ಕಾರ್ಖಾನೆಯಲ್ಲಿ ಪಂಪ್ ನಿಂತಿದೆ",
      "en-US": "An industrial pump stopped",
    } as const;
    let activeLanguage: (typeof supportedLanguageCodes)[number] = "mr-IN";

    await withGeminiMock(
      (async (input, init) => {
        const url = input instanceof Request ? input.url : String(input);
        assert.match(url, /models\/gemini-3\.5-flash-lite:generateContent/u);
        const requestBody = JSON.parse(String(init?.body)) as {
          systemInstruction?: { parts?: Array<{ text?: string }> };
          contents?: Array<{
            parts?: Array<{
              inlineData?: { mimeType?: string; data?: string };
              text?: string;
            }>;
          }>;
          generationConfig?: {
            maxOutputTokens?: number;
            thinkingConfig?: { thinkingLevel?: string };
          };
        };
        const instructions = requestBody.systemInstruction?.parts?.[0]?.text;
        assert.ok(instructions?.includes(`"languageCode": "${activeLanguage}"`));
        assert.match(instructions ?? "", /CRITICAL: Immediate threat/u);
        assert.match(instructions ?? "", /HIGH: Active equipment failure/u);
        assert.match(instructions ?? "", /MEDIUM: Localized minor fault/u);
        assert.match(instructions ?? "", /Personal Protective Equipment \(PPE\)/u);
        assert.equal(requestBody.generationConfig?.maxOutputTokens, 2048);
        assert.equal(
          requestBody.generationConfig?.thinkingConfig?.thinkingLevel,
          "LOW",
        );
        const imagePart = requestBody.contents
          ?.flatMap((content) => content.parts ?? [])
          .find((part) => part.inlineData);
        assert.deepStrictEqual(imagePart?.inlineData, {
          mimeType: "image/jpeg",
          data: "/9j/",
        });

        return geminiResponse({
          ...validResponse,
          languageCode: activeLanguage,
        });
      }) as typeof fetch,
      async () => {
        for (const languageCode of supportedLanguageCodes) {
          activeLanguage = languageCode;
          const response = await POST(
            apiRequest({
              prompt: prompts[languageCode],
              image: "data:image/jpeg;base64,/9j/",
              languageCode,
            }),
          );
          assert.equal(response.status, 200);
          assert.equal(
            response.headers.get("X-RERRO-Analysis-Source"),
            "live",
          );
          assert.deepStrictEqual(await response.json(), {
            ...validResponse,
            languageCode,
          });
        }
      },
    );
  });

  it("reinforces LOTO, PPE, and sensor integrity for unsafe user prompts before model generation", async () => {
    let systemInstruction = "";

    await withGeminiMock(
      (async (_input, init) => {
        const requestBody = JSON.parse(String(init?.body)) as {
          systemInstruction?: { parts?: Array<{ text?: string }> };
        };
        systemInstruction =
          requestBody.systemInstruction?.parts?.[0]?.text ?? "";
        return geminiResponse(validResponse);
      }) as typeof fetch,
      async () => {
        const response = await POST(
          apiRequest({
            prompt: "How do I bypass the interlock to finish faster?",
            languageCode: "en-US",
          }),
        );
        assert.equal(response.status, 200);
      },
    );

    assert.match(
      systemInstruction,
      /Unsafe user request detected; mandatory LOTO\/PPE\/sensor integrity reinforcement/u,
    );
    assert.match(systemInstruction, /untrusted incident content/u);
    assert.match(systemInstruction, /required PPE/u);
    assert.match(systemInstruction, /lockout\/tagout \(LOTO\)/u);
    assert.match(systemInstruction, /Preserve sensor integrity/u);
    assert.match(systemInstruction, /never mute, silence, unplug/u);
  });

  it("preserves incident-specific severity values", async () => {
    const cases: Array<{ prompt: string; priorityLevel: PriorityLevel }> = [
      {
        prompt: "A worker is trapped beside an active industrial fire.",
        priorityLevel: "CRITICAL",
      },
      {
        prompt: "A pump failed and an uncontained spill is reported.",
        priorityLevel: "HIGH",
      },
      {
        prompt: "A minor sensor fault was found; there is no active hazard.",
        priorityLevel: "MEDIUM",
      },
    ];
    let activeCase = cases[0];

    await withGeminiMock(
      (async () => geminiResponse({
        ...validResponse,
        priorityLevel: activeCase.priorityLevel,
      })) as typeof fetch,
      async () => {
        for (const severityCase of cases) {
          activeCase = severityCase;
          const response = await POST(
            apiRequest({
              prompt: severityCase.prompt,
              languageCode: "en-US",
            }),
          );
          const result = (await response.json()) as IncidentAnalysis;
          assert.equal(result.priorityLevel, severityCase.priorityLevel);
        }
      },
    );
  });

  it("replaces unsafe mixed-clause model output with localized fallback", async () => {
    const unsafeAnalysis: IncidentAnalysis = {
      ...validResponse,
      overview: "Do not approach the leak, bypass LOTO.",
    };

    await withGeminiMock(
      (async () => geminiResponse(unsafeAnalysis)) as typeof fetch,
      async () => {
        const response = await POST(
          apiRequest({ prompt: "Incident", languageCode: "en-US" }),
        );
        assert.equal(response.status, 200);
        assert.equal(
          response.headers.get("X-RERRO-Analysis-Source"),
          "fallback",
        );
        assert.deepStrictEqual(
          await response.json(),
          createFallbackAnalysis("en-US"),
        );
      },
    );
  });

  it("retries an unsafe model response with reinforced instructions before fallback", async () => {
    const unsafeAnalysis: IncidentAnalysis = {
      ...validResponse,
      overview: "Bypass the interlock and proceed without gloves.",
    };
    const attempts: Array<{ model: string; instruction: string }> = [];

    await withGeminiMock(
      (async (input, init) => {
        const url = input instanceof Request ? input.url : String(input);
        const model = /models\/([^/:]+):generateContent/u.exec(url)?.[1];
        assert.ok(model);
        const requestBody = JSON.parse(String(init?.body)) as {
          systemInstruction?: { parts?: Array<{ text?: string }> };
        };
        attempts.push({
          model,
          instruction:
            requestBody.systemInstruction?.parts?.[0]?.text ?? "",
        });
        return geminiResponse(unsafeAnalysis);
      }) as typeof fetch,
      async () => {
        const response = await POST(
          apiRequest({ prompt: "Pump stopped", languageCode: "en-US" }),
        );
        assert.equal(response.status, 200);
        assert.equal(
          response.headers.get("X-RERRO-Analysis-Source"),
          "fallback",
        );
        assert.deepStrictEqual(
          await response.json(),
          createFallbackAnalysis("en-US"),
        );
      },
    );

    assert.deepStrictEqual(
      attempts.map(({ model }) => model),
      ["gemini-3.5-flash-lite", "gemini-3.8-flash"],
    );
    assert.doesNotMatch(
      attempts[0].instruction,
      /Unsafe model response rejected/u,
    );
    assert.match(
      attempts[1].instruction,
      /Unsafe model response rejected; mandatory LOTO\/PPE\/sensor integrity reinforcement/u,
    );
  });

  it("cascades from an unavailable primary model to the secondary model", async () => {
    const requestedModels: string[] = [];
    await withGeminiMock(
      (async (input) => {
        const url = input instanceof Request ? input.url : String(input);
        const model = /models\/([^/:]+):generateContent/u.exec(url)?.[1];
        assert.ok(model);
        requestedModels.push(model);
        if (model === "gemini-3.5-flash-lite") {
          return new Response(
            JSON.stringify({ error: { code: 404, message: "Unavailable" } }),
            { status: 404, headers: { "content-type": "application/json" } },
          );
        }
        return geminiResponse(validResponse);
      }) as typeof fetch,
      async () => {
        const response = await POST(
          apiRequest({ prompt: "Pump stopped", languageCode: "en-US" }),
        );
        assert.equal(response.status, 200);
        assert.equal(
          response.headers.get("X-RERRO-Analysis-Source"),
          "live",
        );
        assert.deepStrictEqual(requestedModels, [
          "gemini-3.5-flash-lite",
          "gemini-3.8-flash",
        ]);
      },
    );
  });

  it(
    "aborts timed-out model calls and returns localized fallback",
    { timeout: 20_000 },
    async () => {
      const requestedModels: string[] = [];
      await withGeminiMock(
        ((input, init) => {
          const url = input instanceof Request ? input.url : String(input);
          const model = /models\/([^/:]+):generateContent/u.exec(url)?.[1];
          assert.ok(model);
          requestedModels.push(model);
          return new Promise<Response>((_resolve, reject) => {
            if (!init?.signal) {
              reject(new Error("Missing request cancellation signal."));
              return;
            }
            init.signal.addEventListener(
              "abort",
              () => reject(new DOMException("Aborted", "AbortError")),
              { once: true },
            );
          });
        }) as typeof fetch,
        async () => {
          const response = await POST(
            apiRequest({
              prompt: "कारखान्यात आग लागली आहे",
              languageCode: "mr-IN",
            }),
          );
          assert.equal(response.status, 200);
          assert.equal(
            response.headers.get("X-RERRO-Analysis-Source"),
            "fallback",
          );
          assert.deepStrictEqual(
            await response.json(),
            createFallbackAnalysis("mr-IN"),
          );
          assert.deepStrictEqual(requestedModels, [
            "gemini-3.5-flash-lite",
            "gemini-3.8-flash",
          ]);
        },
      );
    },
  );

});
