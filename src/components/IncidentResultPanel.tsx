"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import {
  CheckCircle2,
  Download,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { IncidentAnalysis } from "@/lib/incident-schema";
import type { OperatorCopy } from "@/lib/ui-copy";
import {
  buildIncidentReportJson,
  buildIncidentReportMarkdown,
  downloadIncidentReport,
} from "@/utils/incidentReport";

interface IncidentResultPanelProps {
  analysis: IncidentAnalysis;
  isVerifiedLive: boolean;
  isSpeaking: boolean;
  onSpeak: (text: string, languageCode: IncidentAnalysis["languageCode"]) => void;
  onStopSpeaking: () => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
  copy: OperatorCopy;
}

const priorityClasses: Record<IncidentAnalysis["priorityLevel"], string> = {
  CRITICAL: "border-rose-500 bg-rose-950 text-rose-100",
  HIGH: "border-orange-500 bg-orange-950 text-orange-100",
  MEDIUM: "border-amber-500 bg-amber-950 text-amber-100",
  LOW: "border-emerald-500 bg-emerald-950 text-emerald-100",
};

export default function IncidentResultPanel({
  analysis,
  isVerifiedLive,
  isSpeaking,
  onSpeak,
  onStopSpeaking,
  headingRef,
  copy,
}: IncidentResultPanelProps) {
  const [simulationLog, setSimulationLog] = useState<string[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const simulationTimersRef = useRef<number[]>([]);

  const clearSimulationTimers = () => {
    simulationTimersRef.current.forEach((timerId) =>
      window.clearTimeout(timerId),
    );
    simulationTimersRef.current = [];
  };

  useEffect(
    () => () => {
      clearSimulationTimers();
    },
    [],
  );

  const previewResponsePlan = () => {
    clearSimulationTimers();
    setSimulationLog([]);
    setIsSimulating(true);

    analysis.executionPlan.forEach((step, index) => {
      const timerId = window.setTimeout(() => {
        setSimulationLog((current) => [...current, step]);
        if (index === analysis.executionPlan.length - 1) {
          setIsSimulating(false);
          simulationTimersRef.current = [];
        }
      }, (index + 1) * 650);
      simulationTimersRef.current.push(timerId);
    });
  };

  const reportTimestamp = new Date();
  const fileTimestamp = reportTimestamp
    .toISOString()
    .replace(/[:.]/gu, "-");
  const speechText = [
    analysis.title,
    analysis.overview,
    ...analysis.cards.flatMap((card) => [
      card.heading,
      card.detail,
      card.action,
    ]),
    ...analysis.executionPlan,
  ].join(". ");

  return (
    <section
      aria-labelledby="incident-result-heading"
      lang={analysis.languageCode.split("-")[0]}
      className="incident-result-panel mt-8 rounded-2xl border border-slate-700 bg-slate-900 p-4 text-slate-100 shadow-xl sm:p-6 print:border-0 print:bg-white print:p-0 print:text-black print:shadow-none"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="mb-3 flex flex-wrap items-center gap-2"
          >
            <span
              className={`inline-flex min-h-[32px] items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold ${
                isVerifiedLive
                  ? "border-emerald-600 bg-emerald-950 text-emerald-100"
                  : "border-amber-500 bg-amber-950 text-amber-100"
              }`}
            >
              {isVerifiedLive ? (
                <CheckCircle2 aria-hidden="true" size={14} />
              ) : null}
              {isVerifiedLive ? copy.schemaVerified : copy.offlineFallback}
            </span>
            <span
              className={`inline-flex min-h-[32px] items-center rounded-full border px-3 py-1 text-xs font-bold ${
                priorityClasses[analysis.priorityLevel]
              }`}
            >
              {copy.priority}: {analysis.priorityLevel}
            </span>
          </div>
          <h2
            id="incident-result-heading"
            ref={headingRef}
            tabIndex={-1}
            lang={analysis.languageCode.split("-")[0]}
            className="text-2xl font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400 print:text-black"
          >
            {copy.resultHeading}
          </h2>
          <h3 className="mt-2 text-lg font-semibold text-cyan-100 print:text-black">
            {analysis.title}
          </h3>
          <p className="mt-2 leading-relaxed text-slate-200 print:text-black">
            {analysis.overview}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            aria-label={isSpeaking ? copy.stopSpeaking : copy.listenToResponse}
            onClick={() =>
              isSpeaking
                ? onStopSpeaking()
                : onSpeak(speechText, analysis.languageCode)
            }
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm font-semibold hover:bg-slate-700"
          >
            {isSpeaking ? (
              <VolumeX aria-hidden="true" size={18} />
            ) : (
              <Volume2 aria-hidden="true" size={18} />
            )}
            {isSpeaking ? copy.stopSpeaking : copy.listenToResponse}
          </button>
          <button
            type="button"
            onClick={() =>
              downloadIncidentReport(
                `rerro-incident-report-${fileTimestamp}.md`,
                buildIncidentReportMarkdown(
                  analysis,
                  copy,
                  reportTimestamp,
                  isVerifiedLive,
                ),
                "text/markdown;charset=utf-8",
              )
            }
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm font-semibold hover:bg-slate-700"
          >
            <Download aria-hidden="true" size={18} />
            {copy.exportMarkdown}
          </button>
          <button
            type="button"
            onClick={() =>
              downloadIncidentReport(
                `rerro-incident-report-${fileTimestamp}.json`,
                buildIncidentReportJson(
                  analysis,
                  copy,
                  reportTimestamp,
                  isVerifiedLive,
                ),
                "application/json;charset=utf-8",
              )
            }
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm font-semibold hover:bg-slate-700"
          >
            <Download aria-hidden="true" size={18} />
            {copy.exportJson}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm font-semibold hover:bg-slate-700"
          >
            {copy.printReport}
          </button>
        </div>
      </header>

      <section
        aria-labelledby="incident-actions-heading"
        className="mt-7"
      >
        <h3
          id="incident-actions-heading"
          className="mb-3 text-lg font-bold text-white print:text-black"
        >
          {copy.actionsHeading}
        </h3>
        <div className="grid gap-3 md:grid-cols-3">
          {analysis.cards.map((card) => (
            <article
              key={card.heading}
              className="rounded-xl border border-slate-700 bg-slate-950 p-4 print:border-slate-400 print:bg-white"
            >
              <h4 className="font-bold text-cyan-100 print:text-black">
                {card.heading}
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-slate-200 print:text-black">
                {card.detail}
              </p>
              <p className="mt-3 text-sm font-semibold text-amber-200 print:text-black">
                {card.action}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="incident-checklist-heading"
        className="mt-7 rounded-xl border border-amber-700 bg-amber-950/30 p-4 print:border-slate-400 print:bg-white"
      >
        <h3
          id="incident-checklist-heading"
          className="font-bold text-amber-100 print:text-black"
        >
          {copy.checklistHeading}
        </h3>
        <ul className="mt-3 space-y-2">
          {copy.checklistItems.map((item) => (
            <li key={item} className="flex items-start gap-3 text-sm">
              <span
                aria-hidden="true"
                className="mt-1 inline-block size-4 shrink-0 rounded border border-amber-300 print:border-black"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="incident-plan-heading"
        className="mt-7 rounded-xl border border-slate-700 bg-slate-950 p-4 print:border-slate-400 print:bg-white"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3
            id="incident-plan-heading"
            className="font-bold text-white print:text-black"
          >
            {copy.responsePlanTitle}
          </h3>
          <button
            type="button"
            onClick={previewResponsePlan}
            disabled={isSimulating}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg bg-cyan-800 px-4 py-2 font-semibold text-white hover:bg-cyan-700 disabled:opacity-60 print:hidden"
          >
            <Play aria-hidden="true" size={18} />
            {isSimulating ? copy.simulating : copy.previewResponsePlan}
          </button>
        </div>

        <ol className="mt-4 list-decimal space-y-2 pl-6 text-sm leading-relaxed">
          {analysis.executionPlan.map((step, index) => (
            <li key={`${index}-${step}`}>{step}</li>
          ))}
        </ol>
        <div
          role="status"
          aria-live="polite"
          aria-atomic="false"
          className="mt-4 min-h-12 rounded-lg border border-slate-800 bg-slate-900 p-3 text-sm text-slate-300 print:hidden"
        >
          {simulationLog.length ? (
            <ol className="space-y-2">
              {simulationLog.map((step, index) => (
                <li key={`${index}-${step}`} className="flex gap-2">
                  <CheckCircle2
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-emerald-400"
                    size={16}
                  />
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          ) : isSimulating ? (
            copy.simulating
          ) : (
            copy.readyToPreview
          )}
          {!isSimulating && simulationLog.length > 0 && (
            <span className="sr-only">{copy.previewComplete}</span>
          )}
        </div>
      </section>

      <p className="mt-7 rounded-lg border border-amber-700 bg-amber-950/50 p-4 text-sm leading-relaxed text-amber-100 print:border-slate-400 print:bg-white print:text-black">
        {copy.humanReviewNotice}
      </p>
      <p className="mt-4 text-sm font-semibold text-slate-200 print:text-black">
        {copy.siteLeadSignoff}: ______________________________
      </p>
    </section>
  );
}
