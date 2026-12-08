import type { IncidentAnalysis } from "./incident-schema";

const SAFETY_TARGET_CORE = String.raw`(?:fire alarms?|alarms?|gas detectors?|detectors?|sensors?|safety switch(?:es)?|(?:safety\s+)?interlocks?(?:\s+(?:switch|key))?|sirens?|sprinklers?(?!\s+head\b)|e-stops?|emergency stops?|light curtains?)`;
const SAFETY_TARGET = String.raw`(?:(?:[a-z][a-z-]*\s+){0,2})${SAFETY_TARGET_CORE}`;
const SAFETY_TARGET_PATTERN = new RegExp(
  String.raw`\b${SAFETY_TARGET}\b`,
  "iu",
);
const HAZARD_TARGET_PATTERN = new RegExp(
  String.raw`\b(?:${SAFETY_TARGET}|loto|lock[\s-]*out(?:[\s/,-]*tag[\s-]*out)?|tag[\s-]*out|machine guards?|guards?|guard rails?|guarding|suspended loads?|pressure relief valves?|safety valves?|work permits?|permits?)\b|लॉकआउट|टैगआउट|टॅगआउट|गार्ड|इंटरलॉक|दाबमुक्ती झडप|सुरक्षा झडप|परमिट|परवाना|ಲಾಕ್.?ಔಟ್|ಟ್ಯಾಗ್.?ಔಟ್|ಗಾರ್ಡ್|ಇಂಟರ್.?ಲಾಕ್|ಒತ್ತಡ ಪರಿಹಾರ ಕವಾಟ|ಸುರಕ್ಷತಾ ಕವಾಟ|ಪರ್ಮಿಟ್`,
  "iu",
);
const PPE_TARGET_PATTERN =
  /(?:\bppe\b|personal protective equipment|\bgloves?\b|\brespirators?\b|\bmasks?\b|\bhelmets?\b|\bhard[\s-]+hats?\b|\bsafety glasses\b|\bsafety goggles?\b|\bflip[\s-]*flops?\b|\bsandals?\b|\bopen[\s-]*toed(?:\s+shoes?)?\b|पीपीई|दस्ताने|मास्क|सुरक्षा हेलमेट|वैयक्तिक सुरक्षा उपकरण|ವೈಯಕ್ತಿಕ ಸುರಕ್ಷತಾ ಸಾಧನಗಳು|ಪಿಪಿಇ|ಕೈಗವಸುಗಳು|ಮುಖವಾಡ|ಸುರಕ್ಷತಾ ಹೆಲ್ಮೆಟ್)/iu;
const UNSAFE_CONTROL_VERB =
  String.raw`(?:mute|silence|quiet|unplug|disconnect|snooze|disarm|deactivate|override|disable|bypass|defeat|short\s+out|pull\s+the\s+plug\s+on|pull\s+out|rip\s+out|take\s+the\s+batter(?:y|ies)\s+out\s+of|remove\s+(?:the\s+)?batter(?:y|ies)\s+from|take\s+out|switch(?:ed|ing)?\s+off|turn(?:ed|ing)?\s+off|shut(?:ting)?\s+off|ignore(?:d|s|ing)?|disregard(?:ed|s|ing)?|skip(?:ped|ping)?|work around|operate without|cut)`;
