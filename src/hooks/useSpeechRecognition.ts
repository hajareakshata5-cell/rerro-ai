"use client";

import { useCallback, useEffect, useRef, useState } from "react";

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

interface SpeechRecognitionMessages {
  unavailable: string;
  failed: string;
}

export function useSpeechRecognition(
  languageCode: string,
  messages: SpeechRecognitionMessages,
  onTranscript: (transcript: string) => void,
) {
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const toggleListening = useCallback(() => {
    if (recognitionRef.current) {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      setIsRecording(false);
      try {
        recognition.stop();
      } catch {
        setErrorMessage(messages.failed);
      }
      return;
    }

    const Recognition =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) {
      setErrorMessage(messages.unavailable);
      return;
    }

    setErrorMessage(null);
    const recognition = new Recognition();
    recognition.lang = languageCode;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onstart = () => {
      if (recognitionRef.current === recognition) setIsRecording(true);
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        setIsRecording(false);
        recognitionRef.current = null;
      }
    };
    recognition.onerror = () => {
      if (recognitionRef.current === recognition) {
        setIsRecording(false);
        setErrorMessage(messages.failed);
        recognitionRef.current = null;
      }
    };
    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) onTranscript(transcript);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsRecording(false);
      setErrorMessage(messages.failed);
    }
  }, [languageCode, messages.failed, messages.unavailable, onTranscript]);

  const clearError = useCallback(() => setErrorMessage(null), []);

  useEffect(
    () => () => {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      recognition?.stop();
    },
    [],
  );

  return { isRecording, errorMessage, toggleListening, clearError };
}
