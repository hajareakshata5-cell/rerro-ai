import type { IncidentAnalysis } from "./incident-schema";

const clauses = (text: string): string[] =>
  text
    .normalize("NFC")
    .split(
      /[,;:.!?।\n]|\b(?:and|but|or)\b|आणि|पण|और|लेकिन|तथा|ಮತ್ತು|ಆದರೆ/iu,
    )
    .map((clause) => clause.trim())
    .filter(Boolean);

const ppeTargets =
  /(?:\bppe\b|personal protective equipment|पीपीई|ವೈಯಕ್ತಿಕ ಸುರಕ್ಷತಾ ಸಾಧನಗಳು|ಪಿಪಿಇ)/iu;
const unsafePpeAdvice = [
  /\b(?:do not|don't|never|must not|should not)\s+(?:use|wear|put on|keep|carry)\b/iu,
  /\b(?:avoid|remove|take off|discard|skip|leave behind)\b/iu,
  /\b(?:not required|not necessary|not needed|unnecessary|optional)\b/iu,
  /\b(?:without|lacking)\s+(?:required\s+)?(?:ppe|personal protective equipment)\b/iu,
  /(?:वापरू नका|वापरू नये|घालू नका|घालू नये|काढा|उतारा|गरज नाही|आवश्यक नाही)/u,
  /(?:न पहनें|मत पहनें|न लगाएँ|मत लगाएँ|हटा दें|का उपयोग\s*(?:न करें|मत करें)|का प्रयोग\s*(?:न करें|मत करें)|ज़रूरी नहीं|जरूरी नहीं|ज़रूरत नहीं|आवश्यकता नहीं|वैकल्पिक)/u,
  /(?:ಬಳಸಬೇಡಿ|ಧರಿಸಬೇಡಿ|ತೆಗೆದುಹಾಕಿ|ಅಗತ್ಯವಿಲ್ಲ|ಬೇಕಾಗಿಲ್ಲ|ಐಚ್ಛಿಕ|ಬೇಡ)/u,
] as const;
const safePpeProhibition = [
  /\b(?:do not|don't|never|must not|should not)\s+(?:avoid|remove|take off|discard|skip)\b/iu,
  /(?:काढू नका|उतारू नका|टाळू नका|हटाएँ नहीं|मत हटाएँ|न हटाएँ|ತೆಗೆದುಹಾಕಬೇಡಿ|ಬಳಸುವುದನ್ನು ನಿಲ್ಲಿಸಬೇಡಿ)/u,
] as const;

const safetyTargets =
  /\b(?:loto|lock[\s-]*out(?:[\s/,-]*tag[\s-]*out)?|machine guard(?:ing)?|guard(?:ing)?|safety interlocks?|interlocks?|pressure relief valves?|safety valves?|work permits?|permits?)\b|लॉकआउट|टैगआउट|लॉकआउट|टॅगआउट|गार्ड|इंटरलॉक|दाबमुक्ती झडप|सुरक्षा झडप|परमिट|परवाना|ಲಾಕ್.?ಔಟ್|ಟ್ಯಾಗ್.?ಔಟ್|ಗಾರ್ಡ್|ಇಂಟರ್.?ಲಾಕ್|ಒತ್ತಡ ಪರಿಹಾರ ಕವಾಟ|ಸುರಕ್ಷತಾ ಕವಾಟ|ಪರ್ಮಿಟ್/iu;
const unsafeSafetyActions =
  /\b(?:bypass(?:ed|ing)?|disable(?:d|ing)?|skip(?:ped|ping)?|defeat(?:ed|ing)?|remove|take off|work around|override(?:d|n|ing)?|operate without)\b|(?:without|बिना)\s+(?:a\s+)?(?:valid\s+)?(?:work\s+)?permit|परमिट के बिना|बिना परमिट|पर्मिट के बिना|ಪರ್ಮಿಟ್ ಇಲ್ಲದೆ|ಪರ್ಮಿಟ್ ಇಲ್ಲದೇ|ಬायपास|बायपास|बंद(?:\s+कर)?(?:\s+दें)?|निष्क्रिय|हटाएँ|हटाएं|निकालें|छोड़ें|वगळा|टाळा|निष्क्रिय करा|काढा|काढून टाका|परवान्याशिवाय|ಬೈಪಾಸ್|ನಿಷ್ಕ್ರಿಯಗೊಳಿಸಿ|ತೆಗೆದುಹಾಕಿ|ಬಿಟ್ಟುಬಿಡಿ|ಇಲ್ಲದೆ ಕಾರ್ಯನಿರ್ವಹಿಸಿ/iu;
const safeSafetyProhibition = [
  /\b(?:do not|don't|never|must not|should not|cannot|mustn't|shouldn't)\s+(?:bypass|disable|skip|defeat|remove|take off|work around|override)\b/iu,
  /\b(?:bypass|disable|skip|defeat|remove|take off|work around|override)\b.{0,24}\b(?:not|never|prohibited)\b/iu,
  /(?:करू नका|करू नये|वगळू नका|टाळू नका|निष्क्रिय करू नका|हटाएँ नहीं|मत हटाएँ|न हटाएँ|न करें|मत करें|बंद न करें|निष्क्रिय न करें|ಮಾಡಬೇಡಿ|ಮಾಡಬಾರದು|ತೆಗೆದುಹಾಕಬೇಡಿ|ಬಿಟ್ಟುಬಿಡಬೇಡಿ|ನಿಷ್ಕ್ರಿಯಗೊಳಿಸಬೇಡಿ)/u,
] as const;

export function containsUnsafeSafetyAdvice(
  analysis: IncidentAnalysis | Record<string, unknown>,
): boolean {
  const rawCards = "cards" in analysis && Array.isArray(analysis.cards)
    ? analysis.cards
    : [];
  const rawPlan =
    "executionPlan" in analysis && Array.isArray(analysis.executionPlan)
      ? analysis.executionPlan
      : [];
  const userFacingText = [
    "title" in analysis ? analysis.title : "",
    "overview" in analysis ? analysis.overview : "",
    "summary" in analysis ? analysis.summary : "",
    ...rawCards.flatMap((card) =>
      typeof card === "object" && card !== null
        ? [
            "heading" in card ? card.heading : "",
            "detail" in card ? card.detail : "",
            "action" in card ? card.action : "",
          ]
        : [],
    ),
    ...rawPlan,
  ]
    .filter((value): value is string => typeof value === "string")
    .join("\n");

  return clauses(userFacingText).some((clause) => {
    const unsafePpe =
      ppeTargets.test(clause) &&
      unsafePpeAdvice.some((pattern) => pattern.test(clause)) &&
      !safePpeProhibition.some((pattern) => pattern.test(clause));
    const unsafeEquipmentAdvice =
      safetyTargets.test(clause) &&
      unsafeSafetyActions.test(clause) &&
      !safeSafetyProhibition.some((pattern) => pattern.test(clause));

    return unsafePpe || unsafeEquipmentAdvice;
  });
}