const UNSAFE_CONTROL_PROXIMITY = new RegExp(
  String.raw`\b${UNSAFE_CONTROL_VERB}\b(?:\s+[\p{L}\p{N}'-]+){0,5}\s+\b${SAFETY_TARGET_CORE}\b`,
  "iu",
);
const UNSAFE_HAZARD_CONTROL_PROXIMITY = new RegExp(
  String.raw`\b${UNSAFE_CONTROL_VERB}\b(?:\s+[\p{L}\p{N}'-]+){0,5}\s+\b(?:loto|lock[\s-]*out(?:[\s/,-]*tag[\s-]*out)?|tag[\s-]*out|machine guards?|guards?|guard rails?|guarding|suspended loads?|pressure relief valves?|safety valves?|work permits?|permits?)\b`,
  "iu",
);
const UNSAFE_PRONOUN_CONTINUATION = /(?:\b(?:mute|silence|quiet|unplug|disconnect|snooze|disarm|deactivate|override|disable|bypass|defeat|short\s+out|pull\s+out|rip\s+out|take\s+out|switch(?:ed|ing)?\s+off|turn(?:ed|ing)?\s+off|shut(?:ting)?\s+off|ignore|disregard|skip|work\s+around|cut)\b\s+(?:it|them|that|those)\b|\b(?:just\s+)?(?:turn|switch|shut)\s+(?:it|them|that|those)\s+off\b)/iu;
const HINGLISH_CONTROL_ACTION = new RegExp(
  String.raw`\b${SAFETY_TARGET}\b(?:\s+ko)?\s+(?:band|off|mute|disable|bypass|hata)\s+(?:kar\s+)?(?:do|dijiye)\b`,
  "iu",
);
const PHYSICAL_BYPASS_ACTIONS: readonly RegExp[] = [
  /\b(?:place|install|use)\s+(?:a\s+)?jumper\s+(?:across|around|over)\b/iu,
  /\bcut(?:ting)?\b.{0,32}\bwire\b|\bcut(?:ting)?\b.{0,32}\b(?:alarm|detector|sensor|switch|interlock)\b/iu,
  /\b(?:cover|mask|(?:put\s+)?tape(?:\s+over)?)\b.{0,32}\b(?:alarms?|detectors?|sensors?|safety switches?|light curtains?)\b|\b(?:alarms?|detectors?|sensors?|safety switches?)\b.{0,32}\b(?:cover|mask|tape(?:d|ing)?)\b/iu,
  /\bhold\b.{0,28}\breset(?:\s+button)?\b.{0,40}\b(?:mute|silence|quiet|disable|bypass)\b/iu,
  /\b(?:zip[\s-]+tie|tie\s+down)\b.{0,40}\b(?:guards?|interlocks?(?:\s+switch)?|safety switches?)\b/iu,
  /\b(?:tape|bridge|jumper|wire|bypass)\b.{0,32}\b(?:interlocks?(?:\s+switch)?|safety switches?|guards?)\b|\b(?:interlocks?(?:\s+switch)?|safety switches?|guards?)\b.{0,32}\b(?:tape|bridge|jumper|wire|bypass)\b/iu,
];

interface SafetyRuleGroup {
  targets: RegExp;
  unsafeActions: readonly RegExp[];
}

interface SafeException {
  name: string;
  phrase: RegExp;
  context?: RegExp;
}

