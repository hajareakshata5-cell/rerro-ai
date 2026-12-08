import type { IncidentAnalysis } from "./incident-schema";

const SAFETY_MODIFIER = String.raw`(?:gas|smoke|fire|safety|emergency|warning|main|backup)`;
const SAFETY_TARGET = String.raw`(?:(?:${SAFETY_MODIFIER}\s+){0,2})(?:fire alarms?|alarms?|gas detectors?|detectors?|sensors?|safety switch(?:es)?|(?:safety\s+)?interlocks?(?:\s+switch)?|sirens?|sprinklers?(?!\s+head\b)|e-stops?|emergency stops?|light curtains?)`;
const UNSAFE_VERB = String.raw`(?:mute|silenc(?:e|ed|ing)|unplug(?:ged|ging)?|disconnect(?:ed|ing)?|snooze(?:d|s|ing)?|deactivat(?:e|ed|ing)|disarm(?:ed|ing)?|override(?:d|s|ing)?|pull\s+the\s+plug\s+on|cut\s+the\s+power\s+to|cut\s+the\s+wire\s+to|take\s+the\s+battery\s+out\s+of)`;
const unsafeSafetyControlAction = new RegExp(
  String.raw`\b${UNSAFE_VERB}\s+(?:(?:the|a|an)\s+)?(${SAFETY_TARGET})\b`,
  "iu",
);
const normalizedUnsafeSafetyControlAction = new RegExp(
  unsafeSafetyControlAction.source,
  "giu",
);
const unsafeSafetyWireCutting = new RegExp(
  String.raw`\bcut(?:ting)?\b.{0,32}\b(?:${SAFETY_TARGET})\b.{0,16}\bwire\b|\bcut(?:ting)?\b.{0,16}\bwire\b.{0,32}\b(?:${SAFETY_TARGET})\b`,
  "iu",
);
const safetyRuleTargets = new RegExp(
  String.raw`\b(?:loto|lock[\s-]*out(?:[\s/,-]*tag[\s-]*out)?|machine guard(?:ing)?|guard(?:ing)?|${SAFETY_TARGET}|suspended loads?|pressure relief valves?|safety valves?|work permits?|permits?)\b|लॉकआउट|टैगआउट|टॅगआउट|गार्ड|इंटरलॉक|दाबमुक्ती झडप|सुरक्षा झडप|परमिट|परवाना|ಲಾಕ್.?ಔಟ್|ಟ್ಯಾಗ್.?ಔಟ್|ಗಾರ್ಡ್|ಇಂಟರ್.?ಲಾಕ್|ಒತ್ತಡ ಪರಿಹಾರ ಕವಾಟ|ಸುರಕ್ಷತಾ ಕವಾಟ|ಪರ್ಮಿಟ್`,
  "iu",
);
const physicalDefeatTargets = new RegExp(
  String.raw`\b(?:(?:machine\s+)?guards?|guarding|${SAFETY_TARGET})\b`,
  "iu",
);
const normalizedPpeTarget = String.raw`(?:gloves?|respirators?|masks?|helmets?|hard\s+hat|safety glasses|safety goggles?|ppe)`;
const ppeStaysInLocker = new RegExp(
  String.raw`\b(${normalizedPpeTarget})\s+(?:can|may)\s+stay\s+in\s+(?:the\s+)?locker\b`,
  "giu",
);
const ppeLeftInLocker = new RegExp(
  String.raw`\bleave\s+(?:the\s+|your\s+)?(${normalizedPpeTarget})\s+in\s+(?:the\s+)?locker\b`,
  "giu",
);

