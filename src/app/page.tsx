"use client";

import { useEffect, useRef, useState } from "react";
import NextImage from "next/image";
import {
  ShieldAlert,
  Send,
  Activity,
  Zap,
  CheckCircle2,
  Terminal,
  Layers,
  Play,
  Mic,
  MicOff,
  Image as ImageIcon,
  X,
  Volume2,
  VolumeX,
  ClipboardPaste,
  Sparkles,
  Globe2,
} from "lucide-react";
import { createFallbackAnalysis } from "@/lib/fallback-analysis";
import {
  detectLanguageCode,
  type SupportedLanguageCode,
  parseIncidentAnalysis,
  type IncidentAnalysis,
} from "@/lib/incident-schema";

interface SpeechRecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

const languageOptions = [
  { id: "auto", label: "⚡ Auto Detect", code: "auto", speechLang: "mr-IN" },
  { id: "mr", label: "मराठी", code: "mr-IN", speechLang: "mr-IN" },
  { id: "en", label: "English", code: "en-US", speechLang: "en-IN" },
  { id: "kn", label: "ಕನ್ನಡ", code: "kn-IN", speechLang: "kn-IN" },
  { id: "hi", label: "हिंदी", code: "hi-IN", speechLang: "hi-IN" },
] as const;

const languageIdByCode: Record<SupportedLanguageCode, "mr" | "hi" | "kn" | "en"> =
  {
    "mr-IN": "mr",
    "hi-IN": "hi",
    "kn-IN": "kn",
    "en-US": "en",
  };

