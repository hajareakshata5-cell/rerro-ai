import type { SupportedLanguageCode } from "./incident-schema";

export type UiLanguage = "mr" | "hi" | "kn" | "en";
export type LanguageSelection = "auto" | UiLanguage;

export interface OperatorCopy {
  mainLabel: string;
  responseLanguageLabel: string;
  skipToMain: string;
  headerBadge: string;
  headerSubtitle: string;
  headerTag: string;
  inputHeading: string;
  inputHelp: string;
  promptLabel: string;
  pasteHint: string;
  analyze: string;
  analyzing: string;
  voiceInput: string;
  listening: string;
  speechUnavailable: string;
  speechRecognitionFailed: string;
  attachPhoto: string;
  removePhoto: string;
  imageTypeError: string;
  imageSizeError: string;
  imageReadError: string;
  imageDecodeError: string;
  resultHeading: string;
  priority: string;
  analysisSourceLabel: string;
  schemaVerified: string;
  offlineFallback: string;
  listenToResponse: string;
  stopSpeaking: string;
  actionsHeading: string;
  responsePlanTitle: string;
  previewResponsePlan: string;
  simulating: string;
  readyToPreview: string;
  previewComplete: string;
  checklistHeading: string;
  checklistItems: readonly [string, string, string, string];
  humanReviewNotice: string;
  exportMarkdown: string;
  exportJson: string;
  printReport: string;
  reportTitle: string;
  siteLeadSignoff: string;
  generatedAt: string;
}

export const languageOptions: ReadonlyArray<{
  id: LanguageSelection;
  label: string;
  lang: UiLanguage;
}> = [
  { id: "auto", label: "⚡ Auto Detect", lang: "en" },
  { id: "mr", label: "मराठी", lang: "mr" },
  { id: "en", label: "English", lang: "en" },
  { id: "kn", label: "ಕನ್ನಡ", lang: "kn" },
  { id: "hi", label: "हिंदी", lang: "hi" },
];

export const languageCodeById: Record<UiLanguage, SupportedLanguageCode> = {
  mr: "mr-IN",
  hi: "hi-IN",
  kn: "kn-IN",
  en: "en-US",
};

export const languageIdByCode: Record<SupportedLanguageCode, UiLanguage> = {
  "mr-IN": "mr",
  "hi-IN": "hi",
  "kn-IN": "kn",
  "en-US": "en",
};

export const placeholders: Record<LanguageSelection, string> = {
  auto: "कोणत्याही भाषेत औद्योगिक घटनेचे वर्णन करा / Describe an industrial incident in any language...",
  mr: "औद्योगिक घटनेचे वर्णन करा किंवा Ctrl+V ने संबंधित फोटो पेस्ट करा...",
  hi: "औद्योगिक घटना का वर्णन करें या Ctrl+V से संबंधित फोटो पेस्ट करें...",
  kn: "ಕೈಗಾರಿಕಾ ಘಟನೆಯನ್ನು ವಿವರಿಸಿ ಅಥವಾ Ctrl+V ಬಳಸಿ ಸಂಬಂಧಿತ ಫೋಟೋ ಅಂಟಿಸಿ...",
  en: "Describe an industrial safety incident or paste a related photo with Ctrl+V...",
};

