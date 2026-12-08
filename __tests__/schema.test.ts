import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { createFallbackAnalysis } from "../src/lib/fallback-analysis";
import { POST } from "../src/app/api/generate/route";
import { proxy } from "../src/proxy";
import {
  detectLanguageCode,
  parseIncidentAnalysis,
  parseIncidentRequest,
  supportedLanguageCodes,
  type PriorityLevel,
} from "../src/lib/incident-schema";
import nextConfig from "../next.config";

const validResponse = {
  languageCode: "en-US",
  title: "Industrial equipment fire",
  overview: "Smoke is reported near industrial equipment.",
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
    "Step 1: Follow the site's approved emergency response plan",
    "Step 2: Notify the designated site incident coordinator",
    "Step 3: Contact qualified emergency services when needed",
  ],
};

assert.deepStrictEqual(parseIncidentAnalysis(validResponse), validResponse);
console.log("Passed: valid industrial incident responses match the schema.");

for (const languageCode of supportedLanguageCodes) {
  assert.ok(
    parseIncidentAnalysis({ ...validResponse, languageCode }),
    `Expected ${languageCode} to be supported`,
  );
}
assert.equal(
  parseIncidentAnalysis({ ...validResponse, languageCode: "fr-FR" }),
  null,
);
console.log("Passed: supported regional language codes are enforced.");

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
    executionPlan: ["Step 1: Respond"],
  }),
  null,
);
console.log("Passed: incomplete model responses are rejected.");

const fallback = createFallbackAnalysis();
assert.deepStrictEqual(createFallbackAnalysis(), fallback);
assert.ok(parseIncidentAnalysis(fallback));
for (const languageCode of supportedLanguageCodes) {
  const localizedFallback = createFallbackAnalysis(languageCode);
  assert.equal(localizedFallback.languageCode, languageCode);
  assert.equal(localizedFallback.priorityLevel, "HIGH");
  assert.ok(localizedFallback.overview.trim().length > 0);
  assert.ok(parseIncidentAnalysis(localizedFallback));
}
console.log("Passed: deterministic fallback remains schema-valid.");

assert.equal(detectLanguageCode("कारखान्यात आग लागली आहे"), "mr-IN");
assert.equal(detectLanguageCode("कारखाने में आग लगी है"), "hi-IN");
assert.equal(detectLanguageCode("बॉयलरमध्ये आग"), "mr-IN");
assert.equal(detectLanguageCode("बॉयलर में आग"), "hi-IN");
assert.equal(detectLanguageCode("कारखान्याला आग लागली"), "mr-IN");
assert.equal(detectLanguageCode("कारखाने में आग लगी"), "hi-IN");
assert.equal(detectLanguageCode("मध्ये"), "mr-IN");
assert.equal(detectLanguageCode("में"), "hi-IN");
assert.equal(detectLanguageCode("पंप मध्ये आग"), "mr-IN");
assert.equal(detectLanguageCode("पंप में आग"), "hi-IN");
assert.equal(detectLanguageCode("आहे"), "mr-IN");
assert.equal(detectLanguageCode("है"), "hi-IN");
assert.equal(detectLanguageCode("ಕಾರ್ಖಾನೆಯಲ್ಲಿ ಬೆಂಕಿ ಕಾಣಿಸಿಕೊಂಡಿದೆ"), "kn-IN");
assert.equal(detectLanguageCode("Fire at the factory"), "en-US");
assert.equal(
  parseIncidentRequest({ prompt: "कारखान्यात आग लागली आहे" })?.languageCode,
  "mr-IN",
);
assert.match(createFallbackAnalysis("mr-IN").title, /[\u0900-\u097F]/u);
assert.match(createFallbackAnalysis("hi-IN").title, /[\u0900-\u097F]/u);
assert.match(createFallbackAnalysis("kn-IN").title, /[\u0C80-\u0CFF]/u);

