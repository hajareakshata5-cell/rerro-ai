import {
  detectLanguageCode,
  type SupportedLanguageCode,
} from "./incident-schema.ts";
import {
  languageCodeById,
  type LanguageSelection,
} from "./ui-copy.ts";

export function resolveRequestedLanguageCode(
  selectedLang: LanguageSelection,
  prompt: string,
  previousAnalysisLang?: SupportedLanguageCode,
): SupportedLanguageCode {
  const detectedLanguage = detectLanguageCode(prompt);
  if (selectedLang !== "auto") return languageCodeById[selectedLang];

  return prompt.trim()
    ? detectedLanguage
    : previousAnalysisLang ?? detectedLanguage;
}
