import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isVerifiedLiveResponse } from "../src/lib/analysis-source.ts";
import { createFallbackAnalysis } from "../src/lib/fallback-analysis.ts";
import {
  detectLanguageCode,
  parseIncidentAnalysis,
} from "../src/lib/incident-schema.ts";
import {
  languageCodeById,
  languageIdByCode,
  languageOptions,
  operatorCopy,
  type UiLanguage,
} from "../src/lib/ui-copy.ts";
import {
  buildIncidentReportJson,
  buildIncidentReportMarkdown,
} from "../src/utils/incidentReport.ts";
import {
  compressImage,
  ImageCompressionError,
} from "../src/utils/imageCompression.ts";

const UI_LANGUAGES: readonly UiLanguage[] = ["mr", "hi", "kn", "en"];

describe("localized fallback and language state", () => {
  it("creates valid localized fallbacks for all supported response languages", () => {
    for (const languageCode of ["mr-IN", "hi-IN", "kn-IN", "en-US"] as const) {
      const fallback = createFallbackAnalysis(languageCode);
      assert.equal(fallback.languageCode, languageCode);
      assert.ok(parseIncidentAnalysis(fallback));
    }
  });

  it("detects short and full inputs across Marathi, Hindi, Kannada, and English", () => {
    assert.equal(detectLanguageCode("आहे"), "mr-IN");
    assert.equal(detectLanguageCode("है"), "hi-IN");
    assert.equal(detectLanguageCode("गळती"), "mr-IN");
    assert.equal(detectLanguageCode("लीक"), "hi-IN");
    assert.equal(detectLanguageCode("ಬೆಂಕಿ"), "kn-IN");
    assert.equal(detectLanguageCode("Pump leak"), "en-US");
    assert.equal(detectLanguageCode("कारखान्यात आग लागली आहे"), "mr-IN");
    assert.equal(detectLanguageCode("कारखाने में आग लगी है"), "hi-IN");
    assert.equal(
      detectLanguageCode("ಕಾರ್ಖಾನೆಯಲ್ಲಿ ಬೆಂಕಿ ಕಾಣಿಸಿಕೊಂಡಿದೆ"),
      "kn-IN",
    );
  });

  it("does not mark fallback responses as verified live", () => {
    const fallbackResponse = new Response(
      JSON.stringify(createFallbackAnalysis("en-US")),
      { headers: { "X-RERRO-Analysis-Source": "fallback" } },
    );
    const liveResponse = new Response("{}", {
      headers: { "X-RERRO-Analysis-Source": "live" },
    });
    const unmarkedResponse = new Response("{}");
    assert.equal(isVerifiedLiveResponse(fallbackResponse), false);
    assert.equal(isVerifiedLiveResponse(liveResponse), true);
    assert.equal(isVerifiedLiveResponse(unmarkedResponse), false);
  });
});

describe("localized operator copy", () => {
  it("provides complete UI copy and language mappings for all four languages", () => {
    for (const language of UI_LANGUAGES) {
      const copy = operatorCopy[language];
      for (const value of Object.values(copy) as readonly unknown[]) {
        if (typeof value === "string") {
          assert.ok(value.trim().length > 0);
        } else {
          assert.ok(Array.isArray(value));
          assert.equal(value.length, 4);
          assert.ok(
            value.every(
              (item: unknown) =>
                typeof item === "string" && item.trim().length > 0,
            ),
          );
        }
      }

      const languageCode = languageCodeById[language];
      assert.equal(languageIdByCode[languageCode], language);
      assert.equal(
        languageOptions.find((option) => option.id === language)?.lang,
        language,
      );
    }
  });
});

