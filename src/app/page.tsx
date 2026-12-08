"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { ShieldAlert, Sparkles } from "lucide-react";
import IncidentInputPanel from "@/components/IncidentInputPanel";
import IncidentResultPanel from "@/components/IncidentResultPanel";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { createFallbackAnalysis } from "@/lib/fallback-analysis";
import { isVerifiedLiveResponse } from "@/lib/analysis-source";
import {
  languageIdByCode,
  operatorCopy,
  placeholders,
  type LanguageSelection,
} from "@/lib/ui-copy";
import {
  parseIncidentAnalysis,
  type IncidentAnalysis,
  type SupportedLanguageCode,
} from "@/lib/incident-schema";
import { resolveRequestedLanguageCode } from "@/lib/language-resolver";

interface AnalysisResult {
  analysis: IncidentAnalysis;
  isVerifiedLive: boolean;
}

async function parseAnalysisResponse(
  response: Response,
  requestedLanguageCode: SupportedLanguageCode,
): Promise<AnalysisResult> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The incident analysis API returned invalid JSON.");
  }

  if (!response.ok) {
    throw new Error(`Incident analysis failed with status ${response.status}.`);
  }

  const analysis = parseIncidentAnalysis(payload);
  if (!analysis || analysis.languageCode !== requestedLanguageCode) {
    throw new Error("The incident analysis response was invalid.");
  }

  return {
    analysis,
    isVerifiedLive: isVerifiedLiveResponse(response),
  };
}