export const operatorCopy: Record<UiLanguage, OperatorCopy> = {
  mr: {
    mainLabel: "RERRO औद्योगिक सुरक्षा प्रतिसाद",
    responseLanguageLabel: "प्रतिसादाची भाषा",
    skipToMain: "मुख्य सामग्रीवर जा",
    headerBadge: "RERRO सुरक्षा पडताळणी",
    headerSubtitle: "औद्योगिक सुरक्षा आणि आपत्कालीन प्रतिसाद",
    headerTag: "बहुभाषिक औद्योगिक घटना विश्लेषण",
    inputHeading: "औद्योगिक सुरक्षा घटना अहवाल",
    inputHelp: "घटनेचे वर्णन करा; RERRO संरचित सुरक्षा प्रतिसाद तयार करेल.",
    promptLabel: "औद्योगिक सुरक्षा घटनेचे वर्णन करा",
    pasteHint: "Ctrl+V: फोटो पेस्ट करा",
    analyze: "घटनेचे विश्लेषण करा",
    analyzing: "विश्लेषण करत आहे...",
    voiceInput: "आवाजाने माहिती द्या",
    listening: "ऐकत आहे",
    speechUnavailable: "या ब्राउझरमध्ये आवाज ओळख उपलब्ध नाही.",
    speechRecognitionFailed: "आवाज इनपुट सुरू होऊ शकले नाही. पुन्हा प्रयत्न करा.",
    attachPhoto: "फोटो जोडा",
    removePhoto: "अपलोड केलेला फोटो हटवा",
    imageTypeError: "फक्त JPEG, PNG किंवा WebP फोटो जोडा.",
    imageSizeError: "फोटोचा आकार १० MB पेक्षा कमी असावा.",
    imageReadError: "फोटो वाचता आला नाही. पुन्हा प्रयत्न करा.",
    imageDecodeError: "फोटो प्रक्रिया करता आली नाही. दुसरा फोटो वापरा.",
    resultHeading: "घटना प्रतिसाद",
    priority: "प्राधान्य",
    analysisSourceLabel: "स्थिती",
    schemaVerified: "स्कीमा पडताळली",
    offlineFallback: "ऑफलाइन / पर्यायी मार्गदर्शन",
    listenToResponse: "प्रतिसाद ऐका",
    stopSpeaking: "आवाज थांबवा",
    actionsHeading: "प्रतिसाद कृती",
    responsePlanTitle: "औद्योगिक प्रतिसाद आराखडा",
    previewResponsePlan: "प्रतिसाद आराखडा पहा",
    simulating: "पूर्वावलोकन सुरू आहे...",
    readyToPreview: "प्रतिसाद आराखड्यातील पायऱ्या पाहण्यासाठी तयार.",
    previewComplete: "औद्योगिक प्रतिसाद आराखड्याचे पूर्वावलोकन पूर्ण.",
    checklistHeading: "औद्योगिक आपत्कालीन झटपट तपासणीसूची",
    checklistItems: [
      "लोकांना तातडीच्या धोक्यांपासून दूर हलवा.",
      "आवश्यक PPE आणि मंजूर साइट प्रक्रिया पाळा.",
      "घटना प्रमुख आणि प्रशिक्षित प्रतिसादकांना कळवा.",
      "गरज असल्यास स्थानिक आपत्कालीन सेवांशी संपर्क करा.",
    ],
    humanReviewNotice:
      "मानवी पडताळणी आवश्यक: हे AI-आधारित निर्णय-साहाय्य आहे. साइटच्या आपत्कालीन प्रतिसाद प्रमुखाकडून मार्गदर्शन पडताळा आणि मंजूर कार्यपद्धती पाळा.",
    exportMarkdown: "अहवाल निर्यात करा (.md)",
    exportJson: "JSON निर्यात करा",
    printReport: "अहवाल छापा",
    reportTitle: "RERRO औद्योगिक घटना अहवाल",
    siteLeadSignoff: "साइट घटना प्रमुखाची पडताळणी व स्वाक्षरी",
    generatedAt: "तयार केले",
  },
  hi: {
    mainLabel: "RERRO औद्योगिक सुरक्षा प्रतिक्रिया",
    responseLanguageLabel: "प्रतिक्रिया की भाषा",
    skipToMain: "मुख्य सामग्री पर जाएं",
    headerBadge: "RERRO सुरक्षा ट्रायेज",
    headerSubtitle: "औद्योगिक सुरक्षा और आपातकालीन प्रतिक्रिया",
    headerTag: "बहुभाषी औद्योगिक घटना विश्लेषण",
    inputHeading: "औद्योगिक सुरक्षा घटना रिपोर्ट",
    inputHelp: "घटना का विवरण दें; RERRO संरचित सुरक्षा प्रतिक्रिया देगा।",
    promptLabel: "औद्योगिक सुरक्षा घटना का विवरण दें",
    pasteHint: "Ctrl+V: फोटो चिपकाएँ",
    analyze: "घटना का विश्लेषण करें",
    analyzing: "विश्लेषण किया जा रहा है...",
    voiceInput: "बोलकर जानकारी दें",
    listening: "सुन रहा है",
    speechUnavailable: "इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है।",
    speechRecognitionFailed: "आवाज़ इनपुट शुरू नहीं हो सका। फिर से प्रयास करें।",
    attachPhoto: "फोटो जोड़ें",
    removePhoto: "अपलोड की गई तस्वीर हटाएं",
    imageTypeError: "केवल JPEG, PNG या WebP तस्वीरें जोड़ें।",
    imageSizeError: "तस्वीर का आकार १० MB से कम होना चाहिए।",
    imageReadError: "तस्वीर पढ़ी नहीं जा सकी। फिर से प्रयास करें।",
    imageDecodeError: "तस्वीर संसाधित नहीं हो सकी। दूसरी तस्वीर आज़माएँ।",
    resultHeading: "घटना प्रतिक्रिया",
    priority: "प्राथमिकता",
    analysisSourceLabel: "स्थिति",
    schemaVerified: "स्कीमा सत्यापित",
    offlineFallback: "ऑफ़लाइन / वैकल्पिक मार्गदर्शन",
    listenToResponse: "जवाब सुनें",
    stopSpeaking: "आवाज़ रोकें",
    actionsHeading: "प्रतिक्रिया कार्रवाइयाँ",
    responsePlanTitle: "औद्योगिक प्रतिक्रिया योजना",
    previewResponsePlan: "प्रतिक्रिया योजना देखें",
    simulating: "पूर्वावलोकन चल रहा है...",
    readyToPreview: "प्रतिक्रिया योजना के चरण देखने के लिए तैयार।",
    previewComplete: "औद्योगिक प्रतिक्रिया योजना का पूर्वावलोकन पूरा हुआ।",
    checklistHeading: "औद्योगिक आपातकालीन त्वरित जाँचसूची",
    checklistItems: [
      "लोगों को तत्काल खतरों से दूर ले जाएँ।",
      "आवश्यक PPE और स्वीकृत साइट प्रक्रियाओं का पालन करें।",
      "घटना प्रमुख और प्रशिक्षित प्रतिक्रिया कर्मियों को सूचित करें।",
      "आवश्यकता होने पर स्थानीय आपातकालीन सेवाओं से संपर्क करें।",
    ],
    humanReviewNotice:
      "मानवीय समीक्षा आवश्यक: यह AI-आधारित निर्णय सहायता है। साइट के आपातकालीन प्रतिक्रिया प्रमुख से मार्गदर्शन सत्यापित करें और स्वीकृत प्रक्रियाओं का पालन करें।",
    exportMarkdown: "रिपोर्ट निर्यात करें (.md)",
    exportJson: "JSON निर्यात करें",
    printReport: "रिपोर्ट प्रिंट करें",
    reportTitle: "RERRO औद्योगिक घटना रिपोर्ट",
    siteLeadSignoff: "साइट घटना प्रमुख की समीक्षा और हस्ताक्षर",
    generatedAt: "तैयार किया गया",
  },
  kn: {
    mainLabel: "RERRO ಕೈಗಾರಿಕಾ ಸುರಕ್ಷತಾ ಪ್ರತಿಕ್ರಿಯೆ",
    responseLanguageLabel: "ಪ್ರತಿಕ್ರಿಯೆಯ ಭಾಷೆ",
    skipToMain: "ಮುಖ್ಯ ವಿಷ್ಯಕ್ಕೆ ಹгослави",
    headerBadge: "RERRO ಸುರಕ್ಷತಾ ಟ್ರಯೇಜ್",
    headerSubtitle: "ಕೈಗಾರಿಕಾ ಸುರಕ್ಷತೆ ಮತ್ತು ತುರ್ತು ಪ್ರತಿಕ್ರಿಯೆ",
    headerTag: "ಬಹುಭಾಷಾ ಕೈಗಾರಿಕಾ ಘಟನೆ ವಿಶ್ಲೇಷಣೆ",
    inputHeading: "ಕೈಗಾರಿಕಾ ಸುರಕ್ಷತಾ ಘಟನೆ ವರದಿ",
    inputHelp: "ಘಟನೆಯನ್ನು ವಿವರಿಸಿ; RERRO ಕ್ರಮಬದ್ಧ ಸುರಕ್ಷತಾ ಪ್ರತಿಕ್ರಿಯೆ ನೀಡುತ್ತದೆ.",
    promptLabel: "ಕೈಗಾರಿಕಾ ಸುರಕ್ಷತಾ ಘಟನೆಯನ್ನು ವಿವರಿಸಿ",
    pasteHint: "Ctrl+V: ಫೋಟೋ ಅಂಟಿಸಿ",
    analyze: "ಘಟನೆಯನ್ನು ವಿಶ್ಲೇಷಿಸಿ",
    analyzing: "ವಿಶ್ಲೇಷಿಸಲಾಗುತ್ತಿದೆ...",
    voiceInput: "ಧ್ವನಿಯ ಮೂಲಕ ಹೇಳಿ",
    listening: "ಕೇಳುತ್ತಿದೆ",
    speechUnavailable: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ.",
    speechRecognitionFailed: "ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಪ್ರಾರಂಭವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    attachPhoto: "ಫೋಟೋ ಸೇರಿಸಿ",
    removePhoto: "ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಚಿತ್ರ ತೆಗೆದುಹಾಕಿ",
    imageTypeError: "JPEG, PNG ಅಥವಾ WebP ಚಿತ್ರಗಳನ್ನು ಮಾತ್ರ ಸೇರಿಸಿ.",
    imageSizeError: "ಚಿತ್ರದ ಗಾತ್ರ ೧೦ MB ಗಿಂತ ಕಡಿಮೆ ಇರಬೇಕು.",
    imageReadError: "ಚಿತ್ರವನ್ನು ಓದಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    imageDecodeError: "ಚಿತ್ರವನ್ನು ಸಂಸ್ಕರಿಸಲಾಗಲಿಲ್ಲ. ಬೇರೆ ಚಿತ್ರ ಪ್ರಯತ್ನಿಸಿ.",
    resultHeading: "ಘಟನೆ ಪ್ರತಿಕ್ರಿಯೆ",
    priority: "ಆದ್ಯತೆ",
    analysisSourceLabel: "ಸ್ಥಿತಿ",
    schemaVerified: "ಸ್ಕೀಮಾ ಪರಿಶೀಲಿಸಲಾಗಿದೆ",
    offlineFallback: "ಆಫ್‌ಲೈನ್ / ಪರ್ಯಾಯ ಮಾರ್ಗದರ್ಶನ",
    listenToResponse: "ಪ್ರತಿಕ್ರಿಯೆಯನ್ನು ಆಲಿಸಿ",
    stopSpeaking: "ಧ್ವನಿಯನ್ನು ನಿಲ್ಲಿಸಿ",
    actionsHeading: "ಪ್ರತಿಕ್ರಿಯೆ ಕ್ರಮಗಳು",
    responsePlanTitle: "ಕೈಗಾರಿಕಾ ಪ್ರತಿಕ್ರಿಯೆ ಯೋಜನೆ",
    previewResponsePlan: "ಪ್ರತಿಕ್ರಿಯೆ ಯೋಜನೆ ವೀಕ್ಷಿಸಿ",
    simulating: "ಪೂರ್ವವೀಕ್ಷಣೆ ನಡೆಯುತ್ತಿದೆ...",
    readyToPreview: "ಪ್ರತಿಕ್ರಿಯೆ ಯೋಜನೆಯ ಹಂತಗಳನ್ನು ವೀಕ್ಷಿಸಲು ಸಿದ್ಧವಾಗಿದೆ.",
    previewComplete: "ಕೈಗಾರಿಕಾ ಪ್ರತಿಕ್ರಿಯೆ ಯೋಜನೆಯ ಪೂರ್ವವೀಕ್ಷಣೆ ಪೂರ್ಣಗೊಂಡಿದೆ.",
    checklistHeading: "ಕೈಗಾರಿಕಾ ತುರ್ತು ತ್ವರಿತ ಪರಿಶೀಲನಾ ಪಟ್ಟಿ",
    checklistItems: [
      "ಜನರನ್ನು ತಕ್ಷಣದ ಅಪಾಯಗಳಿಂದ ದೂರ ಸರಿಸಿ.",
      "ಅಗತ್ಯ PPE ಮತ್ತು ಅನುಮೋದಿತ ಸ್ಥಳದ ಕ್ರಮಗಳನ್ನು ಅನುಸರಿಸಿ.",
      "ಘಟನೆ ಮುಖ್ಯಸ್ಥರು ಮತ್ತು ತರಬೇತಿ ಪಡೆದ ಪ್ರತಿಕ್ರಿಯಾಕಾರರಿಗೆ ತಿಳಿಸಿ.",
      "ಅಗತ್ಯವಿದ್ದರೆ ಸ್ಥಳೀಯ ತುರ್ತು ಸೇವೆಗಳನ್ನು ಸಂಪರ್ಕಿಸಿ.",
    ],
    humanReviewNotice:
      "ಮಾನವ ಪರಿಶೀಲನೆ ಅಗತ್ಯ: ಇದು AI ಆಧಾರಿತ ನಿರ್ಧಾರ ಸಹಾಯ ಮಾತ್ರ. ಸ್ಥಳದ ತುರ್ತು ಪ್ರತಿಕ್ರಿಯೆ ಮುಖ್ಯಸ್ಥರಿಂದ ಮಾರ್ಗದರ್ಶನವನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಅನುಮೋದಿತ ಕಾರ್ಯವಿಧಾನಗಳನ್ನು ಅನುಸರಿಸಿ.",
    exportMarkdown: "ವರದಿಯನ್ನು ರಫ್ತು ಮಾಡಿ (.md)",
    exportJson: "JSON ರಫ್ತು ಮಾಡಿ",
    printReport: "ವರದಿಯನ್ನು ಮುದ್ರಿಸಿ",
    reportTitle: "RERRO ಕೈಗಾರಿಕಾ ಘಟನೆ ವರದಿ",
    siteLeadSignoff: "ಸ್ಥಳದ ಘಟನೆ ಮುಖ್ಯಸ್ಥರ ಪರಿಶೀಲನೆ ಮತ್ತು ಸಹಿ",
    generatedAt: "ರಚಿಸಿದ ಸಮಯ",
  },
  en: {
    mainLabel: "RERRO industrial safety response",
    responseLanguageLabel: "Response language",
    skipToMain: "Skip to main content",
    headerBadge: "RERRO Safety Triage",
    headerSubtitle: "Industrial Safety & Emergency Response",
    headerTag: "Multilingual Industrial Incident Analysis",
    inputHeading: "Industrial Safety Incident Report",
    inputHelp: "Describe the incident; RERRO will prepare a structured safety response.",
    promptLabel: "Describe the industrial safety incident",
    pasteHint: "Ctrl+V: paste a photo",
    analyze: "Analyze Incident",
    analyzing: "Analyzing...",
    voiceInput: "Voice Input",
    listening: "Listening",
    speechUnavailable: "Voice recognition is unavailable in this browser.",
    speechRecognitionFailed: "Voice input could not start. Please try again.",
    attachPhoto: "Attach Photo",
    removePhoto: "Remove uploaded photo",
    imageTypeError: "Attach a JPEG, PNG, or WebP image.",
    imageSizeError: "Image must be smaller than 10 MB.",
    imageReadError: "The image could not be read. Please try again.",
    imageDecodeError: "The image could not be processed. Try another image.",
    resultHeading: "Incident Response",
    priority: "Priority",
    analysisSourceLabel: "Analysis source",
    schemaVerified: "Schema Verified",
    offlineFallback: "Offline / Fallback Guidance",
    listenToResponse: "Listen to response",
    stopSpeaking: "Stop speaking",
    actionsHeading: "Response Actions",
    responsePlanTitle: "Industrial Response Plan",
    previewResponsePlan: "Preview Response Plan",
    simulating: "Previewing...",
    readyToPreview: "Ready to preview response plan steps.",
    previewComplete: "Industrial response plan preview complete.",
    checklistHeading: "Industrial Emergency Quick-Checklist",
    checklistItems: [
      "Move people away from immediate hazards.",
      "Use required PPE and follow approved site procedures.",
      "Notify the incident lead and trained responders.",
      "Contact local emergency services when needed.",
    ],
    humanReviewNotice:
      "Human review required: this is AI decision support only. Verify guidance with the site incident lead and follow approved procedures.",
    exportMarkdown: "Export Incident Report (.md)",
    exportJson: "Export JSON",
    printReport: "Print Report",
    reportTitle: "RERRO Industrial Incident Report",
    siteLeadSignoff: "Site incident lead review and sign-off",
    generatedAt: "Generated",
  },
};