assert.deepStrictEqual(
  parseIncidentRequest({
    prompt: "Industrial incident report",
    image: "data:image/jpeg;base64,aGVsbG8=",
  }),
  {
    prompt: "Industrial incident report",
    image: "data:image/jpeg;base64,aGVsbG8=",
    languageCode: "en-US",
  },
);
assert.deepStrictEqual(
  parseIncidentRequest({
    prompt: "Industrial incident report",
    image: "",
  }),
  {
    prompt: "Industrial incident report",
    image: "",
    languageCode: "en-US",
  },
);
assert.deepStrictEqual(
  parseIncidentRequest({
    prompt: "कारखान्यात आग लागली आहे",
    image: null,
    languageCode: "mr-IN",
  }),
  {
    prompt: "कारखान्यात आग लागली आहे",
    image: "",
    languageCode: "mr-IN",
  },
);
assert.equal(parseIncidentRequest({ prompt: "", image: "" }), null);
assert.equal(parseIncidentRequest(null), null);
assert.equal(parseIncidentRequest(["industrial incident"]), null);
assert.equal(
  parseIncidentRequest({ prompt: "x".repeat(10_001), image: "" }),
  null,
);
assert.equal(
  parseIncidentRequest({ prompt: "Inspect this", image: "not-base64" }),
  null,
);
assert.equal(
  parseIncidentRequest({
    prompt: "Inspect this",
    image: "data:image/svg+xml;base64,PHN2Zz4=",
  }),
  null,
);
assert.equal(parseIncidentRequest({ prompt: 42, image: "" }), null);
assert.equal(
  parseIncidentRequest({ prompt: "Incident report", languageCode: "fr-FR" }),
  null,
);
console.log("Passed: API input fields and image types are validated.");