const operatorCopy = {
  mr: {
    analyze: "घटनेचे विश्लेषण करा",
    analyzing: "विश्लेषण करत आहे...",
    voiceInput: "आवाजाने माहिती द्या",
    listening: "ऐकत आहे",
    speechUnavailable: "या ब्राउझरमध्ये आवाज ओळख उपलब्ध नाही.",
    speechRecognitionFailed: "आवाज इनपुट सुरू होऊ शकले नाही. पुन्हा प्रयत्न करा.",
    attachPhoto: "फोटो जोडा",
    removePhoto: "अपलोड केलेला फोटो हटवा",
    listenToResponse: "प्रतिसाद ऐका",
    stopSpeaking: "आवाज थांबवा",
    priority: "प्राधान्य",
    schemaVerified: "स्कीमा पडताळली",
    offlineFallback: "ऑफलाइन / पर्यायी मार्गदर्शन",
    previewResponsePlan: "प्रतिसाद आराखडा पहा",
    simulating: "प्रात्यक्षिक सुरू आहे...",
    responsePlanTitle: "औद्योगिक प्रतिसाद आराखडा",
    readyToPreview: "प्रतिसाद आराखड्यातील पायऱ्या पाहण्यासाठी तयार.",
    previewComplete: "औद्योगिक प्रतिसाद आराखड्याचे पूर्वावलोकन पूर्ण.",
    humanReviewNotice:
      "मानवी पडताळणी आवश्यक: हे AI-आधारित निर्णय-साहाय्य आहे. साइटच्या आपत्कालीन प्रतिसाद प्रमुखाकडून मार्गदर्शन पडताळा आणि मंजूर कार्यपद्धती पाळा.",
  },
  hi: {
    analyze: "घटना का विश्लेषण करें",
    analyzing: "विश्लेषण किया जा रहा है...",
    voiceInput: "बोलकर जानकारी दें",
    listening: "सुन रहा है",
    speechUnavailable: "इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है।",
    speechRecognitionFailed: "आवाज़ इनपुट शुरू नहीं हो सका। फिर से प्रयास करें।",
    attachPhoto: "फोटो जोड़ें",
    removePhoto: "अपलोड की गई तस्वीर हटाएं",
    listenToResponse: "जवाब सुनें",
    stopSpeaking: "आवाज़ रोकें",
    priority: "प्राथमिकता",
    schemaVerified: "स्कीमा सत्यापित",
    offlineFallback: "ऑफ़लाइन / वैकल्पिक मार्गदर्शन",
    previewResponsePlan: "प्रतिक्रिया योजना देखें",
    simulating: "पूर्वावलोकन चल रहा है...",
    responsePlanTitle: "औद्योगिक प्रतिक्रिया योजना",
    readyToPreview: "प्रतिक्रिया योजना के चरण देखने के लिए तैयार।",
    previewComplete: "औद्योगिक प्रतिक्रिया योजना का पूर्वावलोकन पूरा हुआ।",
    humanReviewNotice:
      "मानवीय समीक्षा आवश्यक: यह AI-आधारित निर्णय सहायता है। साइट के आपातकालीन प्रतिक्रिया प्रमुख से मार्गदर्शन सत्यापित करें और स्वीकृत प्रक्रियाओं का पालन करें।",
  },
  kn: {
    analyze: "ಘಟನೆಯನ್ನು ವಿಶ್ಲೇಷಿಸಿ",
    analyzing: "ವಿಶ್ಲೇಷಿಸಲಾಗುತ್ತಿದೆ...",
    voiceInput: "ಧ್ವನಿಯ ಮೂಲಕ ಹೇಳಿ",
    listening: "ಕೇಳುತ್ತಿದೆ",
    speechUnavailable: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ.",
    speechRecognitionFailed: "ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಪ್ರಾರಂಭವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    attachPhoto: "ಫೋಟೋ ಸೇರಿಸಿ",
    removePhoto: "ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಚಿತ್ರ ತೆಗೆದುಹಾಕಿ",
    listenToResponse: "ಪ್ರತಿಕ್ರಿಯೆಯನ್ನು ಆಲಿಸಿ",
    stopSpeaking: "ಧ್ವನಿಯನ್ನು ನಿಲ್ಲಿಸಿ",
    priority: "ಆದ್ಯತೆ",
    schemaVerified: "ಸ್ಕೀಮಾ ಪರಿಶೀಲಿಸಲಾಗಿದೆ",
    offlineFallback: "ಆಫ್‌ಲೈನ್ / ಪರ್ಯಾಯ ಮಾರ್ಗದರ್ಶನ",
    previewResponsePlan: "ಪ್ರತಿಕ್ರಿಯೆ ಯೋಜನೆ ವೀಕ್ಷಿಸಿ",
    simulating: "ಪೂರ್ವವೀಕ್ಷಣೆ ನಡೆಯುತ್ತಿದೆ...",
    responsePlanTitle: "ಕೈಗಾರಿಕಾ ಪ್ರತಿಕ್ರಿಯೆ ಯೋಜನೆ",
    readyToPreview: "ಪ್ರತಿಕ್ರಿಯೆ ಯೋಜನೆಯ ಹಂತಗಳನ್ನು ವೀಕ್ಷಿಸಲು ಸಿದ್ಧವಾಗಿದೆ.",
    previewComplete: "ಕೈಗಾರಿಕಾ ಪ್ರತಿಕ್ರಿಯೆ ಯೋಜನೆಯ ಪೂರ್ವವೀಕ್ಷಣೆ ಪೂರ್ಣಗೊಂಡಿದೆ.",
    humanReviewNotice:
      "ಮಾನವ ಪರಿಶೀಲನೆ ಅಗತ್ಯ: ಇದು AI ಆಧಾರಿತ ನಿರ್ಧಾರ ಸಹಾಯ ಮಾತ್ರ. ಸ್ಥಳದ ತುರ್ತು ಪ್ರತಿಕ್ರಿಯೆ ಮುಖ್ಯಸ್ಥರಿಂದ ಮಾರ್ಗದರ್ಶನವನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಅನುಮೋದಿತ ಕಾರ್ಯವಿಧಾನಗಳನ್ನು ಅನುಸರಿಸಿ.",
  },
  en: {
    analyze: "Analyze Incident",
    analyzing: "Analyzing...",
    voiceInput: "Voice Input",
    listening: "Listening",
    speechUnavailable: "Voice recognition is unavailable in this browser.",
    speechRecognitionFailed: "Voice input could not start. Please try again.",
    attachPhoto: "Attach Photo",
    removePhoto: "Remove uploaded photo",
    listenToResponse: "Listen to response",
    stopSpeaking: "Stop speaking",
    priority: "Priority",
    schemaVerified: "Schema Verified",
    offlineFallback: "Offline / Fallback Guidance",
    previewResponsePlan: "Preview Response Plan",
    simulating: "Previewing...",
    responsePlanTitle: "Industrial Response Plan",
    readyToPreview: "Ready to preview response plan steps.",
    previewComplete: "Industrial response plan preview complete.",
    humanReviewNotice:
      "Human review required: this is AI decision support only. Verify guidance with the site incident lead and follow approved procedures.",
  },
} as const;

