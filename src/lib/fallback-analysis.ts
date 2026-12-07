import type {
  IncidentAnalysis,
  SupportedLanguageCode,
} from "./incident-schema";

type FallbackContent = Omit<IncidentAnalysis, "languageCode" | "priorityLevel">;

const fallbackContent: Record<SupportedLanguageCode, FallbackContent> = {
  "en-US": {
    title: "Industrial incident analysis unavailable",
    overview:
      "Automated analysis is temporarily unavailable. Follow your site's approved emergency response plan and contact local emergency services when needed.",
    cards: [
      {
        heading: "Activate the site response plan",
        detail:
          "Use established site procedures and notify the responsible incident coordinator.",
        action: "Review site procedures",
      },
      {
        heading: "Protect people from immediate hazards",
        detail:
          "Keep personnel clear of danger areas and follow instructions from trained responders.",
        action: "Review safety steps",
      },
      {
        heading: "Request qualified assistance",
        detail:
          "Contact the site's designated emergency services using its approved escalation process.",
        action: "Review escalation",
      },
    ],
    executionPlan: [
      "Step 1: Follow the site's approved emergency response plan",
      "Step 2: Notify the designated site incident coordinator",
      "Step 3: Contact local emergency services when required",
    ],
  },
  "mr-IN": {
    title: "औद्योगिक घटनेचे विश्लेषण उपलब्ध नाही",
    overview:
      "स्वयंचलित विश्लेषण तात्पुरते उपलब्ध नाही. आपल्या साइटची मंजूर आपत्कालीन प्रतिसाद योजना पाळा आणि आवश्यक असल्यास स्थानिक आपत्कालीन सेवांशी संपर्क साधा.",
    cards: [
      {
        heading: "साइटचा प्रतिसाद आराखडा सक्रिय करा",
        detail:
          "साइटच्या मंजूर कार्यपद्धती पाळा आणि जबाबदार घटना समन्वयकाला कळवा.",
        action: "साइटची कार्यपद्धती पहा",
      },
      {
        heading: "लोकांना तातडीच्या धोक्यांपासून सुरक्षित ठेवा",
        detail:
          "कर्मचाऱ्यांना धोक्याच्या भागांपासून दूर ठेवा आणि प्रशिक्षित प्रतिसादकांच्या सूचना पाळा.",
        action: "सुरक्षा सूचना पहा",
      },
      {
        heading: "पात्र मदत मागवा",
        detail:
          "साइटच्या मंजूर वाढीव प्रतिसाद प्रक्रियेनुसार नियुक्त आपत्कालीन सेवांशी संपर्क साधा.",
        action: "वाढीव प्रतिसाद पहा",
      },
    ],
    executionPlan: [
      "पायरी १: साइटची मंजूर आपत्कालीन प्रतिसाद योजना पाळा",
      "पायरी २: नियुक्त घटना समन्वयकाला कळवा",
      "पायरी ३: आवश्यक असल्यास स्थानिक आपत्कालीन सेवांशी संपर्क साधा",
    ],
  },
  "hi-IN": {
    title: "औद्योगिक घटना का विश्लेषण उपलब्ध नहीं है",
    overview:
      "स्वचालित विश्लेषण अस्थायी रूप से उपलब्ध नहीं है। अपनी साइट की स्वीकृत आपातकालीन प्रतिक्रिया योजना का पालन करें और आवश्यकता पड़ने पर स्थानीय आपातकालीन सेवाओं से संपर्क करें।",
    cards: [
      {
        heading: "साइट प्रतिक्रिया योजना सक्रिय करें",
        detail:
          "साइट की स्थापित प्रक्रियाओं का पालन करें और जिम्मेदार घटना समन्वयक को सूचित करें।",
        action: "साइट प्रक्रियाएँ देखें",
      },
      {
        heading: "लोगों को तत्काल खतरों से सुरक्षित रखें",
        detail:
          "कर्मचारियों को खतरे वाले क्षेत्रों से दूर रखें और प्रशिक्षित प्रतिक्रिया कर्मियों के निर्देशों का पालन करें।",
        action: "सुरक्षा कदम देखें",
      },
      {
        heading: "योग्य सहायता लें",
        detail:
          "साइट की स्वीकृत वृद्धि प्रक्रिया के अनुसार निर्धारित आपातकालीन सेवाओं से संपर्क करें।",
        action: "वृद्धि प्रक्रिया देखें",
      },
    ],
    executionPlan: [
      "चरण १: साइट की स्वीकृत आपातकालीन प्रतिक्रिया योजना का पालन करें",
      "चरण २: निर्धारित घटना समन्वयक को सूचित करें",
      "चरण ३: आवश्यकता होने पर स्थानीय आपातकालीन सेवाओं से संपर्क करें",
    ],
  },
  "kn-IN": {
    title: "ಕೈಗಾರಿಕಾ ಘಟನೆಯ ವಿಶ್ಲೇಷಣೆ ಲಭ್ಯವಿಲ್ಲ",
    overview:
      "ಸ್ವಯಂಚಾಲಿತ ವಿಶ್ಲೇಷಣೆ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ. ನಿಮ್ಮ ಸ್ಥಳದ ಅನುಮೋದಿತ ತುರ್ತು ಪ್ರತಿಕ್ರಿಯೆ ಯೋಜನೆಯನ್ನು ಅನುಸರಿಸಿ ಮತ್ತು ಅಗತ್ಯವಿದ್ದರೆ ಸ್ಥಳೀಯ ತುರ್ತು ಸೇವೆಗಳನ್ನು ಸಂಪರ್ಕಿಸಿ.",
    cards: [
      {
        heading: "ಸ್ಥಳದ ಪ್ರತಿಕ್ರಿಯೆ ಯೋಜನೆಯನ್ನು ಜಾರಿಗೊಳಿಸಿ",
        detail:
          "ಸ್ಥಳದ ಸ್ಥಾಪಿತ ಕಾರ್ಯವಿಧಾನಗಳನ್ನು ಅನುಸರಿಸಿ ಮತ್ತು ಜವಾಬ್ದಾರಿಯುತ ಘಟನೆ ಸಂಯೋಜಕರಿಗೆ ತಿಳಿಸಿ.",
        action: "ಸ್ಥಳದ ಕಾರ್ಯವಿಧಾನಗಳನ್ನು ಪರಿಶೀಲಿಸಿ",
      },
      {
        heading: "ತಕ್ಷಣದ ಅಪಾಯಗಳಿಂದ ಜನರನ್ನು ರಕ್ಷಿಸಿ",
        detail:
          "ಸಿಬ್ಬಂದಿಯನ್ನು ಅಪಾಯದ ಪ್ರದೇಶಗಳಿಂದ ದೂರವಿರಿಸಿ ಮತ್ತು ತರಬೇತಿ ಪಡೆದ ಪ್ರತಿಕ್ರಿಯಾಕಾರರ ಸೂಚನೆಗಳನ್ನು ಅನುಸರಿಸಿ.",
        action: "ಸುರಕ್ಷತಾ ಕ್ರಮಗಳನ್ನು ಪರಿಶೀಲಿಸಿ",
      },
      {
        heading: "ಅರ್ಹ ಸಹಾಯವನ್ನು ಪಡೆಯಿರಿ",
        detail:
          "ಸ್ಥಳದ ಅನುಮೋದಿತ ಕ್ರಮದಂತೆ ನಿಗದಿತ ತುರ್ತು ಸೇವೆಗಳನ್ನು ಸಂಪರ್ಕಿಸಿ.",
        action: "ಮುಂದಿನ ಕ್ರಮವನ್ನು ಪರಿಶೀಲಿಸಿ",
      },
    ],
    executionPlan: [
      "ಹಂತ ೧: ಸ್ಥಳದ ಅನುಮೋದಿತ ತುರ್ತು ಪ್ರತಿಕ್ರಿಯೆ ಯೋಜನೆಯನ್ನು ಅನುಸರಿಸಿ",
      "ಹಂತ ೨: ನಿಗದಿತ ಘಟನೆ ಸಂಯೋಜಕರಿಗೆ ತಿಳಿಸಿ",
      "ಹಂತ ೩: ಅಗತ್ಯವಿದ್ದರೆ ಸ್ಥಳೀಯ ತುರ್ತು ಸೇವೆಗಳನ್ನು ಸಂಪರ್ಕಿಸಿ",
    ],
  },
};

export function createFallbackAnalysis(
  languageCode: SupportedLanguageCode = "en-US",
): IncidentAnalysis {
  return {
    languageCode,
    priorityLevel: "HIGH",
    ...fallbackContent[languageCode],
  };
}