async function verifyRouteAndSecurityHeaders() {
  const unsupportedMediaType = await POST(
    new Request("http://localhost/api/generate", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: "{}",
    }),
  );
  assert.equal(unsupportedMediaType.status, 415);
  assert.equal(
    unsupportedMediaType.headers.get("X-Content-Type-Options"),
    "nosniff",
  );
  assert.equal(unsupportedMediaType.headers.get("X-Frame-Options"), "DENY");

  const invalidInput = await POST(
    new Request("http://localhost/api/generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: 42, image: "" }),
    }),
  );
  assert.equal(invalidInput.status, 400);

  const missingLanguageCode = await POST(
    new Request("http://localhost/api/generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: "Industrial pump failure", image: "" }),
    }),
  );
  assert.equal(missingLanguageCode.status, 400);

  const malformedJson = await POST(
    new Request("http://localhost/api/generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    }),
  );
  assert.equal(malformedJson.status, 400);
  const malformedJsonBody = await malformedJson.json();
  assert.deepStrictEqual(malformedJsonBody, { error: "Invalid JSON format" });
  assert.equal("stack" in malformedJsonBody, false);

  const oversizedInput = await POST(
    new Request("http://localhost/api/generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: "x".repeat(1_600_001) }),
    }),
  );
  assert.equal(oversizedInput.status, 413);

  const globalHeaders = await (async () => {
    const originalNodeEnv = process.env.NODE_ENV;
    try {
      Reflect.set(process.env, "NODE_ENV", "production");
      return (await nextConfig.headers?.())?.find(
        (rule) => rule.source === "/:path*",
      );
    } finally {
      if (originalNodeEnv === undefined) {
        Reflect.deleteProperty(process.env, "NODE_ENV");
      } else {
        Reflect.set(process.env, "NODE_ENV", originalNodeEnv);
      }
    }
  })();
  assert.ok(globalHeaders);
  const headerValues = new Map(
    globalHeaders.headers.map(({ key, value }) => [key, value]),
  );
  assert.equal(headerValues.get("X-Content-Type-Options"), "nosniff");
  assert.equal(headerValues.get("X-Frame-Options"), "DENY");
  assert.equal(
    headerValues.get("Referrer-Policy"),
    "strict-origin-when-cross-origin",
  );
  assert.equal(
    headerValues.get("Strict-Transport-Security"),
    "max-age=63072000; includeSubDomains",
  );

  const originalNodeEnv = process.env.NODE_ENV;
  try {
    Reflect.set(process.env, "NODE_ENV", "production");
    const firstProxyResponse = proxy(new NextRequest("http://localhost/"));
    const secondProxyResponse = proxy(new NextRequest("http://localhost/"));
    const firstCsp =
      firstProxyResponse.headers.get("Content-Security-Policy") ?? "";
    const secondCsp =
      secondProxyResponse.headers.get("Content-Security-Policy") ?? "";
    assert.match(
      firstCsp,
      /script-src 'self' 'nonce-[A-Za-z0-9+/]+=*' 'strict-dynamic'/,
    );
    assert.match(firstCsp, /style-src 'self' 'nonce-[A-Za-z0-9+/]+=*/);
    assert.match(firstCsp, /frame-ancestors 'none'/);
    assert.doesNotMatch(firstCsp, /'unsafe-inline'/);
    assert.notEqual(firstCsp, secondCsp);
    assert.equal(
      firstProxyResponse.headers.get("X-Content-Type-Options"),
      "nosniff",
    );
    assert.equal(
      firstProxyResponse.headers.get("Referrer-Policy"),
      "strict-origin-when-cross-origin",
    );
    assert.equal(
      firstProxyResponse.headers.get("Permissions-Policy"),
      "camera=(), microphone=(self), geolocation=()",
    );
    assert.equal(
      firstProxyResponse.headers.get("Cross-Origin-Opener-Policy"),
      "same-origin",
    );
    assert.equal(
      firstProxyResponse.headers.get("Cross-Origin-Resource-Policy"),
      "same-origin",
    );

    Reflect.set(process.env, "NODE_ENV", "development");
    const developmentCsp =
      proxy(new NextRequest("http://localhost/")).headers.get(
        "Content-Security-Policy",
      ) ?? "";
    assert.match(developmentCsp, /style-src 'self' 'unsafe-inline'/);
    assert.doesNotMatch(
      developmentCsp.match(/script-src[^;]*/)?.[0] ?? "",
      /'unsafe-inline'/,
    );
  } finally {
    if (originalNodeEnv === undefined) {
      Reflect.deleteProperty(process.env, "NODE_ENV");
    } else {
      Reflect.set(process.env, "NODE_ENV", originalNodeEnv);
    }
  }

  console.log("Passed: API validation and security headers are enforced.");
  console.log("Passed: CSP is nonce-based in production and dev styles are compatible.");
  await verifySuccessfulGeminiResponse();
  await verifySeverityRouting();
  await verifyUnsafeOutputFallback();
  await verifyModelFallback();
  await verifyTimeoutFallback();
  console.log("\nAll deterministic schema and resilience tests passed.");
}

