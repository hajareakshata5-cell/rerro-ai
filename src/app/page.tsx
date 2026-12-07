"use client";

import { useState, useRef } from "react";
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
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [simulationLogs, setSimulationLogs] = useState<string[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Dynamic Language Selection State (Auto + Specific Indian Regional Languages)
  const [selectedLang, setSelectedLang] = useState<
    "auto" | "mr" | "en" | "kn" | "hi"
  >("auto");

  const languageOptions = [
    { id: "auto", label: "⚡ Auto Detect", code: "auto", speechLang: "mr-IN" },
    { id: "mr", label: "मराठी", code: "mr-IN", speechLang: "mr-IN" },
    { id: "en", label: "English", code: "en-US", speechLang: "en-IN" },
    { id: "kn", label: "ಕನ್ನಡ", code: "kn-IN", speechLang: "kn-IN" },
    { id: "hi", label: "हिंदी", code: "hi-IN", speechLang: "hi-IN" },
  ] as const;

  const languageIdByCode = {
    "mr-IN": "mr",
    "hi-IN": "hi",
    "kn-IN": "kn",
    "en-US": "en",
  } as const;
  const operatorCopy = {
    mr: {
      analyze: "घटनेचे विश्लेषण करा",
      analyzing: "विश्लेषण करत आहे...",
      voiceInput: "आवाजाने माहिती द्या",
      listening: "ऐकत आहे",
      attachPhoto: "फोटो जोडा",
      removePhoto: "अपलोड केलेला फोटो हटवा",
      listenToResponse: "प्रतिसाद ऐका",
      stopSpeaking: "आवाज थांबवा",
    },
    hi: {
      analyze: "घटना का विश्लेषण करें",
      analyzing: "विश्लेषण किया जा रहा है...",
      voiceInput: "बोलकर जानकारी दें",
      listening: "सुन रहा है",
      attachPhoto: "फोटो जोड़ें",
      removePhoto: "अपलोड की गई तस्वीर हटाएं",
      listenToResponse: "जवाब सुनें",
      stopSpeaking: "आवाज रोकें",
    },
    kn: {
      analyze: "ಘಟನೆಯನ್ನು ವಿಶ್ಲೇಷಿಸಿ",
      analyzing: "ವಿಶ್ಲೇಷಿಸಲಾಗುತ್ತಿದೆ...",
      voiceInput: "ಧ್ವನಿಯ ಮೂಲಕ ಹೇಳಿ",
      listening: "ಕೇಳುತ್ತಿದೆ",
      attachPhoto: "ಫೋಟೋ ಸೇರಿಸಿ",
      removePhoto: "ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಚಿತ್ರ ತೆಗೆದುಹಾಕಿ",
      listenToResponse: "ಪ್ರತಿಕ್ರಿಯೆಯನ್ನು ಆಲಿಸಿ",
      stopSpeaking: "ಧ್ವನಿಯನ್ನು ನಿಲ್ಲಿಸಿ",
    },
    en: {
      analyze: "Analyze Incident",
      analyzing: "Analyzing...",
      voiceInput: "Voice Input",
      listening: "Listening",
      attachPhoto: "Attach Photo",
      removePhoto: "Remove uploaded photo",
      listenToResponse: "Listen to response",
      stopSpeaking: "Stop speaking",
    },
  } as const;
  const activeLanguage =
    selectedLang === "auto"
      ? languageIdByCode[data?.languageCode ?? "en-US"]
      : selectedLang;
  const activeCopy = operatorCopy[activeLanguage];

  const placeholders: Record<string, string> = {
    auto: "कोणत्याही भाषेत औद्योगिक घटनेचे वर्णन करा / Describe an industrial incident in any language...",
    mr: "औद्योगिक घटनेचे वर्णन करा किंवा Ctrl+V ने संबंधित फोटो पेस्ट करा...",
    hi: "औद्योगिक घटना का वर्णन करें या Ctrl+V से संबंधित फोटो पेस्ट करें...",
    kn: "ಕೈಗಾರಿಕಾ ಘಟನೆಯನ್ನು ವಿವರಿಸಿ ಅಥವಾ Ctrl+V ಬಳಸಿ ಸಂಬಂಧಿತ ಫೋಟೋ ಅಂಟಿಸಿ...",
    en: "Describe an industrial safety incident or paste a related photo with Ctrl+V...",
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
    const SpeechRecognition =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert(
        "Browser voice recognition support karat nahi. Google Chrome vapra.",
      );
      return;
    }

    if (isRecording) {
      setIsRecording(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();

      // Dynamic Speech Recognition Language Binding
      const currentOpt = languageOptions.find((opt) => opt.id === selectedLang);
      recognition.lang = currentOpt ? currentOpt.speechLang : "mr-IN";

      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => setIsRecording(true);
      recognition.onend = () => setIsRecording(false);
      recognition.onerror = () => setIsRecording(false);

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setUsedVoiceInput(true);
      };

      recognition.start();
    } catch (error: unknown) {
      console.error("Speech recognition could not start:", error);
      setIsRecording(false);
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

  // Analyze with Language Mirroring Injection
  const handleAnalyze = async () => {
    if (!prompt.trim() && !imagePreview) return;
    setLoading(true);
    setErrorMessage(null);
    setSimulationLogs([]);
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setIsSpeaking(false);
    const selectedLanguageCodes = {
      mr: "mr-IN",
      en: "en-US",
      kn: "kn-IN",
      hi: "hi-IN",
    } as const;
    const requestedLanguageCode =
      selectedLang === "auto"
        ? detectLanguageCode(prompt)
        : selectedLanguageCodes[selectedLang];

    // Explicit language directive jar auto nasel tar
    let finalPrompt = prompt;
    if (selectedLang === "mr") {
      finalPrompt = `${prompt} (Answer strictly in Marathi script - languageCode: mr-IN)`;
    } else if (selectedLang === "en") {
      finalPrompt = `${prompt} (Answer strictly in English language - languageCode: en-US)`;
    } else if (selectedLang === "kn") {
      finalPrompt = `${prompt} (Answer strictly in Kannada script - languageCode: kn-IN)`;
    } else if (selectedLang === "hi") {
      finalPrompt = `${prompt} (Answer strictly in Hindi Devanagari script - languageCode: hi-IN)`;
    }

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: finalPrompt,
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
      setData(analysis);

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
      setErrorMessage(fallback.overview);
    } finally {
      setLoading(false);
      setUsedVoiceInput(false);
    }
  };

  const runSimulation = () => {
    if (!data?.executionPlan?.length) return;
    setIsSimulating(true);
    setSimulationLogs([]);

    data.executionPlan.forEach((step, index) => {
      setTimeout(
        () => {
          setSimulationLogs((prev) => [...prev, `[EXEC-NODE] ${step}`]);
          if (index === data.executionPlan.length - 1) {
            setTimeout(() => {
              setSimulationLogs((prev) => [
                ...prev,
                "✓ Industrial response plan preview complete.",
              ]);
              setIsSimulating(false);
            }, 400);
          }
        },
        (index + 1) * 600,
      );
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
            className="w-3.5 h-3.5 text-cyan-400 animate-spin"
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
                <span className="bg-slate-800 text-cyan-300 px-2 py-0.5 rounded border border-slate-700 text-[10px] flex items-center gap-1">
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
                  className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-all ${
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
                className="absolute -top-2 -right-2 bg-red-600 hover:bg-red-500 text-white rounded-full p-1 shadow"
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
                    ? "bg-red-950/80 border-red-600 text-red-400 animate-pulse"
                    : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300"
                }`}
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
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 transition"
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
              className="flex items-center gap-2 bg-gradient-to-r from-cyan-700 to-blue-700 hover:from-cyan-800 hover:to-blue-800 text-white font-medium text-xs px-6 py-2.5 rounded-xl transition shadow-lg shadow-cyan-600/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Activity
                    aria-hidden="true"
                    className="w-4 h-4 animate-spin"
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
          <p role="alert" aria-live="polite" className="text-sm text-amber-300">
            {errorMessage}
          </p>
        )}

        {data && (
          <section
            aria-label="Industrial incident analysis"
            aria-live="polite"
            lang={data.languageCode}
            className="flex flex-col gap-6 animate-fadeIn"
          >
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 relative overflow-hidden shadow-xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800 uppercase tracking-wider">
                      Priority: {data.priorityLevel}
                    </span>
                    <button
                      onClick={() =>
                        speakText(
                          `${data.title}. ${data.overview}`,
                          data.languageCode,
                        )
                      }
                      className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-cyan-950/70 border border-cyan-700/60 text-cyan-300 hover:bg-cyan-900 transition"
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
                <div className="hidden sm:flex items-center gap-2 bg-slate-800/60 px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300">
                  <CheckCircle2
                    aria-hidden="true"
                    className="w-4 h-4 text-emerald-400"
                  />
                  Schema Verified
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
                    className="w-full text-xs font-medium py-2 px-3 rounded-lg bg-slate-800 text-cyan-300 border border-slate-700 group-hover:border-cyan-600 transition flex items-center justify-center gap-1.5"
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
                    className="text-xs font-semibold text-slate-300 font-mono"
                  >
                    INDUSTRIAL RESPONSE PLAN SIMULATION
                  </h2>
                </div>
                <button
                  onClick={runSimulation}
                  disabled={isSimulating}
                  className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs px-3.5 py-1.5 rounded-lg font-medium transition disabled:opacity-50"
                >
                  <Play
                    aria-hidden="true"
                    className="w-3.5 h-3.5 fill-current"
                  />
                  {isSimulating
                    ? "Simulating..."
                    : "Preview Response Plan"}
                </button>
              </div>

              <div
                role="status"
                aria-live="polite"
                aria-atomic="false"
                className="bg-black/60 rounded-xl p-4 font-mono text-xs text-slate-300 min-h-[120px] flex flex-col justify-start gap-1.5 border border-slate-900"
              >
                {simulationLogs.length === 0 ? (
                  <span className="text-slate-400 italic">
                    Ready to preview the response plan steps.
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
          </section>
        )}
      </div>
    </main>
  );
}
