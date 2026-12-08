import type { IncidentAnalysis } from "../lib/incident-schema.ts";
import type { OperatorCopy } from "../lib/ui-copy.ts";

export function buildIncidentReportMarkdown(
  analysis: IncidentAnalysis,
  copy: OperatorCopy,
  generatedAt = new Date(),
  isVerifiedLive = false,
): string {
  const checklist = copy.checklistItems.map((item) => `- [ ] ${item}`).join("\n");
  const cards = analysis.cards
    .map(
      (card) =>
        `### ${card.heading}\n${card.detail}\n\n**${card.action}**`,
    )
    .join("\n\n");
  const plan = analysis.executionPlan.map((step) => `- ${step}`).join("\n");

  return [
    `# ${copy.reportTitle}`,
    "",
    `**${copy.generatedAt}:** ${generatedAt.toISOString()}`,
    `**${copy.priority}:** ${analysis.priorityLevel}`,
    `**${copy.analysisSourceLabel}:** ${isVerifiedLive ? copy.schemaVerified : copy.offlineFallback}`,
    "",
    `## ${analysis.title}`,
    analysis.overview,
    "",
    `## ${copy.actionsHeading}`,
    cards,
    "",
    `## ${copy.responsePlanTitle}`,
    plan,
    "",
    `## ${copy.checklistHeading}`,
    checklist,
    "",
    `> ${copy.humanReviewNotice}`,
    "",
    `**${copy.siteLeadSignoff}:** ______________________________`,
    "",
  ].join("\n");
}

export function buildIncidentReportJson(
  analysis: IncidentAnalysis,
  copy: OperatorCopy,
  generatedAt = new Date(),
  isVerifiedLive = false,
): string {
  return JSON.stringify(
    {
      generatedAt: generatedAt.toISOString(),
      source: isVerifiedLive ? "live" : "fallback",
      analysis,
      emergencyChecklist: copy.checklistItems,
      humanReviewNotice: copy.humanReviewNotice,
      signOff: copy.siteLeadSignoff,
    },
    null,
    2,
  );
}

export function downloadIncidentReport(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