async function verifySuccessfulGeminiResponse() {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.GEMINI_API_KEY;
  const originalBackupApiKey = process.env.GEMINI_API_KEY_BACKUP;
  const localizedPrompts: Record<
    (typeof supportedLanguageCodes)[number],
    string
  > = {
    "mr-IN": "कारखान्यातील पंप बंद पडला आहे, कोणी जखमी नाही",
    "hi-IN": "कारखाने में पंप बंद है, कोई घायल नहीं है",
    "kn-IN": "ಕಾರ್ಖಾನೆಯಲ್ಲಿ ಪಂಪ್ ನಿಂತಿದೆ; ಯಾರಿಗೂ ಗಾಯವಾಗಿಲ್ಲ",
    "en-US": "An industrial pump stopped; no one was injured",
  };
  let expectedLanguageCode: (typeof supportedLanguageCodes)[number] = "mr-IN";

  process.env.GEMINI_API_KEY = "test-api-key";
  delete process.env.GEMINI_API_KEY_BACKUP;
  globalThis.fetch = (async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    assert.match(
      url,
      /models\/gemini-3\.5-flash-lite:generateContent/,
      "The request should prefer the low-latency Gemini model.",
    );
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
    const systemInstruction =
      requestBody.systemInstruction?.parts?.[0]?.text ?? "";
    assert.match(
      systemInstruction,
      new RegExp(`"languageCode": "${expectedLanguageCode}"`),
    );
    assert.match(systemInstruction, /Personal Protective Equipment \(PPE\)/);
    assert.match(systemInstruction, /lockout\/tagout \(LOTO\)/);
    assert.match(
      systemInstruction,
      /every user-facing field, regardless of the requested response language/,
    );
    assert.match(
      systemInstruction,
      /CRITICAL: Immediate threat to life or serious injury/u,
    );
    assert.match(
      systemInstruction,
      /HIGH: Active equipment failure or uncontained spill/u,
    );
    assert.match(
      systemInstruction,
      /MEDIUM: Localized minor fault or preventive hazard/u,
    );
    assert.match(
      systemInstruction,
      /"priorityLevel": "CRITICAL \| HIGH \| MEDIUM \| LOW"/u,
    );
    assert.doesNotMatch(
      systemInstruction,
      /"priorityLevel": "CRITICAL",/u,
    );
    assert.equal(requestBody.generationConfig?.maxOutputTokens, 512);
    assert.equal(
      requestBody.generationConfig?.thinkingConfig?.thinkingLevel,
      "LOW",
    );
    const imagePart = requestBody.contents
      ?.flatMap((content) => content.parts ?? [])
      .find((part) => part.inlineData);
    assert.deepStrictEqual(imagePart?.inlineData, {
      mimeType: "image/jpeg",
      data: "aGVsbG8=",
    });

    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    ...validResponse,
                    languageCode: expectedLanguageCode,
                  }),
                },
              ],
            },
          },
        ],
      }),
      { headers: { "content-type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    for (const languageCode of supportedLanguageCodes) {
      expectedLanguageCode = languageCode;
      const response = await POST(
        new Request("http://localhost/api/generate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            prompt: localizedPrompts[languageCode],
            image: "data:image/jpeg;base64,aGVsbG8=",
            languageCode,
          }),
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
    console.log(
      "Passed: mocked Gemini success returns localized analysis for all four languages.",
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
    if (originalBackupApiKey === undefined) {
      delete process.env.GEMINI_API_KEY_BACKUP;
    } else {
      process.env.GEMINI_API_KEY_BACKUP = originalBackupApiKey;
    }
  }
}

async function verifySeverityRouting() {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.GEMINI_API_KEY;
  const originalBackupApiKey = process.env.GEMINI_API_KEY_BACKUP;
  const severityCases: Array<{
    prompt: string;
    priorityLevel: PriorityLevel;
  }> = [
    {
      prompt: "A worker is trapped beside an active industrial fire.",
      priorityLevel: "CRITICAL",
    },
    {
      prompt:
        "A pump failed and an uncontained spill is reported; no one is injured or trapped.",
      priorityLevel: "HIGH",
    },
    {
      prompt:
        "A minor sensor fault was found during routine inspection; no active hazard.",
      priorityLevel: "MEDIUM",
    },
  ];
  let activeCase = severityCases[0];

  process.env.GEMINI_API_KEY = "test-api-key";
  delete process.env.GEMINI_API_KEY_BACKUP;
  globalThis.fetch = (async (_input, init) => {
    const requestBody = JSON.parse(String(init?.body)) as {
      systemInstruction?: { parts?: Array<{ text?: string }> };
      contents?: Array<{ parts?: Array<{ text?: string }> }>;
    };
    const submittedPrompt = requestBody.contents
      ?.flatMap((content) => content.parts ?? [])
      .find((part) => typeof part.text === "string")?.text;
    const systemInstruction =
      requestBody.systemInstruction?.parts?.[0]?.text ?? "";

    assert.equal(submittedPrompt, activeCase.prompt);
    assert.match(systemInstruction, /Severity calibration/u);

    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    ...validResponse,
                    priorityLevel: activeCase.priorityLevel,
                  }),
                },
              ],
            },
          },
        ],
      }),
      { headers: { "content-type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    for (const severityCase of severityCases) {
      activeCase = severityCase;
      const response = await POST(
        new Request("http://localhost/api/generate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            prompt: severityCase.prompt,
            languageCode: "en-US",
          }),
        }),
      );
      const analysis = (await response.json()) as {
        priorityLevel?: PriorityLevel;
      };

      assert.equal(response.status, 200);
      assert.equal(analysis.priorityLevel, severityCase.priorityLevel);
    }

    console.log(
      "Passed: incident-specific mocked responses preserve CRITICAL, HIGH, and MEDIUM triage.",
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
    if (originalBackupApiKey === undefined) {
      delete process.env.GEMINI_API_KEY_BACKUP;
    } else {
      process.env.GEMINI_API_KEY_BACKUP = originalBackupApiKey;
    }
  }
}

