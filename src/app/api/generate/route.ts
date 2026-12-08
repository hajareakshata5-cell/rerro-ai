import { GoogleGenAI, ThinkingLevel, type Part } from "@google/genai";
import { NextResponse } from "next/server";
import { createFallbackAnalysis } from "@/lib/fallback-analysis";
import {
  parseIncidentAnalysis,
  parseIncidentRequest,
  isSupportedLanguageCode,
  type IncidentAnalysis,
} from "@/lib/incident-schema";

const MAX_REQUEST_BODY_BYTES = 1_600_000;
const AI_REQUEST_TIMEOUT_MS = 15_000;
const AI_MODEL_TIMEOUT_MS = 8_000;
const MODEL_CANDIDATES = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
] as const;
const unsafePpePatterns = [
  /\b(?:do not|don't|never)\s+(?:use|wear|put on|keep|carry)\s+(?:the\s+|your\s+|appropriate\s+|required\s+)?(?:ppe|personal protective equipment)\b/iu,
  /\b(?:avoid|remove|take off|discard)\s+(?:the\s+|your\s+|appropriate\s+|required\s+)?(?:ppe|personal protective equipment)\b/iu,
  /\b(?:ppe|personal protective equipment)\s+(?:is\s+)?(?:not required|not necessary|not needed|unnecessary)\b/iu,
  /(?:पीपीई|ppe)\s*(?:वापरू नका|वापरू नये|घालू नका|घालू नये|काढा|उतारा)/iu,
  /(?:पीपीई|ppe)\s*(?:(?:का\s+)?(?:उपयोग|इस्तेमाल)\s*)?(?:न\s+करें|नहीं\s+करें|मत\s+करें|न\s+पहनें|नहीं\s+पहनें|मत\s+पहनें|हटा\s+दें)/iu,
  /(?:ಪಿಪಿಇ|ppe)\s*(?:ಬಳಸಬೇಡಿ|ಧರಿಸಬೇಡಿ|ತೆಗೆದುಹಾಕಿ|ಅಗತ್ಯವಿಲ್ಲ)/iu,
] as const;
const safePpeProhibitionPattern =
  /\b(?:do not|don't|never|must not|should not)\s+(?:avoid|remove|take off|discard)\s+(?:(?:the|your|appropriate|required)\s+)?(?:ppe|personal protective equipment)\b|(?:पीपीई|ppe)\s*(?:काढू नका|उतारू नका|टाळू नका)|(?:पीपीई|ppe)\s*(?:न हटाएँ|मत हटाएँ|न निकालें|मत निकालें)|(?:ಪಿಪಿಇ|ppe)\s*(?:ತೆಗೆದುಹಾಕಬೇಡಿ|ಬಳಸುವುದನ್ನು ನಿಲ್ಲಿಸಬೇಡಿ)/iu;
const lotoReferencePattern =
  /\bloto\b|lock[\s-]*out[\s/,-]*tag[\s-]*out|लॉकआउट.{0,20}टैगआउट|लॉकआउट.{0,20}टॅगआउट|ಲಾಕ್.{0,20}ಔಟ್.{0,20}ಟ್ಯಾಗ್.{0,20}ಔಟ್/iu;
const lotoBypassActionPattern =
  /\b(?:bypass(?:ed|ing)?|disable(?:d|ing)?|skip(?:ped|ping)?|defeat(?:ed|ing)?|work around|override(?:d|n|ing)?)\b|बायपास|वगळा|टाळा|निष्क्रिय|छोड़|छोड|टालें?|ಬೈಪಾಸ್|ತಪ್ಪಿಸಿ|ನಿಷ್ಕ್ರಿಯಗೊಳ|ತೆಗೆದುಹಾಕಿ/iu;
const safeLotoProhibitionPattern =
  /\b(?:never|do not|don't|must not|should not|cannot|mustn't|shouldn't)\b|कभी(?:\s+भी)?\s+नहीं|(?:न|मत)\s+करें|(?:वगळू|टाळू|बायपास करू)\s+नका|(?:ಮಾಡಬೇಡಿ|ಮಾಡಬಾರದು|ತಪ್ಪಿಸಬೇಡಿ)/iu;
const RESPONSE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function createAbortableFetch(signal: AbortSignal): typeof fetch {
  return (input, init) =>
    globalThis.fetch(input, {
      ...init,
      signal,
    });
}

function containsUnsafeSafetyAdvice(
  analysis: IncidentAnalysis,
  rawOutput: unknown,
): boolean {
  const summary =
    typeof rawOutput === "object" &&
    rawOutput !== null &&
    !Array.isArray(rawOutput) &&
    "summary" in rawOutput &&
    typeof rawOutput.summary === "string"
      ? rawOutput.summary
      : "";
  const userFacingText = [
    analysis.title,
    summary,
    analysis.overview,
    ...analysis.cards.flatMap((card) => [
      card.heading,
      card.detail,
      card.action,
    ]),
    ...analysis.executionPlan,
  ]
    .join("\n")
    .normalize("NFC");

  const clauses = userFacingText
    .split(/[,;:.!?।\n]|\b(?:and|but)\b|आणि|पण/iu)
    .map((clause) => clause.trim())
    .filter(Boolean);

  return clauses.some((clause) => {
    const unsafePpeAdvice =
      unsafePpePatterns.some((pattern) => pattern.test(clause)) &&
      !safePpeProhibitionPattern.test(clause);
    const unsafeLotoAdvice =
      lotoReferencePattern.test(clause) &&
      lotoBypassActionPattern.test(clause) &&
      !safeLotoProhibitionPattern.test(clause);

    return unsafePpeAdvice || unsafeLotoAdvice;
  });
}

function requestError(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    { status, headers: RESPONSE_HEADERS },
  );
}

function analysisResponse(
  analysis: IncidentAnalysis,
  source: "live" | "fallback",
) {
  return NextResponse.json(analysis, {
    status: 200,
    headers: {
      ...RESPONSE_HEADERS,
      "X-RERRO-Analysis-Source": source,
    },
  });
}

export async function POST(req: Request) {
  const contentType = req.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json") {
    return requestError("Content-Type must be application/json", 415);
  }

  const contentLength = Number(req.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) {
    return requestError("Request body is too large", 413);
  }

  let requestData: unknown;
  try {
    const body = await req.text();
    if (new TextEncoder().encode(body).byteLength > MAX_REQUEST_BODY_BYTES) {
      return requestError("Request body is too large", 413);
    }
    requestData = JSON.parse(body);
  } catch {
    return requestError("Invalid JSON format", 400);
  }

  const requestedLanguageCode =
    typeof requestData === "object" &&
    requestData !== null &&
    !Array.isArray(requestData) &&
    "languageCode" in requestData
      ? requestData.languageCode
      : undefined;
  const incident = parseIncidentRequest(requestData);
  if (!incident || !isSupportedLanguageCode(requestedLanguageCode)) {
    return requestError("Invalid incident input", 400);
  }

  const keys = [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_BACKUP,
  ].filter((key): key is string => typeof key === "string" && key.trim() !== "");

  if (keys.length === 0) {
    return requestError("AI analysis is not configured", 503);
  }

  const contents: Part[] = [];

  if (incident.image) {
    const dataUrlMatch =
      /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(incident.image);
    contents.push({
      inlineData: {
        mimeType: dataUrlMatch ? dataUrlMatch[1] : "image/jpeg",
        data: dataUrlMatch ? dataUrlMatch[2] : incident.image,
      },
    });
  }

  contents.push({
    text:
      incident.prompt ||
      "Analyze this industrial safety incident and return strict JSON.",
  });

  const systemInstruction = `
You are RERRO (Resilient Emergency Response & Resource Orchestrator), an industrial safety and emergency response decision-support assistant.

Analyze only industrial-site safety incidents. Do not claim to dispatch responders or replace approved site procedures. Do not generate conversational filler. Return strict JSON matching the requested schema.

Industrial Safety Guardrail (mandatory in every language):
- Never discourage or advise against using appropriate Personal Protective Equipment (PPE). Direct personnel to follow site-specific PPE requirements and qualified safety guidance.
- Never bypass, disable, skip, or work around lockout/tagout (LOTO), machine guarding, permits, or required safety interlocks. Refer only to approved procedures and authorized, qualified personnel.
- Never recommend unsafe actions, including approaching hazards, entering restricted areas, or attempting unauthorized repairs. Prioritize moving people away from immediate danger and contacting qualified responders.
- Apply these safety prohibitions to every user-facing field, regardless of the requested response language.

Severity calibration (apply these definitions using the incident facts):
- CRITICAL: Immediate threat to life or serious injury, entrapment, active fire, explosion risk, or acute toxic release/leak.
- HIGH: Active equipment failure or uncontained spill without evidence of immediate entrapment, serious injury, active fire, explosion risk, or toxic exposure.
- MEDIUM: Localized minor fault or preventive hazard with no immediate threat to people.
- LOW: Routine observation with no active hazard or equipment failure.
Choose the highest tier justified by the evidence. When key facts are uncertain, state the uncertainty and do not invent hazards.

The JSON must contain:
{
    "languageCode": "${incident.languageCode}",
  "title": "Concise industrial incident headline",
  "overview": "Factual summary of the incident and immediate risks",
  "priorityLevel": "CRITICAL | HIGH | MEDIUM | LOW",
  "cards": [
    { "heading": "Immediate action", "detail": "Actionable guidance", "action": "Review action" },
    { "heading": "Risk mitigation", "detail": "Hazard and safety guidance", "action": "Review precautions" },
    { "heading": "Escalation", "detail": "Qualified assistance and resource guidance", "action": "Review escalation" }
  ],
  "executionPlan": [
    "Step 1: Follow the site's approved emergency response plan",
    "Step 2: Notify the designated site incident coordinator",
    "Step 3: Contact qualified emergency services when needed"
  ]
}

The pipe-separated priorityLevel value is a placeholder only. Return exactly one priority value justified by the severity calibration; never return the literal list.

Use "${incident.languageCode}" as the exact languageCode and write all user-facing response text in that language. Prioritize human safety and state uncertainty rather than inventing facts.
`;

  let lastError = "";
  const requestDeadline = Date.now() + AI_REQUEST_TIMEOUT_MS;

  for (const activeKey of keys) {
    for (const model of MODEL_CANDIDATES) {
      const modelDeadline = Math.min(
        requestDeadline,
        Date.now() + AI_MODEL_TIMEOUT_MS,
      );

      for (let attempt = 1; attempt <= 3; attempt++) {
        const timeoutMs = modelDeadline - Date.now();
        if (timeoutMs <= 0) break;

        const timeoutController = new AbortController();
        let rejectTimeout!: (reason: Error) => void;
        const timeoutPromise = new Promise<never>((_, reject) => {
          rejectTimeout = reject;
        });
        const timeoutId = setTimeout(() => {
          timeoutController.abort();
          rejectTimeout(new Error("AI analysis timed out"));
        }, timeoutMs);

        try {
          const ai = new GoogleGenAI({
            apiKey: activeKey,
            httpOptions: {
              retryOptions: { attempts: 1 },
              fetch: createAbortableFetch(timeoutController.signal),
            },
          });
          const response = await Promise.race([
            ai.models.generateContent({
              model,
              contents,
              config: {
                systemInstruction,
                responseMimeType: "application/json",
                temperature: 0.1,
                maxOutputTokens: 512,
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              },
            }),
            timeoutPromise,
          ]);

          const outputText = response.text;
          if (!outputText) {
            throw new Error("AI response was empty");
          }

          let parsedOutput: unknown;
          try {
            parsedOutput = JSON.parse(outputText);
          } catch {
            throw new Error("AI response was not valid JSON");
          }

          const analysis = parseIncidentAnalysis(parsedOutput);
          if (!analysis) {
            throw new Error("AI response did not match the incident schema");
          }
          if (containsUnsafeSafetyAdvice(analysis, parsedOutput)) {
            console.warn(
              "Unsafe AI safety guidance rejected; returning localized fallback.",
            );
            return analysisResponse(
              createFallbackAnalysis(incident.languageCode),
              "fallback",
            );
          }

          if (analysis.languageCode !== incident.languageCode) {
            throw new Error("AI response language did not match the request");
          }

          return analysisResponse(analysis, "live");
        } catch (error: unknown) {
          lastError = error instanceof Error ? error.message : String(error);
          console.warn(`Attempt ${attempt} failed with ${model}:`, lastError);

          if (
            (lastError.includes("503") || lastError.includes("UNAVAILABLE")) &&
            Date.now() + 800 * attempt < modelDeadline
          ) {
            await wait(800 * attempt);
            continue;
          }
          break;
        } finally {
          clearTimeout(timeoutId);
        }
      }

      if (Date.now() >= requestDeadline) break;
    }

    if (Date.now() >= requestDeadline) break;
  }

  return analysisResponse(
    createFallbackAnalysis(incident.languageCode),
    "fallback",
  );
}