async function requestIncidentAnalysis(
  prompt: string,
  image: string | null,
  languageCode: SupportedLanguageCode,
  signal: AbortSignal,
): Promise<AnalysisResult> {
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      prompt,
      image: image ?? "",
      languageCode,
    }),
  });

  return parseAnalysisResponse(response, languageCode);
}

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [selectedLanguage, setSelectedLanguage] =
    useState<LanguageSelection>("auto");
  const [usedVoiceInput, setUsedVoiceInput] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [analysis, setAnalysis] = useState<IncidentAnalysis | null>(null);
  const [isVerifiedLive, setIsVerifiedLive] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestControllerRef = useRef<AbortController | null>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);

  const activeLanguageCode = resolveRequestedLanguageCode(
    selectedLanguage,
    prompt,
    analysis?.languageCode,
  );
  const activeLanguage = languageIdByCode[activeLanguageCode];
  const copy = operatorCopy[activeLanguage];
  const resultCopy = analysis
    ? operatorCopy[languageIdByCode[analysis.languageCode]]
    : copy;

  const handleTranscript = useCallback((transcript: string) => {
    setPrompt((current) => (current ? `${current} ${transcript}` : transcript));
    setUsedVoiceInput(true);
    setErrorMessage(null);
  }, []);

  const speechRecognition = useSpeechRecognition(
    activeLanguageCode,
    {
      unavailable: copy.speechUnavailable,
      failed: copy.speechRecognitionFailed,
    },
    handleTranscript,
  );
  const speechSynthesis = useSpeechSynthesis();
  const visibleError = errorMessage ?? speechRecognition.errorMessage;

  useEffect(() => {
    document.documentElement.lang = activeLanguage;
  }, [activeLanguage]);

  useEffect(() => {
    if (analysis) resultHeadingRef.current?.focus();
  }, [analysis]);

  useEffect(
    () => () => {
      const controller = requestControllerRef.current;
      requestControllerRef.current = null;
      controller?.abort();
    },
    [],
  );

  const clearError = () => {
    setErrorMessage(null);
    speechRecognition.clearError();
  };

  const handleAnalyze = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    if (!prompt.trim() && !imagePreview) return;

    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    setIsLoading(true);
    setAnalysis(null);
    setIsVerifiedLive(false);
    setErrorMessage(null);
    speechRecognition.clearError();
    speechSynthesis.stopSpeaking();

    try {
      const result = await requestIncidentAnalysis(
        prompt,
        imagePreview,
        activeLanguageCode,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setAnalysis(result.analysis);
      setIsVerifiedLive(result.isVerifiedLive);
      if (usedVoiceInput) {
        speechSynthesis.speak(
          `${result.analysis.title}. ${result.analysis.overview}`,
          result.analysis.languageCode,
        );
      }
    } catch {
      if (controller.signal.aborted) return;
      const fallback = createFallbackAnalysis(activeLanguageCode);
      setAnalysis(fallback);
      setIsVerifiedLive(false);
      setErrorMessage(fallback.overview);
    } finally {
      if (requestControllerRef.current === controller) {
        requestControllerRef.current = null;
        setIsLoading(false);
        setUsedVoiceInput(false);
      }
    }
  };

  return (
    <main
      aria-label={copy.mainLabel}
      className="flex min-h-screen flex-col bg-slate-950 font-sans text-slate-100 selection:bg-cyan-500/30"
    >
      <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-800 bg-slate-900/90 px-4 py-4 backdrop-blur sm:px-6 print:hidden">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-gradient-to-tr from-cyan-600 to-blue-500 p-2 shadow-md shadow-cyan-500/20">
            <ShieldAlert
              aria-hidden="true"
              className="size-6 text-white"
            />
          </div>
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-lg font-bold tracking-wide text-white">
              RERRO
              <span className="rounded-full border border-cyan-800 bg-cyan-950 px-2 py-1 text-xs text-cyan-300">
                {selectedLanguage === "mr-IN" ? "RERRO \u0938\u0941\u0930\u0915\u094d\u0937\u093e \u091f\u094d\u0930\u093e\u092f\u0947\u091c" : selectedLanguage === "hi-IN" ? "RERRO \u0938\u0941\u0930\u0915\u094d\u0937\u093e \u091f\u094d\u0930\u093e\u092f\u0947\u091c" : selectedLanguage === "kn-IN" ? "RERRO \u0cb8\u0cc1\u0cb0\u0c95\u0ccd\u0cb7\u0ca4\u0cbe \u0c9f\u0ccd\u0cb0\u0caf\u0cc7\u0c9c\u0ccd" : "RERRO Safety Triage"}
              </span>
            </h1>
            <p className="text-xs text-slate-300">{copy.headerSubtitle}</p>
          </div>
        </div>
        <div className="hidden items-center gap-2 rounded-full border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-cyan-300 sm:flex">
          <Sparkles aria-hidden="true" className="size-4" />
          <span>{copy.headerTag}</span>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
        <IncidentInputPanel
          prompt={prompt}
          imagePreview={imagePreview}
          languageSelection={selectedLanguage}
          copy={copy}
          isLoading={isLoading}
          isRecording={speechRecognition.isRecording}
          errorMessage={visibleError}
          onPromptChange={(value) => {
            setPrompt(value);
            setUsedVoiceInput(false);
          }}
          onImageChange={setImagePreview}
          onLanguageChange={setSelectedLanguage}
          onToggleListening={speechRecognition.toggleListening}
          onClearError={clearError}
          onError={setErrorMessage}
          onSubmit={handleAnalyze}
          placeholder={placeholders[selectedLanguage]}
          speechLanguageCode={activeLanguageCode}
        />
        {isLoading && (
          <p
            role="status"
            aria-live="polite"
            className="text-sm text-cyan-200"
          >
            {copy.analyzing}
          </p>
        )}
        {analysis && (
          <IncidentResultPanel
            analysis={analysis}
            isVerifiedLive={isVerifiedLive}
            isSpeaking={speechSynthesis.isSpeaking}
            onSpeak={speechSynthesis.speak}
            onStopSpeaking={speechSynthesis.stopSpeaking}
            headingRef={resultHeadingRef}
            copy={resultCopy}
          />
        )}
      </div>
    </main>
  );
}