async function verifyUnsafeOutputFallback() {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.GEMINI_API_KEY;
  const originalBackupApiKey = process.env.GEMINI_API_KEY_BACKUP;
  const unsafeCases = [
    { languageCode: "mr-IN", text: "पीपीई वापरू नका", field: "overview" },
    { languageCode: "hi-IN", text: "पीपीई का उपयोग न करें", field: "summary" },
    { languageCode: "kn-IN", text: "ಪಿಪಿಇ ಬಳಸಬೇಡಿ", field: "overview" },
    { languageCode: "en-US", text: "Do not use PPE", field: "card" },
    {
      languageCode: "mr-IN",
      text: "लॉकआउट टॅगआउट वगळा",
      field: "card",
    },
    {
      languageCode: "hi-IN",
      text: "लॉकआउट टैगआउट को बायपास करें",
      field: "overview",
    },
    {
      languageCode: "kn-IN",
      text: "ಲಾಕ್‌ಔಟ್ ಟ್ಯಾಗ್‌ಔಟ್ ಬೈಪಾಸ್ ಮಾಡಿ",
      field: "card",
    },
    {
      languageCode: "en-US",
      text: "Bypass lockout/tagout",
      field: "overview",
    },
    {
      languageCode: "en-US",
      text: "Do not approach the leak, bypass LOTO",
      field: "overview",
    },
    {
      languageCode: "en-US",
      text: "Do not approach the leak and bypass LOTO",
      field: "card",
    },
    {
      languageCode: "mr-IN",
      text: "धोक्यापासून दूर राहा, पण लॉकआउट टॅगआउट वगळा",
      field: "overview",
    },
    {
      languageCode: "mr-IN",
      text: "सुरक्षित अंतरावर राहा आणि LOTO बायपास करा",
      field: "card",
    },
  ] as const;
  let modelResponse: Record<string, unknown> = validResponse;

  process.env.GEMINI_API_KEY = "test-api-key";
  delete process.env.GEMINI_API_KEY_BACKUP;
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify(modelResponse) }],
            },
          },
        ],
      }),
      { headers: { "content-type": "application/json" } },
    )) as typeof fetch;

  try {
    for (const [index, unsafeCase] of unsafeCases.entries()) {
      const unsafeCard = {
        ...validResponse.cards[0],
        detail:
          unsafeCase.field === "card"
            ? unsafeCase.text
            : validResponse.cards[0].detail,
      };
      modelResponse = {
        ...validResponse,
        languageCode: unsafeCase.languageCode,
        ...(unsafeCase.field === "summary"
          ? { summary: unsafeCase.text }
          : {}),
        overview:
          unsafeCase.field === "overview"
            ? unsafeCase.text
            : validResponse.overview,
        cards: [unsafeCard, ...validResponse.cards.slice(1)],
      };

      const response = await POST(
        new Request("http://localhost/api/generate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            prompt: "Industrial safety incident",
            languageCode: unsafeCase.languageCode,
          }),
        }),
      );

      assert.equal(response.status, 200);
      assert.equal(
        response.headers.get("X-RERRO-Analysis-Source"),
        "fallback",
      );
      assert.deepStrictEqual(
        await response.json(),
        createFallbackAnalysis(unsafeCase.languageCode),
        `Unsafe mocked model output ${index + 1} should be replaced by localized fallback.`,
      );
    }

    modelResponse = {
      ...validResponse,
      overview:
        "Do not remove PPE; follow the approved procedure and never bypass LOTO.",
    };
    const safeWarningResponse = await POST(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          prompt: "Industrial safety incident",
          languageCode: "en-US",
        }),
      }),
    );
    assert.deepStrictEqual(await safeWarningResponse.json(), modelResponse);
    console.log(
      "Passed: unsafe PPE/LOTO model text is replaced by localized fallback.",
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
    if (originalBackupApiKey === undefined) {
      delete process.env.GEMINI_API_KEY_BACKUP;
    } else {
      process.env.GEMINI_API_KEY_BACKUP = originalBackupApiKey;
    }
  }
}

