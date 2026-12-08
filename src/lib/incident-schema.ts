export const supportedLanguageCodes = [
  "mr-IN",
  "kn-IN",
  "hi-IN",
  "en-US",
] as const;

export type SupportedLanguageCode = (typeof supportedLanguageCodes)[number];
export type PriorityLevel = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

export interface ActionCard {
  heading: string;
  detail: string;
  action: string;
}

export interface IncidentAnalysis {
  languageCode: SupportedLanguageCode;
  title: string;
  overview: string;
  priorityLevel: PriorityLevel;
  cards: [ActionCard, ActionCard, ActionCard];
  executionPlan: [string, string, string, ...string[]];
}

export interface IncidentRequest {
  prompt: string;
  image: string;
  languageCode: SupportedLanguageCode;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const supportedPriorities = [
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
] as const;

export const isSupportedLanguageCode = (
  value: unknown,
): value is SupportedLanguageCode =>
  supportedLanguageCodes.some((code) => code === value);

export function detectLanguageCode(text: string): SupportedLanguageCode {
  if (/[\u0C80-\u0CFF]/u.test(text)) return "kn-IN";

  if (/[\u0900-\u097F]/u.test(text)) {
    const words = text
      .normalize("NFC")
      .toLocaleLowerCase()
      .match(/[\p{L}\p{M}]+/gu) ?? [];
    const wordSet = new Set(words);
    const marathiMarkers = [
      "आहे",
      "आहेत",
      "नाही",
      "मला",
      "आम्ही",
      "आम्हाला",
      "माझा",
      "माझी",
      "माझे",
      "मध्ये",
      "मुळे",
      "झाली",
      "झाले",
      "झालं",
      "झालेली",
      "गळती",
      "गळत",
      "धूर",
      "धोका",
      "झडप",
      "तुटली",
      "बिघाड",
      "कृपया",
      "ताबडतोब",
      "करावे",
      "करा",
      "नका",
    ];
    const hindiMarkers = [
      "है",
      "हैं",
      "नहीं",
      "न",
      "मुझे",
      "मुझको",
      "हम",
      "हमें",
      "में",
      "और",
      "का",
      "की",
      "के",
      "को",
      "से",
      "पर",
      "करें",
      "करना",
      "हुआ",
      "हुई",
      "गया",
      "गई",
      "रहा",
      "रही",
      "पहनें",
      "लीक",
      "रिसाव",
      "धुआँ",
      "धुआं",
      "खतरा",
      "वाल्व",
      "कृपया",
      "तुरंत",
    ];
    const marathiSuffixes =
      /(?:मध्ये|मधून|मुळे|पासून|साठी|कडे|वरील|ला|ात|ातील|ातून|यांना|ांमध्ये|ांना|च्या|ची|चे)$/u;
    const marathiScore =
      marathiMarkers.filter((word) => wordSet.has(word)).length +
      words.filter((word) => marathiSuffixes.test(word)).length;
    const hindiScore = hindiMarkers.filter((word) => wordSet.has(word)).length;

    return hindiScore > marathiScore ? "hi-IN" : "mr-IN";
  }

  return "en-US";
}

const isPriorityLevel = (value: unknown): value is PriorityLevel =>
  supportedPriorities.some((priority) => priority === value);

const isActionCard = (value: unknown): value is ActionCard =>
  isRecord(value) &&
  isNonEmptyString(value.heading) &&
  isNonEmptyString(value.detail) &&
  isNonEmptyString(value.action);

export function parseIncidentAnalysis(
  value: unknown,
): IncidentAnalysis | null {
  if (!isRecord(value)) return null;

  const { languageCode, title, overview, priorityLevel, cards, executionPlan } =
    value;
  if (
    !isSupportedLanguageCode(languageCode) ||
    !isNonEmptyString(title) ||
    !isNonEmptyString(overview) ||
    !isPriorityLevel(priorityLevel) ||
    !Array.isArray(cards) ||
    cards.length !== 3 ||
    !Array.isArray(executionPlan)
  ) {
    return null;
  }

  const parsedCards = cards.filter(isActionCard);
  const parsedPlan = executionPlan.filter(isNonEmptyString);
  if (
    parsedCards.length !== 3 ||
    parsedPlan.length !== executionPlan.length ||
    parsedPlan.length < 3
  ) {
    return null;
  }

  const [firstStep, secondStep, thirdStep, ...remainingSteps] = parsedPlan;
  if (!firstStep || !secondStep || !thirdStep) return null;

  return {
    languageCode,
    title,
    overview,
    priorityLevel,
    cards: [parsedCards[0], parsedCards[1], parsedCards[2]],
    executionPlan: [
      firstStep,
      secondStep,
      thirdStep,
      ...remainingSteps,
    ],
  };
}

const MAX_PROMPT_LENGTH = 10_000;
const MAX_IMAGE_LENGTH = 1_500_000;
const dataImagePattern =
  /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/u;
const base64Pattern = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

function isSupportedImage(value: string): boolean {
  if (value.length > MAX_IMAGE_LENGTH) return false;

  const dataUrlMatch = dataImagePattern.exec(value);
  return Boolean(
    dataUrlMatch &&
      dataUrlMatch[1].length > 0 &&
      dataUrlMatch[1].length % 4 === 0 &&
      base64Pattern.test(dataUrlMatch[1]),
  );
}

export function parseIncidentRequest(value: unknown): IncidentRequest | null {
  if (!isRecord(value)) return null;

  const prompt = value.prompt === undefined ? "" : value.prompt;
  const image =
    value.image === undefined || value.image === null ? "" : value.image;
  const requestedLanguageCode = value.languageCode;

  if (
    typeof prompt !== "string" ||
    prompt.length > MAX_PROMPT_LENGTH ||
    typeof image !== "string" ||
    (image !== "" && !isSupportedImage(image)) ||
    (requestedLanguageCode !== undefined &&
      !isSupportedLanguageCode(requestedLanguageCode)) ||
    (!prompt.trim() && !image)
  ) {
    return null;
  }

  return {
    prompt,
    image,
    languageCode:
      requestedLanguageCode ?? detectLanguageCode(prompt),
  };
}