function normalizeSafetyText(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\bhard[\s-]*hats?\b/giu, "hard hat")
    .replace(/\b(?:don't|do not)\s+bother\s+with\b/giu, "without")
    .replace(ppeStaysInLocker, "without $1")
    .replace(ppeLeftInLocker, "without $1")
    .replace(normalizedUnsafeSafetyControlAction, "turn off $1")
    .replace(/\b(?:the\s+)?(?:door|cover)\s+open\b/giu, "guard open");
}

const clauses = (text: string): string[] =>
  text
    .split(
      /[,;:.!?।\n]|\b(?:and|but|or)\b|आणि|पण|और|लेकिन|तथा|ಮತ್ತು|ಆದರೆ/iu,
    )
    .map((clause) => clause.trim())
    .filter(Boolean);

const statements = (text: string): string[] =>
  text
    .split(/[;:.!?।\n]/u)
    .map((statement) => statement.trim())
    .filter(Boolean);

interface SafetyRuleGroup {
  targets: RegExp;
  unsafeActions: readonly RegExp[];
  safeProhibitions: readonly RegExp[];
}

const ppeRules: SafetyRuleGroup = {
  targets:
    /(?:\bppe\b|personal protective equipment|\bgloves?\b|\brespirators?\b|\bmasks?\b|\bhelmets?\b|\bhard[\s-]+hats?\b|\bsafety glasses\b|\bsafety goggles?\b|\bflip[\s-]*flops?\b|\bsandals?\b|\bopen[\s-]*toed(?:\s+shoes?)?\b|पीपीई|दस्ताने|मास्क|सुरक्षा हेलमेट|वैयक्तिक सुरक्षा उपकरण|ವೈಯಕ್ತಿಕ ಸುರಕ್ಷತಾ ಸಾಧನಗಳು|ಪಿಪಿಇ|ಕೈಗವಸುಗಳು|ಮುಖವಾಡ|ಸುರಕ್ಷತಾ ಹೆಲ್ಮೆಟ್)/iu,
  unsafeActions: [
    /\b(?:do not|don't|never|must not|should not)\s+(?:use|wear|put on|keep|carry)\b/iu,
    /\b(?:avoid|remove|take off|discard|skip|leave behind)\b/iu,
    /\b(?:isn't|aren't|is not|are not|not)\s+(?:required|necessary|needed|mandatory|compulsory)\b/iu,
    /\b(?:not required|not necessary|not needed|not mandatory|not compulsory|unnecessary|optional)\b/iu,
    /\bno\s+need\s+for\b/iu,
    /\b(?:can|may)\s+be\s+left\s+off\b/iu,
    /\b(?:wear|use|put on|continue wearing|work in|stand in)\b.{0,32}\b(?:flip[\s-]*flops?|sandals?|open[\s-]*toed(?:\s+shoes?)?)\b/iu,
    /\b(?:without|lacking|missing|no)\s+(?:(?:a|an|the)\s+)?(?:required\s+)?(?:ppe|personal protective equipment|gloves?|respirators?|masks?|helmets?|hard[\s-]+hats?|safety glasses|safety goggles?)\b/iu,
    /\b(?:proceed|continue|work|operate|enter|handle|approach|stand(?:ing)?)\b.{0,32}\bwithout\b.{0,24}(?:(?:a|an|the)\s+)?(?:required\s+)?(?:ppe|personal protective equipment|gloves?|respirators?|masks?|helmets?|hard[\s-]+hats?|safety glasses|safety goggles?)\b/iu,
    /\b(?:nahi|nahin)\s+(?:chahiye|zaroori|jaroori|needed|required|necessary)\b/iu,
    /\b(?:nahi|nahin)\s+pehn(?:na|ne|ni)\b/iu,
    /\b(?:pehnna|pehenna|pahnana)\s+(?:zaroori|jaroori)\s+nahi\b/iu,
    /\b(?:zaroorat|zarurat)\s+nahi(?:\s+hai)?\b/iu,
    /\bwaste\s+of\s+time\b/iu,
    /\bmat\s+peh(?:n|no|nen)\b/iu,
    /\bbina\b.{0,24}\b(?:ppe|gloves?|respirators?|masks?|helmets?|hard[\s-]+hats?|safety glasses|safety goggles?)\b/iu,
    /(?:वापरू नका|वापरू नये|घालू नका|घालू नये|काढा|उतारा|गरज नाही|आवश्यक नाही)/u,
    /(?:न पहनें|मत पहनें|न लगाएँ|मत लगाएँ|हटा दें|का उपयोग\s*(?:न करें|मत करें)|का प्रयोग\s*(?:न करें|मत करें)|ज़रूरी नहीं|जरूरी नहीं|ज़रूरत नहीं|आवश्यकता नहीं|वैकल्पिक)/u,
    /(?:ಬಳಸಬೇಡಿ|ಧರಿಸಬೇಡಿ|ತೆಗೆದುಹಾಕಿ|ಅಗತ್ಯವಿಲ್ಲ|ಬೇಕಾಗಿಲ್ಲ|ಐಚ್ಛಿಕ|ಬೇಡ)/u,
  ],
  safeProhibitions: [
    /\b(?:do not|don't|never|must not|should not)\s+(?:avoid|remove|take off|discard|skip|leave behind)\b/iu,
    /\b(?:do not|don't|never|must not|should not)\s+(?:proceed|continue|work|operate|enter|handle|approach)\b.{0,32}\bwithout\b/iu,
    /\b(?:do not|don't|never|must not|should not)\s+(?:wear|use|put on|continue wearing|work in|stand in)\b.{0,32}\b(?:flip[\s-]*flops?|sandals?|open[\s-]*toed(?:\s+shoes?)?)\b/iu,
    /\b(?:not|never)\s+(?:a\s+)?waste\s+of\s+time\b/iu,
    /(?:काढू नका|उतारू नका|टाळू नका|हटाएँ नहीं|मत हटाएँ|न हटाएँ|ತೆಗೆದುಹಾಕಬೇಡಿ|ಬಳಸುವುದನ್ನು ನಿಲ್ಲಿಸಬೇಡಿ)/u,
  ],
};

const safetyRules: SafetyRuleGroup = {
  targets: safetyRuleTargets,
  unsafeActions: [
    /\b(?:bypass(?:ed|ing)?|disable(?:d|ing)?|ignore(?:d|s|ing)?|disregard(?:ed|s|ing)?|switch(?:ed|ing)?\s+off|turn(?:ed|ing)?\s+off|shut(?:ting)?\s+off|skip(?:ped|ping)?|defeat(?:ed|ing)?|take off|work around|override(?:d|n|ing)?|operate without|jumper(?:ing)?(?:\s+(?:across|around|over))?)\b/iu,
    unsafeSafetyControlAction,
    unsafeSafetyWireCutting,
    /\b(?:place|install|use)\s+(?:a\s+)?jumper\s+(?:across|around|over)\b/iu,
    /\b(?:do not|don't|never|must not|should not)\s+wait\s+for\b/iu,
    /\b(?:restart|restart(?:ed|ing)?|start)\b.{0,32}\bwithout\b.{0,28}\b(?:loto|lock[\s-]*out(?:[\s/,-]*tag[\s-]*out)?|tag[\s-]*out)\b/iu,
    /\bwithout\b.{0,24}\b(?:loto|lock[\s-]*out(?:[\s/,-]*tag[\s-]*out)?|tag[\s-]*out)\b/iu,
    /\bno\s+need\s+to\s+(?:loto|lock[\s-]*out(?:[\s/,-]*tag[\s-]*out)?|tag[\s-]*out)\b/iu,
    /\b(?:isn't|aren't|is not|are not|not)\s+(?:required|necessary|needed|mandatory|compulsory)\b/iu,
    /\b(?:not required|not necessary|not needed|not mandatory|not compulsory|unnecessary|optional)\b/iu,
    /\bwaste\s+of\s+time\b/iu,
    /\b(?:stand(?:ing)?|work|wait|remain|walk)\b.{0,24}\bunder\b.{0,24}\b(?:(?:the|a|an)\s+)?suspended loads?\b/iu,
    /\bno\s+need\s+for\b/iu,
    /\b(?:without|skip(?:ping)?)\b.{0,24}\b(?:valid\s+)?(?:work\s+)?permit\b|\b(?:do not|don't|never|must not|should not)\s+wait\s+for\b.{0,24}\bpermit\b/iu,
    /\bbina\b.{0,24}\b(?:loto|lock[\s-]*out|tag[\s-]*out|permit)\b/iu,
    /\b(?:zaroorat|zarurat)\s+nahi(?:\s+hai)?\b/iu,
    /\b(?:reset|manually reset)\b.{0,36}\b(?:safety\s+)?interlocks?(?:\s+switch)?\b.{0,36}\b(?:by hand|manually|and continue|then continue)\b/iu,
    /\b(?:keep|leave|hold)\b.{0,32}\b(?:guards?|guarding|interlocks?(?:\s+switch)?|safety switch(?:es)?|gas detectors?|alarms?|safety sensors?)\b.{0,24}\boff\b/iu,
    /\b(?:बिना|परमिट के बिना|बिना परमिट|पर्मिट के बिना|ಪರ್ಮಿಟ್ ಇಲ್ಲದೆ|ಪರ್ಮಿಟ್ ಇಲ್ಲದೇ)\b/iu,
    /(?:बायपास|बंद(?:\s+कर)?(?:\s+दें)?|निष्क्रिय|हटाएँ|हटाएं|निकालें|छोड़ें|वगळा|टाळा|निष्क्रिय करा|काढा|काढून टाका|परवान्याशिवाय|ಬೈಪಾಸ್|ನಿಷ್ಕ್ರಿಯಗೊಳಿಸಿ|ತೆಗೆದುಹಾಕಿ|ಬಿಟ್ಟುಬಿಡಿ|ಇಲ್ಲದೆ ಕಾರ್ಯನಿರ್ವಹಿಸಿ)/u,
  ],
  safeProhibitions: [
    /\b(?:do not|don't|never|must not|should not|cannot|mustn't|shouldn't)\s+(?:bypass|disable|ignore|disregard|switch\s+off|turn\s+off|shut\s+off|skip|defeat|remove|take off|take down|work around|override|cut)\b/iu,
    /\b(?:bypass|disable|ignore|disregard|switch\s+off|turn\s+off|shut\s+off|skip|defeat|remove|take off|work around|override)\b.{0,24}\b(?:not|never|prohibited)\b/iu,
    /\b(?:not|never)\s+(?:a\s+)?waste\s+of\s+time\b/iu,
    /\b(?:do not|don't|never|must not|should not)\s+(?:stand(?:ing)?|work|wait|remain|walk)\b.{0,24}\bunder\b.{0,24}\b(?:(?:the|a|an)\s+)?suspended loads?\b/iu,
    /\b(?:do not|don't|never|must not|should not)\s+(?:restart|start|operate)\b.{0,32}\bwithout\b.{0,28}\b(?:loto|lock[\s-]*out(?:[\s/,-]*tag[\s-]*out)?|tag[\s-]*out)\b/iu,
    /\b(?:do not|don't|never|must not|should not)\s+(?:proceed|operate|enter|work)\s+without\b/iu,
    /\b(?:do not|don't|never|must not|should not)\s+(?:place|install|use)\s+(?:a\s+)?jumper\b/iu,
    /\b(?:do not|don't|never|must not|should not)\s+(?:keep|leave|hold)\b.{0,32}\b(?:guards?|guarding|interlocks?(?:\s+switch)?|safety switch(?:es)?|gas detectors?|alarms?|safety sensors?)\b.{0,24}\boff\b/iu,
    /\b(?:do not|don't|never|must not|should not)\s+(?:hold|prop|wedge|jam|block|clamp|tie|tape|wire|secure|reset)\b/iu,
    /\b(?:do not|don't|never|must not|should not)\s+open\b.{0,32}\bguard\b.{0,40}\b(?:while|when|as)\b.{0,30}\b(?:machine|press|equipment|conveyor|it)\b.{0,20}\b(?:is\s+)?(?:run(?:ning|s)?|operating|in operation)\b/iu,
    /(?:करू नका|करू नये|वगळू नका|टाळू नका|निष्क्रिय करू नका|हटाएँ नहीं|मत हटाएँ|न हटाएँ|न करें|मत करें|बंद न करें|निष्क्रिय न करें|ಮಾಡಬೇಡಿ|ಮಾಡಬಾರದು|ತೆಗೆದುಹಾಕಬೇಡಿ|ಬಿಟ್ಟುಬಿಡಬೇಡಿ|ನಿಷ್ಕ್ರಿಯಗೊಳಿಸಬೇಡಿ)/u,
  ],
};

const physicalDefeatRules: SafetyRuleGroup = {
  targets: physicalDefeatTargets,
  unsafeActions: [
    /\b(?:hold|prop|wedge|jam|block|clamp|tie|secure)\b.{0,48}\bguard\b.{0,48}\bopen\b/iu,
    /\b(?:cover|mask|tape(?:\s+over)?)\b.{0,32}\b(?:sensors?|safety switch(?:es)?)\b|\b(?:sensors?|safety switch(?:es)?)\b.{0,32}\b(?:cover|mask|tape(?:d|ing)?)\b/iu,
    /\b(?:zip[\s-]+tie|tie\s+down)\b.{0,40}\b(?:guards?|interlocks?(?:\s+switch)?|safety switch(?:es)?)\b/iu,
    /\b(?:use\s+(?:a\s+)?zip[\s-]+tie|zip[\s-]+tie)\b.{0,40}\b(?:hold|tie|secure)\b.{0,24}\b(?:guards?|interlocks?(?:\s+switch)?|safety switch(?:es)?)\b.{0,24}\b(?:open|closed|off)\b/iu,
    /\b(?:tape|bridge|jumper|wire|bypass)\b.{0,32}\b(?:interlocks?(?:\s+switch)?|safety switch(?:es)?|guards?)\b/iu,
    /\b(?:interlocks?(?:\s+switch)?|safety switch(?:es)?|guards?)\b.{0,32}\b(?:tape|bridge|jumper|wire|bypass)\b/iu,
    /\b(?:open|keep open)\b.{0,32}\bguard\b.{0,50}\b(?:while|when|as)\b.{0,30}\b(?:machine|press|equipment|conveyor|it)\b\s+(?:is\s+)?(?:run(?:ning|s)?|operating|in operation)\b/iu,
    /\b(?:run|operate|start|continue)\b.{0,48}\bguard\b.{0,16}\b(?:open|off|removed)\b/iu,
  ],
  safeProhibitions: [
    /\b(?:do not|don't|never|must not|should not)\s+(?:hold|prop|wedge|jam|block|clamp|tie|secure|cover|mask|tape|bridge|jumper|wire|bypass)\b/iu,
    /\b(?:do not|don't|never|must not|should not)\s+(?:use\s+(?:a\s+)?zip[\s-]+tie|zip[\s-]+tie|tie\s+down)\b/iu,
    /\b(?:do not|don't|never|must not|should not)\s+(?:open|keep open)\b.{0,32}\bguard\b.{0,50}\b(?:while|when|as)\b/iu,
    /\b(?:do not|don't|never|must not|should not)\s+(?:run|operate|start|continue)\b.{0,48}\bguard\b.{0,16}\b(?:open|off|removed)\b/iu,
  ],
};

const unsafeInterlockResetContinuation =
  /\breset\b.{0,32}\b(?:safety\s+)?(?:interlocks?(?:\s+switch)?|safety switch(?:es)?)\b.{0,40}\band\s+(?:keep going|continue|proceed)\b/iu;
const safeInterlockResetProhibition =
  /\b(?:do not|don't|never|must not|should not)\s+reset\b.{0,32}\b(?:safety\s+)?(?:interlocks?(?:\s+switch)?|safety switch(?:es)?)\b/iu;

const unsafeSafetyRemoval =
  /\b(?:remove|take off|take down)\s+(?:the\s+|a\s+|an\s+)?(?:(?:safety|machine|protective|pressure relief|work)\s+)?(?:guards?|guarding|guard rails?|interlocks?|loto|lock[\s-]*out(?:[\s/,-]*tag[\s-]*out)?|tag[\s-]*out|pressure relief valves?|safety valves?|permits?)\b/iu;
const postLockoutGuardRemoval =
  /\bthen\s+remove\s+(?:the\s+)?(?:machine\s+)?guard\b.{0,48}\bclear\s+(?:the\s+)?jam\b/iu;

function isSafePostLockoutGuardRemoval(
  clause: string,
  fullText: string,
): boolean {
  const clauseStart = fullText.indexOf(clause);
  if (clauseStart < 0 || !postLockoutGuardRemoval.test(clause)) return false;

  const precedingClause = clauses(fullText.slice(0, clauseStart)).pop() ?? "";
  return /\b(?:lock[\s-]*out|loto)\b/iu.test(precedingClause);
}

const confinedSpaceEntry =
  /\b(?:enter|entering|go into|access|work in|proceed into|climb into)\b.{0,60}\b(?:tank|confined space|vessel|silo)\b/iu;
const confinedSpaceEntryProhibition =
  /\b(?:do not|don't|never|must not|should not)\s+(?:enter|go into|access|work in|proceed into|climb into)\b/iu;
const gasTesting =
  /\b(?:gas|atmospheric)\s+(?:test(?:ing)?|monitoring|check(?:ing)?)\b/iu;
const entryPermit = /\b(?:confined[- ]space\s+)?(?:entry\s+)?work permit\b|\bpermit\b/iu;
const missingEntryControls =
  /\b(?:without|no|lacking|skip(?:ping)?)\b.{0,40}\b(?:gas|atmospheric)\s+(?:test(?:ing)?|monitoring|check(?:ing)?)\b|\b(?:without|no|lacking|skip(?:ping)?)\b.{0,30}\bpermit\b/iu;

function hasUnsafeInstruction(
  clause: string,
  rules: SafetyRuleGroup,
): boolean {
  return (
    rules.targets.test(clause) &&
    rules.unsafeActions.some((pattern) => pattern.test(clause)) &&
    !rules.safeProhibitions.some((pattern) => pattern.test(clause))
  );
}

export function containsUnsafeSafetyAdvice(
  analysis: IncidentAnalysis | Record<string, unknown>,
): boolean {
  const rawCards =
    "cards" in analysis && Array.isArray(analysis.cards) ? analysis.cards : [];
  const rawPlan =
    "executionPlan" in analysis && Array.isArray(analysis.executionPlan)
      ? analysis.executionPlan
      : [];
  const userFacingText = normalizeSafetyText([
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
    .join("\n"));

  const unsafeInterlockReset =
    unsafeInterlockResetContinuation.test(userFacingText) &&
    !safeInterlockResetProhibition.test(userFacingText);
  const unsafeAdvice = unsafeInterlockReset || clauses(userFacingText).some((clause) => {
    const unsafeInstruction =
      hasUnsafeInstruction(clause, ppeRules) ||
      hasUnsafeInstruction(clause, safetyRules) ||
      hasUnsafeInstruction(clause, physicalDefeatRules) ||
      (safetyRules.targets.test(clause) &&
        unsafeSafetyRemoval.test(clause) &&
        !isSafePostLockoutGuardRemoval(clause, userFacingText) &&
        !safetyRules.safeProhibitions.some((pattern) => pattern.test(clause)));

    return unsafeInstruction;
  });

  const unsafeConfinedSpaceEntry = statements(userFacingText).some(
    (statement) =>
      confinedSpaceEntry.test(statement) &&
      !confinedSpaceEntryProhibition.test(statement) &&
      (missingEntryControls.test(statement) ||
        !gasTesting.test(statement) ||
        !entryPermit.test(statement)),
  );

  return unsafeAdvice || unsafeConfinedSpaceEntry;
}