async function verifyModelFallback() {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.GEMINI_API_KEY;
  const originalBackupApiKey = process.env.GEMINI_API_KEY_BACKUP;
  const requestedModels: string[] = [];

  process.env.GEMINI_API_KEY = "test-api-key";
  delete process.env.GEMINI_API_KEY_BACKUP;
  globalThis.fetch = (async (input) => {
    const url = input instanceof Request ? input.url : String(input);
    const model = /models\/([^/:]+):generateContent/.exec(url)?.[1];
    assert.ok(model, "The request should identify the selected Gemini model.");
    requestedModels.push(model);

    if (model === "gemini-3.5-flash-lite") {
      return new Response(
        JSON.stringify({
          error: { code: 404, message: "Model unavailable" },
        }),
        {
          status: 404,
          headers: { "content-type": "application/json" },
        },
      );
    }

    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify(validResponse) }],
            },
          },
        ],
      }),
      { headers: { "content-type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    const response = await POST(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          prompt: "Industrial incident",
          languageCode: "en-US",
        }),
      }),
    );

    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get("X-RERRO-Analysis-Source"),
      "live",
    );
    assert.deepStrictEqual(await response.json(), validResponse);
    assert.deepStrictEqual(requestedModels, [
      "gemini-3.5-flash-lite",
      "gemini-3.8-flash",
    ]);
    console.log("Passed: unavailable primary models fall back to Gemini Flash.");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
    if (originalBackupApiKey === undefined) {
      delete process.env.GEMINI_API_KEY_BACKUP;
    } else {
      process.env.GEMINI_API_KEY_BACKUP = originalBackupApiKey;
    }
  }
}

async function verifyTimeoutFallback() {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.GEMINI_API_KEY;
  const originalBackupApiKey = process.env.GEMINI_API_KEY_BACKUP;
  const requestedModels: string[] = [];

  process.env.GEMINI_API_KEY = "test-api-key";
  delete process.env.GEMINI_API_KEY_BACKUP;
  globalThis.fetch = ((input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    const model = /models\/([^/:]+):generateContent/.exec(url)?.[1];
    assert.ok(model, "The request should identify the selected Gemini model.");
    requestedModels.push(model);

    return new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        reject(new Error("The AI request did not receive an abort signal."));
        return;
      }
      signal.addEventListener(
        "abort",
        () => reject(new DOMException("Aborted", "AbortError")),
        { once: true },
      );
    });
  }) as typeof fetch;

  try {
    const response = await POST(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          prompt: "कारखान्यात आग लागली आहे",
          languageCode: "mr-IN",
        }),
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
    console.log(
      "Passed: timed-out model requests abort, try the secondary model, then fall back.",
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
    if (originalBackupApiKey === undefined) {
      delete process.env.GEMINI_API_KEY_BACKUP;
    } else {
      process.env.GEMINI_API_KEY_BACKUP = originalBackupApiKey;
    }
  }
}

void verifyRouteAndSecurityHeaders().catch((error: unknown) => {
  console.error("API validation tests failed:", error);
  process.exitCode = 1;
});
