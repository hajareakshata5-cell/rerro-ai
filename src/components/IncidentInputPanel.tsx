"use client";

import Image from "next/image";
import {
  Image as ImageIcon,
  Mic,
  MicOff,
  Send,
  X,
} from "lucide-react";
import type { FormEvent, ClipboardEvent } from "react";
import {
  languageOptions,
  type LanguageSelection,
  type OperatorCopy,
} from "@/lib/ui-copy";
import {
  compressImage,
  ImageCompressionError,
} from "@/utils/imageCompression";

interface IncidentInputPanelProps {
  prompt: string;
  imagePreview: string | null;
  languageSelection: LanguageSelection;
  copy: OperatorCopy;
  isLoading: boolean;
  isRecording: boolean;
  errorMessage: string | null;
  onPromptChange: (value: string) => void;
  onImageChange: (value: string | null) => void;
  onLanguageChange: (language: LanguageSelection) => void;
  onToggleListening: () => void;
  onClearError: () => void;
  onError: (message: string | null) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  placeholder: string;
  speechLanguageCode: string;
}

export default function IncidentInputPanel({
  prompt,
  imagePreview,
  languageSelection,
  copy,
  isLoading,
  isRecording,
  errorMessage,
  onPromptChange,
  onImageChange,
  onLanguageChange,
  onToggleListening,
  onClearError,
  onError,
  onSubmit,
  placeholder,
  speechLanguageCode,
}: IncidentInputPanelProps) {
  const setImageFromFile = async (file: File) => {
    try {
      const compressed = await compressImage(file);
      onImageChange(compressed);
      onError(null);
    } catch (error) {
      const message =
        error instanceof ImageCompressionError
          ? {
              "unsupported-type": copy.imageTypeError,
              "too-large": copy.imageSizeError,
              "read-failed": copy.imageReadError,
              "decode-failed": copy.imageDecodeError,
            }[error.code]
          : copy.imageReadError;
      onError(message);
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const imageItem = Array.from(event.clipboardData.items).find((item) =>
      item.type.startsWith("image/"),
    );
    const file = imageItem?.getAsFile();
    if (!file) return;
    event.preventDefault();
    void setImageFromFile(file);
  };

  return (
    <section
      aria-labelledby="incident-input-heading"
      className="rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-xl sm:p-6 print:hidden"
    >
      <div className="mb-5">
        <h2
          id="incident-input-heading"
          className="text-xl font-bold text-white"
        >
          {copy.inputHeading}
        </h2>
        <p id="incident-input-help" className="mt-1 text-sm text-slate-300">
          {copy.inputHelp}
        </p>
      </div>

      <div
        role="group"
        aria-label={copy.responseLanguageLabel}
        className="mb-5 flex flex-wrap gap-2"
      >
        {languageOptions.map((option) => (
          <button
            key={option.id}
            type="button"
            lang={option.lang}
            aria-pressed={languageSelection === option.id}
            onClick={() => onLanguageChange(option.id)}
            className={`min-h-[44px] min-w-[44px] rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
              languageSelection === option.id
                ? "border-cyan-400 bg-cyan-950 text-cyan-100"
                : "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit}>
        <label
          htmlFor="incident-prompt"
          className="mb-2 block text-sm font-semibold text-slate-100"
        >
          {copy.promptLabel}
        </label>
        <textarea
          id="incident-prompt"
          aria-describedby="incident-input-help"
          lang={speechLanguageCode.split("-")[0]}
          value={prompt}
          onChange={(event) => {
            onPromptChange(event.target.value);
            onClearError();
          }}
          onPaste={handlePaste}
          placeholder={placeholder}
          rows={5}
          className="w-full resize-y rounded-xl border border-slate-600 bg-slate-950 p-4 text-base leading-relaxed text-white placeholder:text-slate-400 focus-visible:border-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        />
        <p className="mt-2 text-xs text-slate-400">{copy.pasteHint}</p>

        {imagePreview && (
          <div className="relative mt-4 inline-block">
            <Image
              src={imagePreview}
              alt={copy.attachPhoto}
              width={320}
              height={220}
              unoptimized
              className="max-h-56 w-auto rounded-lg border border-slate-600 object-contain"
            />
            <button
              type="button"
              onClick={() => onImageChange(null)}
              aria-label={copy.removePhoto}
              className="absolute -right-3 -top-3 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-rose-700 text-white hover:bg-rose-600"
            >
              <X aria-hidden="true" size={18} />
            </button>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <label
            htmlFor="incident-image"
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 font-semibold text-slate-100 hover:bg-slate-700 focus-within:ring-2 focus-within:ring-cyan-400 focus-within:ring-offset-2 focus-within:ring-offset-slate-950"
          >
            <input
              id="incident-image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-label={copy.attachPhoto}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void setImageFromFile(file);
                event.target.value = "";
              }}
            />
            <ImageIcon aria-hidden="true" size={18} />
            {copy.attachPhoto}
          </label>

          <button
            type="button"
            aria-label={copy.voiceInput}
            aria-pressed={isRecording}
            onClick={onToggleListening}
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg border px-4 py-2 font-semibold ${
              isRecording
                ? "border-rose-500 bg-rose-950 text-rose-100"
                : "border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700"
            }`}
          >
            {isRecording ? (
              <MicOff aria-hidden="true" size={18} />
            ) : (
              <Mic aria-hidden="true" size={18} />
            )}
            {copy.voiceInput}
          </button>
          {isRecording && (
            <span
              role="status"
              aria-live="polite"
              className="text-sm text-rose-200"
            >
              {copy.listening}
            </span>
          )}

          <button
            type="submit"
            disabled={isLoading || (!prompt.trim() && !imagePreview)}
            className="ml-auto inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg bg-cyan-800 px-5 py-2 font-bold text-white transition-colors hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50 motion-safe:active:scale-[0.98]"
          >
            <Send aria-hidden="true" size={18} />
            {isLoading ? copy.analyzing : copy.analyze}
          </button>
        </div>
      </form>

      {errorMessage && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-rose-800 bg-rose-950/60 p-3 text-sm text-rose-100"
        >
          {errorMessage}
        </p>
      )}
    </section>
  );
}