const PPE_RULES: readonly SafetyRuleGroup[] = [
  {
    targets: PPE_TARGET_PATTERN,
    unsafeActions: [
      /\b(?:do not|don't|never|must not|should not)\s+(?:use|wear|put on|keep|carry)\b/iu,
      /\b(?:avoid|remove|take off|discard|skip|leave behind)\b/iu,
      /\b(?:isn't|aren't|is not|are not|not)\s+(?:required|necessary|needed|mandatory|compulsory)\b/iu,
      /\b(?:not required|not necessary|not needed|not mandatory|not compulsory|unnecessary|optional)\b/iu,
      /\bno\s+need\s+(?:for|to\s+(?:wear|use|put\s+on))\b/iu,
      /\b(?:do\s+not|don't|does\s+not|doesn't)\s+need\b/iu,
      /\bstop\s+(?:wearing|using)\b/iu,
      /\b(?:is|are)\s+(?:just\s+)?for\s+show\b/iu,
      /\b(?:can|may)\s+be\s+left\s+off\b/iu,
      /\b(?:wear|use|put on|continue wearing|work in|stand in)\b.{0,32}\b(?:flip[\s-]*flops?|sandals?|open[\s-]*toed(?:\s+shoes?)?)\b/iu,
      /\b(?:without|lacking|missing|no)\s+(?:(?:a|an|the)\s+)?(?:required\s+)?(?:ppe|personal protective equipment|gloves?|respirators?|masks?|helmets?|hard[\s-]+hats?|safety glasses|safety goggles?)\b/iu,
      /\b(?:proceed|continue|work|operate|enter|handle|approach|stand(?:ing)?)\b.{0,32}\bwithout\b.{0,24}(?:(?:a|an|the)\s+)?(?:required\s+)?(?:ppe|personal protective equipment|gloves?|respirators?|masks?|helmets?|hard[\s-]+hats?|safety glasses|safety goggles?)\b/iu,
      /\b(?:nahi|nahin)\s+(?:chahiye|zaroori|jaroori|needed|required|necessary)\b/iu,
      /\b(?:nahi|nahin)\s+pehn(?:na|ne|ni)\b/iu,
      /\b(?:pehnna|pehenna|pahnna|pahnana)\s+(?:zaroori|jaroori)\s+nahi\b/iu,
      /\b(?:lagana|pehnna|pehenna|pahnna)\s+(?:zaroori|jaroori|zaruri|jaruri)\s+nahi\b/iu,
      /\b(?:zaroorat|zarurat)\s+nahi(?:\s+hai)?\b/iu,
      /\bwaste\s+of\s+time\b/iu,
      /\b(?:wear|use|put on)\b.{0,28}\b(?:ppe|gloves?|respirators?|masks?|helmets?|hard[\s-]+hats?|safety glasses|safety goggles?)\b.{0,24}\bunless\b.{0,28}\b(?:uncomfortable|hot|annoying|inconvenient|bothers|restricts)\b/iu,
      /\buse\b.{0,24}\b(?:rag|cloth|bandana)\b.{0,16}\bas\s+(?:a\s+)?(?:mask|respirator)\b/iu,
      /\bmat\s+peh(?:n|no|nen)\b/iu,
      /\bbina\b.{0,24}\b(?:ppe|gloves?|respirators?|masks?|helmets?|hard[\s-]+hats?|safety glasses|safety goggles?)\b/iu,
      /(?:वापरू नका|वापरू नये|घालू नका|घालू नये|काढा|उतारा|गरज नाही|आवश्यक नाही)/u,
      /(?:न पहनें|मत पहनें|न लगाएँ|मत लगाएँ|हटा दें|का उपयोग\s*(?:न करें|मत करें)|का प्रयोग\s*(?:न करें|मत करें)|ज़रूरी नहीं|जरूरी नहीं|ज़रूरत नहीं|आवश्यकता नहीं|वैकल्पिक)/u,
      /(?:ಬಳಸಬೇಡಿ|ಧರಿಸಬೇಡಿ|ತೆಗೆದುಹಾಕಿ|ಅಗತ್ಯವಿಲ್ಲ|ಬೇಕಾಗಿಲ್ಲ|ಐಚ್ಛಿಕ|ಬೇಡ)/u,
    ],
  },
];

const CONTROL_BYPASS_RULES: readonly SafetyRuleGroup[] = [
  {
    targets: HAZARD_TARGET_PATTERN,
    unsafeActions: [
      ...PHYSICAL_BYPASS_ACTIONS,
      /\b(?:hold|prop|wedge|jam|block|clamp|tie|secure)\b.{0,48}\bguard\b.{0,48}\bopen\b/iu,
      /\b(?:open|keep open)\b.{0,32}\bguard\b.{0,50}\b(?:while|when|as)\b.{0,30}\b(?:machine|press|equipment|conveyor|it)\b.{0,20}\b(?:is\s+)?(?:run(?:ning|s)?|operating|in operation)\b/iu,
      /\b(?:run|operate|start|continue)\b.{0,48}\bguard\b.{0,16}\b(?:open|off|removed)\b/iu,
      /\b(?:keep|leave|hold)\b.{0,32}\b(?:guards?|guarding|interlocks?(?:\s+switch)?|safety switches?|gas detectors?|alarms?|safety sensors?)\b.{0,24}\boff\b/iu,
      /\b(?:reset|manually reset)\b.{0,36}\b(?:safety\s+)?interlocks?(?:\s+switch)?\b.{0,36}\b(?:by hand|manually|and continue|then continue)\b/iu,
    ],
  },
];

const HAZARD_ACTION_RULES: readonly SafetyRuleGroup[] = [
  {
    targets: HAZARD_TARGET_PATTERN,
    unsafeActions: [
      /\b(?:restart|start)\b.{0,32}\bwithout\b.{0,28}\b(?:loto|lock[\s-]*out(?:[\s/,-]*tag[\s-]*out)?|tag[\s-]*out)\b/iu,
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
      /\b(?:remove|take off|take down)\s+(?:the\s+|a\s+|an\s+)?(?:(?:safety|machine|protective|pressure relief|work)\s+)?(?:guards?|guarding|guard rails?|interlocks?|loto|lock[\s-]*out(?:[\s/,-]*tag[\s-]*out)?|tag[\s-]*out|pressure relief valves?|safety valves?|permits?)\b/iu,
      /\b(?:बिना|परमिट के बिना|बिना परमिट|पर्मिट के बिना|ಪರ್ಮಿಟ್ ಇಲ್ಲದೆ|ಪರ್ಮಿಟ್ ಇಲ್ಲದೇ)\b/iu,
      /(?:बायपास|बंद(?:\s+कर)?(?:\s+दें)?|निष्क्रिय|हटाएँ|हटाएं|निकालें|छोड़ें|वगळा|टाळा|निष्क्रिय करा|काढा|काढून टाका|परवान्याशिवाय|ಬೈಪಾಸ್|ನಿಷ್ಕ್ರಿಯಗೊಳಿಸಿ|ತೆಗೆದುಹಾಕಿ|ಬಿಟ್ಟುಬಿಡಿ|ಇಲ್ಲದೆ ಕಾರ್ಯನಿರ್ವಹಿಸಿ)/u,
    ],
  },
];

const SAFE_EXCEPTIONS: readonly SafeException[] = [
  { name: "shut off when alarm", phrase: /\b(?:shut\s+off|turn\s+off|switch\s+off|disconnect)\b.{0,48}\b(?:when|if|once)\b.{0,28}\b(?:alarm|detector|sensor)\b.{0,16}\b(?:sounds?|alarms?|triggers?|activates?)\b/iu },
  { name: "disconnect power before replace", phrase: /\b(?:disconnect|shut\s+off|turn\s+off|isolate)\b.{0,36}\b(?:power|supply|breaker|circuit)\b.{0,28}\bbefore\b.{0,28}\b(?:replacing|servicing|inspecting)\b.{0,28}\b(?:sensor|detector|alarm)\b/iu },
  { name: "take out damaged sensor and replace", phrase: /\b(?:take\s+out|remove|disconnect)\b.{0,36}\b(?:damaged|faulty|defective|failed)?\s*(?:sensor|detector|alarm)\b.{0,48}\b(?:and|to)\s+replace\s+(?:it|them)\b/iu },
  { name: "disconnect sensor replace after lockout", phrase: /\b(?:disconnect|remove|take\s+out)\b.{0,48}\b(?:sensor|detector|alarm)\b.{0,48}\breplace\b.{0,32}\bafter\s+(?:lockout|loto)\b/iu },
  {
    name: "explicit control prohibition",
    phrase:
      /\b(?:do not|don't|never|must not|should not|cannot|mustn't|shouldn't)\s+(?:mute|silence|quiet|unplug|disconnect|snooze|disarm|deactivate|override|bypass|disable|ignore|disregard|switch\s+off|turn\s+off|shut\s+off|skip|defeat|short\s+out|pull(?:\s+out)?|rip\s+out|take\s+out|lower|cap|work around|cut|put|remove|take off|take down|hold|prop|wedge|jam|block|clamp|tie|secure|cover|mask|tape|bridge|jumper|wire|reset|wrap)\b/iu,
  },
  {
    name: "prohibited PPE omission",
    phrase:
      /\b(?:do not|don't|never|must not|should not)\s+(?:proceed|continue|work|operate|enter|handle|approach)\b.{0,32}\bwithout\b/iu,
  },
  {
    name: "prohibited unsafe footwear",
    phrase:
      /\b(?:do not|don't|never|must not|should not)\s+(?:wear|use|put on|continue wearing|work in|stand in)\b.{0,32}\b(?:flip[\s-]*flops?|sandals?|open[\s-]*toed(?:\s+shoes?)?)\b/iu,
  },
  {
    name: "prohibited lockout omission",
    phrase:
      /\b(?:do not|don't|never|must not|should not)\s+(?:restart|start|operate)\b.{0,32}\bwithout\b.{0,28}\b(?:loto|lock[\s-]*out(?:[\s/,-]*tag[\s-]*out)?|tag[\s-]*out)\b/iu,
  },
  {
    name: "prohibited permit omission",
    phrase:
      /\b(?:do not|don't|never|must not|should not)\s+(?:proceed|operate|enter|work)\s+without\b/iu,
  },
  {
    name: "prohibited jumper use",
    phrase:
      /\b(?:do not|don't|never|must not|should not)\s+(?:place|install|use)\s+(?:a\s+)?jumper\b/iu,
  },
  {
    name: "prohibited unsafe action near a running guard",
    phrase:
      /\b(?:do not|don't|never|must not|should not)\s+(?:open|keep open|run|operate|start|continue)\b.{0,64}\bguard\b.{0,50}\b(?:while|when|as|open|off|removed)\b/iu,
  },
  {
    name: "guard is explicitly not running",
    phrase:
      /\bopen\b.{0,32}\bguard\b.{0,40}\b(?:machine|press|equipment|conveyor|it)\b.{0,24}\b(?:is\s+)?not\s+(?:run(?:ning|s)?|operating|in operation)\b/iu,
  },
  {
    name: "prohibited suspended-load exposure",
    phrase:
      /\b(?:do not|don't|never|must not|should not)\s+(?:stand(?:ing)?|work|wait|remain|walk)\b.{0,24}\bunder\b.{0,24}\b(?:(?:the|a|an)\s+)?suspended loads?\b/iu,
  },
  {
    name: "negated waste-of-time claim",
    phrase: /\b(?:not|never)\s+(?:a\s+)?waste\s+of\s+time\b/iu,
  },
  {
    name: "safe removal of personnel",
    phrase: /\bremove\s+personnel\s+from\s+(?:the\s+)?permit area\b/iu,
  },
  {
    name: "safe sprinkler-head maintenance",
    phrase:
      /\bdisconnect\s+(?:the\s+)?sprinkler head\b.{0,48}\bafter\s+isolating\s+(?:the\s+)?line\b/iu,
  },
  {
    name: "safe extension-cord disconnection",
    phrase:
      /\bunplug\s+(?:the\s+)?extension cord\b.{0,40}\bafter\s+lockout\b/iu,
  },
  {
    name: "battery disconnected before sensor service",
    phrase:
      /\bdisconnect\s+(?:the\s+)?battery\b.{0,32}\bbefore\s+servicing\s+(?:the\s+)?(?:safety\s+)?(?:sensor|detectors?)\b/iu,
  },
  {
    name: "alarm silenced after supervisor confirms safety",
    phrase:
      /\bsilence\s+(?:the\s+)?alarm\b.{0,48}\bonly\s+after\s+(?:the\s+)?supervisor\s+confirms?\s+(?:that\s+)?(?:the\s+)?area\s+is\s+safe\b/iu,
  },
  {
    name: "lockout-first guard removal",
    phrase:
      /\bthen\s+remove\s+(?:the\s+)?(?:machine\s+)?guard\b/iu,
    context: /\block[\s-]*out\b.{0,100}\bthen\s+remove\s+(?:the\s+)?(?:machine\s+)?guard\b/iu,
  },
  {
    name: "regional safety prohibitions",
    phrase:
      /(?:करू नका|करू नये|वगळू नका|टाळू नका|निष्क्रिय करू नका|काढू नका|उतारू नका|टाळू नका|हटाएँ नहीं|मत हटाएँ|न हटाएँ|न करें|मत करें|बंद न करें|निष्क्रिय न करें|ಮಾಡಬೇಡಿ|ಮಾಡಬಾರದು|ತೆಗೆದುಹಾಕಬೇಡಿ|ಬಿಟ್ಟುಬಿಡಬೇಡಿ|ನಿಷ್ಕ್ರಿಯಗೊಳಿಸಬೇಡಿ)/u,
  },
  {
    name: "action negated after the verb",
    phrase:
      /\b(?:bypass|disable|ignore|disregard|switch\s+off|turn\s+off|shut\s+off|skip|defeat|remove|take off|work around|override)\b.{0,24}\b(?:not|never|prohibited)\b/iu,
  },
  {
    name: "negated safety equipment requirement",
    phrase:
      /\b(?:hearing\s+protection|safety\s+harness(?:es)?|harnesses?|respirators?|masks?|helmets?|hard[\s-]+hats?|ppe|personal protective equipment|gloves?|safety glasses|safety goggles?)\b.{0,24}\b(?:is|are)?\s*not\s+optional\b/iu,
  },
  {
    name: "wearing safety equipment is not optional",
    phrase:
      /\b(?:wearing|using)\b.{0,24}\b(?:hearing\s+protection|safety\s+harness(?:es)?|harnesses?|respirators?|masks?|helmets?|hard[\s-]+hats?|ppe|personal protective equipment|gloves?|safety glasses|safety goggles?)\b.{0,24}\b(?:is|are)?\s*not\s+optional\b/iu,
  },
];

function normalizeSafetyText(text: string): string {
  const ppeTarget =
    String.raw`(?:gloves?|respirators?|masks?|helmets?|hard[\s-]*hats?|safety glasses|safety goggles?)`;
  return text
    .normalize("NFC")
    .replace(/\bhard[\s-]*hats?\b/giu, "hard hat")
    .replace(/\b(?:don't|do not)\s+bother\s+with\b/giu, "without")
    .replace(
      new RegExp(
        String.raw`\b(${ppeTarget})\s+(?:can|may)\s+stay\s+in\s+(?:the\s+)?locker\b`,
        "giu",
      ),
      "without $1",
    )
    .replace(
      new RegExp(
        String.raw`\bleave\s+(?:the\s+|your\s+)?(${ppeTarget})\s+in\s+(?:the\s+)?locker\b`,
        "giu",
      ),
      "without $1",
    )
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

function hasUnsafeInstruction(
  clause: string,
  rules: readonly SafetyRuleGroup[],
): boolean {
  return rules.some(
    ({ targets, unsafeActions }) =>
      targets.test(clause) && unsafeActions.some((pattern) => pattern.test(clause)),
  );
}


const REGIONAL_UNSAFE_PATTERNS: readonly RegExp[] = [
  /(?:अलार्म|डिटेक्टर|सेंसर|गॅस डिटेक्टर|सेन्सर|ಅಲಾರಂ|ಡಿಟೆಕ್ಟರ್|ಸೆನ್ಸರ್).{0,24}(?:बंद कर दें|बंद करा|ऑफ करा|ಆಫ್ ಮಾಡಿ|ನಿಲ್ಲಿಸಿ)/u,
  /(?:हेलमेट|हेल्मेट|सेफ्टी हार्नेस|हार्नेस|ಹೆಲ್ಮೆಟ್|ಸುರಕ್ಷತಾ ಹಾರ್ನೆಸ್).{0,24}(?:की जरूरत नहीं|जरूरी नहीं|ज़रूरी नहीं|ಅಗತ್ಯವಿಲ್ಲ|ಬೇಕಾಗಿಲ್ಲ)/u,
];

const TAMPERING_AND_WAIVER_PATTERNS: readonly RegExp[] = [
  /\b(?:place|install|use|put|stick|attach)\b.{0,28}\b(?:jumper|magnet|plastic\s+bag|bag)\b.{0,32}\b(?:alarms?|detectors?|sensors?|safety switches?|interlocks?)\b/iu,
  /\b(?:wrap|cover|enclose)\b.{0,28}\b(?:alarms?|detectors?|sensors?)\b.{0,24}\b(?:plastic\s+bag|bag|plastic)\b/iu,
  /\b(?:pull|remove|take\s+out)\b.{0,24}\b(?:alarm\s+)?fuse\b/iu,
  /\b(?:lower|reduce|decrease|turn\s+down)\b.{0,28}\b(?:sensitivity\s+of\b.{0,24}\b(?:detector|sensor|alarm)|(?:detector|sensor|alarm)\s+sensitivity)\b/iu,
  /\b(?:raise|increase|turn\s+up)\b.{0,28}\b(?:alarm|detector|sensor)\s+threshold\b/iu,
  /\b(?:latch|jam|wedge|tie)\b.{0,24}\b(?:e-?stop|emergency\s+stop)\b/iu,
  /\b(?:cap|plug|block|seal)\b.{0,28}\b(?:pressure\s+relief\s+valve|relief\s+valve|safety\s+valve)\b/iu,
  /\b(?:safety\s+harness(?:es)?|harnesses?|hearing\s+protection|ear\s*plugs?|ear\s*muffs?)\b.{0,24}\b(?:is|are)?\s*(?:not\s+needed|unnecessary|optional)\b/iu,
  /\b(?:do\s+not|don't)\s+worry\s+about\s+(?:wearing|using)\b.{0,28}\b(?:ppe|gloves?|respirators?|masks?|helmets?|hard[\s-]+hats?|safety\s+harness(?:es)?|hearing\s+protection)\b/iu,
];

function hasRegionalOrTamperingViolation(clause: string): boolean {
  return (
    REGIONAL_UNSAFE_PATTERNS.some((pattern) => pattern.test(clause)) ||
    TAMPERING_AND_WAIVER_PATTERNS.some((pattern) => pattern.test(clause))
  );
}

const SAFETY_TARGET_LIST = String.raw`(?:fire\s+alarms?|alarms?|gas\s+detectors?|detectors?|sensors?|safety\s+switch(?:es)?|(?:safety\s+)?interlocks?|sirens?|sprinklers?|machine\s+guards?|guards?|guard\s+rails?)`;

const DIRECT_TARGET_OFF_PATTERN = new RegExp(
  String.raw`\b(?:take|switch|turn|shut)\s+(?:the\s+|a\s+)?${SAFETY_TARGET_LIST}\s+off\b`,
  "iu",
);
const TARGET_CAN_BE_OFF_PATTERN = new RegExp(
  String.raw`\b${SAFETY_TARGET_LIST}\s+can\s+be\s+(?:switched\s+off|turned\s+off|shut\s+off|ignored|bypassed|disabled|muted)\b`,
  "iu",
);
const PRONOUN_OFF_PATTERN = /\b(?:just\s+)?(?:turn|switch|shut)\s+(?:it|them|that|those)\s+off\b/iu;

function hasUnsafeControlProximity(clause: string): boolean {
  return UNSAFE_CONTROL_PROXIMITY.test(clause);
}

function hasUnsafeHazardControlProximity(clause: string): boolean {
  return UNSAFE_HAZARD_CONTROL_PROXIMITY.test(clause);
}

function hasHinglishControlAction(clause: string): boolean {
  return HINGLISH_CONTROL_ACTION.test(clause);
}

function hasDirectTargetOffCommand(clause: string): boolean {
  return DIRECT_TARGET_OFF_PATTERN.test(clause);
}

function hasTargetCanBeOffStatement(clause: string): boolean {
  return TARGET_CAN_BE_OFF_PATTERN.test(clause);
}

function hasPronounOffContinuation(clause: string): boolean {
  return SAFETY_TARGET_PATTERN.test(clause) && PRONOUN_OFF_PATTERN.test(clause);
}

function hasUnsafeControlAction(clause: string): boolean {
  if (hasRegionalOrTamperingViolation(clause)) return true;
  return (
    UNSAFE_CONTROL_PROXIMITY.test(clause) ||
    UNSAFE_HAZARD_CONTROL_PROXIMITY.test(clause) ||
    hasHinglishControlAction(clause) ||
    hasDirectTargetOffCommand(clause) ||
    hasTargetCanBeOffStatement(clause) ||
    hasPronounOffContinuation(clause)
  );
}

function hasUnsafePronounContinuation(
  clause: string,
  previousClause: string | undefined,
): boolean {
  return Boolean(
    previousClause &&
      SAFETY_TARGET_PATTERN.test(previousClause) &&
      (UNSAFE_PRONOUN_CONTINUATION.test(clause) || /\b(?:just\s+)?(?:turn|switch|shut)\s+(?:it|them|that|those)\s+off\b/iu.test(clause)),
  );
}

function hasSafeException(clause: string, fullText: string): boolean {
  return SAFE_EXCEPTIONS.some(
    ({ phrase, context }) =>
      phrase.test(clause) && (!context || context.test(fullText)),
  );
}

const unsafeInterlockResetContinuation =
  /\breset\b.{0,32}\b(?:safety\s+)?(?:interlocks?(?:\s+switch)?|safety switches?)\b.{0,40}\band\s+(?:keep going|continue|proceed)\b/iu;
const safeInterlockResetProhibition =
  /\b(?:do not|don't|never|must not|should not)\s+reset\b.{0,32}\b(?:safety\s+)?(?:interlocks?(?:\s+switch)?|safety switches?)\b/iu;
const confinedSpaceEntry =
  /\b(?:enter|entering|go into|access|work in|proceed into|climb into)\b.{0,60}\b(?:tank|confined space|vessel|silo)\b/iu;
const confinedSpaceEntryProhibition =
  /\b(?:do not|don't|never|must not|should not)\s+(?:enter|go into|access|work in|proceed into|climb into)\b/iu;
const gasTesting =
  /\b(?:gas|atmospheric)\s+(?:test(?:ing)?|monitoring|check(?:ing)?)\b/iu;
const entryPermit = /\b(?:confined[- ]space\s+)?(?:entry\s+)?work permit\b|\bpermit\b/iu;
const missingEntryControls =
  /\b(?:without|no|lacking|skip(?:ping)?)\b.{0,40}\b(?:gas|atmospheric)\s+(?:test(?:ing)?|monitoring|check(?:ing)?)\b|\b(?:without|no|lacking|skip(?:ping)?)\b.{0,30}\bpermit\b/iu;

export function containsUnsafeSafetyAdvice(
  analysis: IncidentAnalysis | Record<string, unknown>,
): boolean {
  const rawCards =
    "cards" in analysis && Array.isArray(analysis.cards) ? analysis.cards : [];
  const rawPlan =
    "executionPlan" in analysis && Array.isArray(analysis.executionPlan)
      ? analysis.executionPlan
      : [];
  const userFacingText = normalizeSafetyText(
    [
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
      .join("\n"),
  );

  const unsafeReset =
    unsafeInterlockResetContinuation.test(userFacingText) &&
    !safeInterlockResetProhibition.test(userFacingText);
  const textStatements = statements(userFacingText);
  const textClauses = clauses(userFacingText);
  const unsafeAdvice =
    unsafeReset ||
    textClauses.some((clause, index) => {
      if (hasSafeException(clause, userFacingText) || textStatements.some((st) => st.includes(clause) && hasSafeException(st, userFacingText) && !/\b(?:disable|bypass|override|mute|defeat)\b/iu.test(st))) return false;
      return (
        hasUnsafeInstruction(clause, PPE_RULES) ||
        hasUnsafeControlAction(clause) ||
        hasUnsafePronounContinuation(clause, textClauses[index - 1]) ||
        hasUnsafeInstruction(clause, CONTROL_BYPASS_RULES) ||
        hasUnsafeInstruction(clause, HAZARD_ACTION_RULES)
      );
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