const placeholders: Record<string, string> = {
  auto: "कोणत्याही भाषेत औद्योगिक घटनेचे वर्णन करा / Describe an industrial incident in any language...",
  mr: "औद्योगिक घटनेचे वर्णन करा किंवा Ctrl+V ने संबंधित फोटो पेस्ट करा...",
  hi: "औद्योगिक घटना का वर्णन करें या Ctrl+V से संबंधित फोटो पेस्ट करें...",
  kn: "ಕೈಗಾರಿಕಾ ಘಟನೆಯನ್ನು ವಿವರಿಸಿ ಅಥವಾ Ctrl+V ಬಳಸಿ ಸಂಬಂಧಿತ ಫೋಟೋ ಅಂಟಿಸಿ...",
  en: "Describe an industrial safety incident or paste a related photo with Ctrl+V...",
};

const languageCodeById = {
  mr: "mr-IN",
  en: "en-US",
  kn: "kn-IN",
  hi: "hi-IN",
} as const;

// Background Automatic Image Compression Helper (< 200 KB instant optimization)
const compressImage = (
  base64Str: string,
  maxWidth = 1024,
  maxHeight = 1024,
): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement("canvas");
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.75));
    };
    img.onerror = () => resolve(base64Str);
  });
};

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [usedVoiceInput, setUsedVoiceInput] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<IncidentAnalysis | null>(null);
  const [isVerifiedLive, setIsVerifiedLive] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [simulationLogs, setSimulationLogs] = useState<string[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const simulationTimerIdsRef = useRef<number[]>([]);

  // Dynamic Language Selection State (Auto + Specific Indian Regional Languages)
  const [selectedLang, setSelectedLang] = useState<
    "auto" | "mr" | "en" | "kn" | "hi"
  >("auto");
  const activeLanguage =
    selectedLang === "auto"
      ? languageIdByCode[data?.languageCode ?? "en-US"]
      : selectedLang;
  const activeCopy = operatorCopy[activeLanguage];
  const resultCopy = data
    ? operatorCopy[languageIdByCode[data.languageCode]]
    : activeCopy;

  useEffect(() => {
    return () => {
      simulationTimerIdsRef.current.forEach((timerId) =>
        window.clearTimeout(timerId),
      );
      simulationTimerIdsRef.current = [];
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      recognition?.stop();
    };
  }, []);

  const clearSimulationTimers = () => {
    simulationTimerIdsRef.current.forEach((timerId) =>
      window.clearTimeout(timerId),
    );
    simulationTimerIdsRef.current = [];
  };

  // Ctrl + V Paste Image with Auto-Compression
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf("image") !== -1) {
          const blob = items[i].getAsFile();
          if (blob) {
            const reader = new FileReader();
            reader.onloadend = async () => {
              const rawBase64 = reader.result as string;
              const optimized = await compressImage(rawBase64);
              setImagePreview(optimized);
            };
            reader.readAsDataURL(blob);
            e.preventDefault();
            break;
          }
        }
      }
    }
  };

  // Voice Input with Dynamic Language Sync
  const toggleListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current?.stop();
      } catch (error: unknown) {
        console.error("Speech recognition could not stop:", error);
        setErrorMessage(activeCopy.speechRecognitionFailed);
      } finally {
        recognitionRef.current = null;
        setIsRecording(false);
      }
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setErrorMessage(activeCopy.speechUnavailable);
      return;
    }

    setErrorMessage(null);
    try {
      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;

      // Dynamic Speech Recognition Language Binding
      const currentOpt = languageOptions.find((opt) => opt.id === selectedLang);
      recognition.lang = currentOpt ? currentOpt.speechLang : "mr-IN";

      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        if (recognitionRef.current === recognition) setIsRecording(true);
      };
      recognition.onend = () => {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
          setIsRecording(false);
        }
      };
      recognition.onerror = () => {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
          setIsRecording(false);
          setErrorMessage(activeCopy.speechRecognitionFailed);
        }
      };

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setUsedVoiceInput(true);
        setErrorMessage(null);
      };

      recognition.start();
    } catch (error: unknown) {
      console.error("Speech recognition could not start:", error);
      recognitionRef.current = null;
      setIsRecording(false);
      setErrorMessage(activeCopy.speechRecognitionFailed);
    }
  };

  // Voice Output (Auto Language Text-to-Speech)
  const speakText = (text: string, langCode?: string) => {
    if (!window.speechSynthesis) return;

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);

    // Auto detect language based on returned schema or selected pill
    if (langCode) {
      utterance.lang = langCode;
    } else if (selectedLang !== "auto") {
      const active = languageOptions.find((l) => l.id === selectedLang);
      utterance.lang = active ? active.code : "mr-IN";
    } else if (/[\u0C80-\u0CFF]/.test(text)) {
      utterance.lang = "kn-IN";
    } else if (/[\u0900-\u097F]/.test(text)) {
      utterance.lang = "mr-IN";
    } else {
      utterance.lang = "en-US";
    }

    utterance.rate = 0.95;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  // File Upload with Auto-Compression
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const rawBase64 = reader.result as string;
        const optimized = await compressImage(rawBase64);
        setImagePreview(optimized);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Analyze the incident using the selected or detected language code.
  const handleAnalyze = async () => {
    if (!prompt.trim() && !imagePreview) return;
    setLoading(true);
    setErrorMessage(null);
    clearSimulationTimers();
    setIsSimulating(false);
    setSimulationLogs([]);
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setIsSpeaking(false);
    const requestedLanguageCode =
      selectedLang === "auto"
        ? detectLanguageCode(prompt)
        : languageCodeById[selectedLang];

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          image: imagePreview ?? "",
          languageCode: requestedLanguageCode,
        }),
      });

      let json: unknown;
      try {
        json = await res.json();
      } catch {
        throw new Error("The incident analysis API returned invalid JSON.");
      }
      if (!res.ok) {
        const apiError =
          typeof json === "object" &&
          json !== null &&
          "error" in json &&
          typeof json.error === "string"
            ? json.error
            : `Request failed with status ${res.status}.`;
        throw new Error(apiError);
      }
      const analysis = parseIncidentAnalysis(json);
      if (!analysis) {
        throw new Error("The incident analysis response did not match the schema.");
      }
      if (analysis.languageCode !== requestedLanguageCode) {
        throw new Error("The incident analysis language did not match the request.");
      }
      setData(analysis);
      setIsVerifiedLive(
        res.headers.get("X-RERRO-Analysis-Source") === "live",
      );

      if (usedVoiceInput) {
        speakText(
          `${analysis.title}. ${analysis.overview}`,
          analysis.languageCode,
        );
      }
    } catch (error: unknown) {
      console.error("Client fetch error:", error);
      const fallback = createFallbackAnalysis(requestedLanguageCode);
      setData(fallback);
      setIsVerifiedLive(false);
      setErrorMessage(fallback.overview);
    } finally {
      setLoading(false);
      setUsedVoiceInput(false);
    }
  };

  const runSimulation = () => {
    if (!data?.executionPlan?.length) return;
    clearSimulationTimers();
    setIsSimulating(true);
    setSimulationLogs([]);

    data.executionPlan.forEach((step, index) => {
      const timerId = window.setTimeout(
        () => {
          setSimulationLogs((prev) => [...prev, `[EXEC-NODE] ${step}`]);
          if (index === data.executionPlan.length - 1) {
            const completionTimerId = window.setTimeout(() => {
              setSimulationLogs((prev) => [
                ...prev,
                `✓ ${operatorCopy[languageIdByCode[data.languageCode]].previewComplete}`,
              ]);
              setIsSimulating(false);
            }, 400);
            simulationTimerIdsRef.current.push(completionTimerId);
          }
        },
        (index + 1) * 600,
      );
      simulationTimerIdsRef.current.push(timerId);
    });
  };

  return (
    <main
      aria-label="RERRO industrial safety response"
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-cyan-500/30"
    >
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur px-6 py-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-tr from-cyan-600 to-blue-500 rounded-lg shadow-md shadow-cyan-500/20">
            <ShieldAlert aria-hidden="true" className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-wide text-white flex items-center gap-2">
              RERRO{" "}
              <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800">
                RERRO Safety Triage
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              Industrial Safety &amp; Emergency Response
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-full text-cyan-400">
          <Sparkles
            aria-hidden="true"
            className="w-3.5 h-3.5 text-cyan-400"
          />
          <span>Multilingual Industrial Incident Analysis</span>
        </div>
      </header>

      <div className="max-w-6xl w-full mx-auto px-4 py-8 flex flex-col gap-8 flex-1">
        <section
          aria-labelledby="incident-input-heading"
          className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 shadow-xl backdrop-blur"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2
                id="incident-input-heading"
                className="text-sm font-semibold text-slate-300 flex items-center gap-2"
              >
                <Zap aria-hidden="true" className="w-4 h-4 text-cyan-400" />
                Industrial Safety Incident Report
              </h2>
              <p
                id="incident-input-help"
                className="text-xs text-slate-400 mt-1 flex items-center gap-2"
              >
                <span>
                  औद्योगिक घटनेचे वर्णन करा. RERRO संरचित सुरक्षा प्रतिसाद तयार
                  करेल.
                </span>
                <span className="bg-slate-800 text-cyan-300 px-2 py-0.5 rounded border border-slate-700 text-xs flex items-center gap-1">
                  <ClipboardPaste aria-hidden="true" className="w-3 h-3" />{" "}
                  Ctrl+V Image Active
                </span>
              </p>
            </div>

            {/* Dynamic Multilingual Override Pills */}
            <div className="flex items-center gap-1.5 bg-slate-950/80 p-1.5 rounded-xl border border-slate-800 self-start sm:self-auto">
              <Globe2
                aria-hidden="true"
                className="w-3.5 h-3.5 text-cyan-400 ml-1.5 mr-0.5 hidden md:block"
              />
              {languageOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={selectedLang === opt.id}
                  onClick={() => setSelectedLang(opt.id)}
                  className={`text-xs min-h-[40px] px-2.5 py-1 rounded-lg font-medium transition-all ${
                    selectedLang === opt.id
                      ? "bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20 font-semibold"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-850"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label htmlFor="incident-prompt" className="sr-only">
            Describe the industrial safety incident
          </label>
          <textarea
            id="incident-prompt"
            aria-describedby="incident-input-help"
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              setUsedVoiceInput(false);
            }}
            onPaste={handlePaste}
            placeholder={placeholders[selectedLang] || placeholders.auto}
            rows={3}
            className="w-full bg-slate-950/90 border border-slate-700/80 rounded-xl p-4 text-sm text-slate-200 focus:ring-2 focus:ring-cyan-500/50 resize-none transition"
          />

          {imagePreview && (
            <div className="mt-3 relative inline-block">
              <NextImage
                src={imagePreview}
                alt="Uploaded industrial incident image"
                width={112}
                height={80}
                unoptimized
                className="w-28 h-20 object-cover rounded-lg border border-cyan-500 shadow-md"
              />
              <button
                type="button"
                aria-label={activeCopy.removePhoto}
                onClick={removeImage}
                className="absolute -top-2 -right-2 min-h-[40px] min-w-[40px] bg-red-600 hover:bg-red-500 text-white rounded-full p-1 shadow"
              >
                <X aria-hidden="true" className="w-3 h-3" />
              </button>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleListening}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium border transition ${
                  isRecording
                    ? "bg-red-950/80 border-red-600 text-red-400 motion-safe:animate-pulse"
                    : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300"
                } min-h-[40px]`}
                aria-pressed={isRecording}
              >
                {isRecording ? (
                  <MicOff aria-hidden="true" className="w-4 h-4" />
                ) : (
                  <Mic
                    aria-hidden="true"
                    className="w-4 h-4 text-cyan-400"
                  />
                )}
                {isRecording
                  ? `${activeCopy.listening} (${languageOptions.find((l) => l.id === selectedLang)?.label})...`
                  : activeCopy.voiceInput}
              </button>

              <input
                type="file"
                accept="image/*"
                aria-label={activeCopy.attachPhoto}
                ref={fileInputRef}
                onChange={handleImageUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[40px] items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 transition"
              >
                <ImageIcon
                  aria-hidden="true"
                  className="w-4 h-4 text-blue-400"
                />
                {activeCopy.attachPhoto}
              </button>
            </div>

            <button
              onClick={handleAnalyze}
              disabled={loading || (!prompt.trim() && !imagePreview)}
              className="flex min-h-[40px] items-center gap-2 bg-gradient-to-r from-cyan-700 to-blue-700 hover:from-cyan-800 hover:to-blue-800 text-white font-medium text-xs px-6 py-2.5 rounded-xl transition shadow-lg shadow-cyan-600/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Activity
                    aria-hidden="true"
                    className="w-4 h-4 motion-safe:animate-spin"
                  />
                  {activeCopy.analyzing}
                </>
              ) : (
                <>
                  <Send aria-hidden="true" className="w-4 h-4" />
                  {activeCopy.analyze}
                </>
              )}
            </button>
          </div>
        </section>

        {errorMessage && (
          <p role="alert" className="text-sm text-amber-300">
            {errorMessage}
          </p>
        )}

        {data && (
          <section
            aria-label="Industrial incident analysis"
            lang={data.languageCode}
            className="flex flex-col gap-6 motion-safe:animate-fadeIn"
          >
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 relative overflow-hidden shadow-xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800 uppercase tracking-wider">
                      {resultCopy.priority}: {data.priorityLevel}
                    </span>
                    <button
                      onClick={() =>
                        speakText(
                          `${data.title}. ${data.overview}`,
                          data.languageCode,
                        )
                      }
                      className="flex min-h-[40px] items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-cyan-950/70 border border-cyan-700/60 text-cyan-300 hover:bg-cyan-900 transition"
                    >
                      {isSpeaking ? (
                        <VolumeX
                          aria-hidden="true"
                          className="w-3.5 h-3.5 text-red-400"
                        />
                      ) : (
                        <Volume2
                          aria-hidden="true"
                          className="w-3.5 h-3.5 text-cyan-400"
                        />
                      )}
                      {isSpeaking
                        ? activeCopy.stopSpeaking
                        : activeCopy.listenToResponse}
                    </button>
                  </div>
                  <h2 className="text-xl font-bold text-white mt-2">
                    {data.title}
                  </h2>
                  <p className="text-sm text-slate-300 mt-1 max-w-3xl leading-relaxed">
                    {data.overview}
                  </p>
                </div>
                <div
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                  className={`flex min-h-[40px] items-center gap-2 px-3 py-1.5 rounded-lg border text-xs ${
                    isVerifiedLive
                      ? "bg-emerald-950/60 border-emerald-800 text-emerald-300"
                      : "bg-amber-950/60 border-amber-700 text-amber-300"
                  }`}
                >
                  {isVerifiedLive ? (
                    <CheckCircle2
                      aria-hidden="true"
                      className="w-4 h-4 text-emerald-400"
                    />
                  ) : (
                    <ShieldAlert
                      aria-hidden="true"
                      className="w-4 h-4 text-amber-400"
                    />
                  )}
                  {isVerifiedLive
                    ? resultCopy.schemaVerified
                    : resultCopy.offlineFallback}
                </div>
              </div>
            </div>

            <section
              aria-label="Industrial incident response recommendations"
              className="grid grid-cols-1 md:grid-cols-3 gap-5"
            >
              {data.cards?.map((card, i) => (
                <div
                  key={i}
                  className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between hover:border-slate-700 transition shadow-lg group"
                >
                  <div>
                    <div className="flex items-center gap-2 text-cyan-400 mb-2">
                      <Layers aria-hidden="true" className="w-4 h-4" />
                      <h3 className="font-semibold text-sm text-slate-200">
                        {card.heading}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed mb-4">
                      {card.detail}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      speakText(
                        `${card.heading}. ${card.detail}`,
                        data.languageCode,
                      )
                    }
                    className="w-full min-h-[40px] text-xs font-medium py-2 px-3 rounded-lg bg-slate-800 text-cyan-300 border border-slate-700 group-hover:border-cyan-600 transition flex items-center justify-center gap-1.5"
                  >
                    <Volume2
                      aria-hidden="true"
                      className="w-3.5 h-3.5 text-cyan-400"
                    />
                    {card.action}
                  </button>
                </div>
              ))}
            </section>

            <section
              aria-labelledby="dispatch-runtime-heading"
              className="bg-slate-950 border border-slate-800 rounded-2xl p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-4 mb-4">
                <div className="flex items-center gap-2">
                  <Terminal
                    aria-hidden="true"
                    className="w-4 h-4 text-emerald-400"
                  />
                  <h2
                    id="dispatch-runtime-heading"
                    className="text-xs font-semibold text-slate-300"
                  >
                    {resultCopy.responsePlanTitle}
                  </h2>
                </div>
                <button
                  onClick={runSimulation}
                  disabled={isSimulating}
                  className="flex min-h-[40px] items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs px-3.5 py-1.5 rounded-lg font-medium transition disabled:opacity-50"
                >
                  <Play
                    aria-hidden="true"
                    className="w-3.5 h-3.5 fill-current"
                  />
                  {isSimulating
                    ? resultCopy.simulating
                    : resultCopy.previewResponsePlan}
                </button>
              </div>

              <div
                className="bg-black/60 rounded-xl p-4 font-mono text-xs text-slate-300 min-h-[120px] flex flex-col justify-start gap-1.5 border border-slate-900"
              >
                {simulationLogs.length === 0 ? (
                  <span className="text-slate-400 italic">
                    {resultCopy.readyToPreview}
                  </span>
                ) : (
                  simulationLogs.map((log, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 text-emerald-400"
                    >
                      <span>›</span>
                      <span>{log}</span>
                    </div>
                  ))
                )}
              </div>
            </section>
            <p
              role="note"
              lang={data.languageCode}
              className="rounded-xl border border-amber-800/70 bg-amber-950/40 p-4 text-sm text-amber-200"
            >
              {resultCopy.humanReviewNotice}
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