describe("incident report export generation", () => {
  it("generates localized Markdown and JSON with source, checklist, and sign-off fields", () => {
    const generatedAt = new Date("2026-12-08T01:00:00.000Z");
    for (const language of UI_LANGUAGES) {
      const copy = operatorCopy[language];
      const analysis = createFallbackAnalysis(languageCodeById[language]);
      const markdown = buildIncidentReportMarkdown(
        analysis,
        copy,
        generatedAt,
        true,
      );

      assert.ok(markdown.includes(`# ${copy.reportTitle}`));
      assert.ok(
        markdown.includes(
          `**${copy.analysisSourceLabel}:** ${copy.schemaVerified}`,
        ),
      );
      assert.ok(markdown.includes(copy.checklistItems[0]));
      assert.ok(markdown.includes(copy.humanReviewNotice));
      assert.ok(markdown.includes(copy.siteLeadSignoff));

      const fallbackMarkdown = buildIncidentReportMarkdown(
        analysis,
        copy,
        generatedAt,
      );
      assert.ok(
        fallbackMarkdown.includes(
          `**${copy.analysisSourceLabel}:** ${copy.offlineFallback}`,
        ),
      );

      const report = JSON.parse(
        buildIncidentReportJson(analysis, copy, generatedAt, true),
      ) as {
        generatedAt: string;
        source: string;
        analysis: typeof analysis;
        emergencyChecklist: readonly string[];
        humanReviewNotice: string;
        signOff: string;
      };
      assert.equal(report.generatedAt, generatedAt.toISOString());
      assert.equal(report.source, "live");
      assert.deepStrictEqual(report.analysis, analysis);
      assert.deepStrictEqual(report.emergencyChecklist, copy.checklistItems);
      assert.equal(report.humanReviewNotice, copy.humanReviewNotice);
      assert.equal(report.signOff, copy.siteLeadSignoff);

      const fallbackReport = JSON.parse(
        buildIncidentReportJson(analysis, copy, generatedAt),
      ) as { source: string };
      assert.equal(fallbackReport.source, "fallback");
    }
  });
});

describe("image compression input errors", () => {
  it("rejects unsupported image MIME types before reading the file", async () => {
    const file = new File(["not an image"], "incident.gif", {
      type: "image/gif",
    });
    await assert.rejects(compressImage(file), (error: unknown) =>
      error instanceof ImageCompressionError &&
      error.code === "unsupported-type",
    );
  });

  it("rejects raw image files over 10 MiB before canvas work", async () => {
    const file = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "large.png", {
      type: "image/png",
    });
    await assert.rejects(compressImage(file), (error: unknown) =>
      error instanceof ImageCompressionError && error.code === "too-large",
    );
  });

  it("surfaces FileReader failures instead of returning the original image", async () => {
    const previousFileReader = Object.getOwnPropertyDescriptor(
      globalThis,
      "FileReader",
    );
    class FailingFileReader {
      result: string | null = null;
      onerror: (() => void) | null = null;
      onabort: (() => void) | null = null;
      onload: (() => void) | null = null;

      readAsDataURL() {
        this.onerror?.();
      }
    }

    Object.defineProperty(globalThis, "FileReader", {
      configurable: true,
      value: FailingFileReader,
    });
    try {
      const file = new File(["image bytes"], "incident.jpg", {
        type: "image/jpeg",
      });
      await assert.rejects(compressImage(file), (error: unknown) =>
        error instanceof ImageCompressionError && error.code === "read-failed",
      );
    } finally {
      if (previousFileReader) {
        Object.defineProperty(globalThis, "FileReader", previousFileReader);
      } else {
        Reflect.deleteProperty(globalThis, "FileReader");
      }
    }
  });

  it("reports image decode failures", async () => {
    const previousFileReader = Object.getOwnPropertyDescriptor(
      globalThis,
      "FileReader",
    );
    const previousImage = Object.getOwnPropertyDescriptor(globalThis, "Image");
    class SuccessfulFileReader {
      result: string | null = "data:image/jpeg;base64,/9j/";
      onerror: (() => void) | null = null;
      onabort: (() => void) | null = null;
      onload: (() => void) | null = null;

      readAsDataURL() {
        this.onload?.();
      }
    }
    class FailingImage {
      naturalWidth = 0;
      naturalHeight = 0;
      onerror: (() => void) | null = null;
      onload: (() => void) | null = null;

      set src(_value: string) {
        this.onerror?.();
      }
    }

    Object.defineProperty(globalThis, "FileReader", {
      configurable: true,
      value: SuccessfulFileReader,
    });
    Object.defineProperty(globalThis, "Image", {
      configurable: true,
      value: FailingImage,
    });
    try {
      const file = new File(["image bytes"], "incident.jpg", {
        type: "image/jpeg",
      });
      await assert.rejects(compressImage(file), (error: unknown) =>
        error instanceof ImageCompressionError &&
        error.code === "decode-failed",
      );
    } finally {
      if (previousFileReader) {
        Object.defineProperty(globalThis, "FileReader", previousFileReader);
      } else {
        Reflect.deleteProperty(globalThis, "FileReader");
      }
      if (previousImage) {
        Object.defineProperty(globalThis, "Image", previousImage);
      } else {
        Reflect.deleteProperty(globalThis, "Image");
      }
    }
  });
});
