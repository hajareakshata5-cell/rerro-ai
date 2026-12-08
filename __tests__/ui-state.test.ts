import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isVerifiedLiveResponse } from "../src/lib/analysis-source.ts";
import { createFallbackAnalysis } from "../src/lib/fallback-analysis.ts";
import {
  detectLanguageCode,
  parseIncidentAnalysis,
} from "../src/lib/incident-schema.ts";
import {
  compressImage,
  ImageCompressionError,
} from "../src/utils/imageCompression.ts";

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
