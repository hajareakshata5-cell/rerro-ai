import assert from "node:assert/strict";
import {
  act,
  createElement,
  createRef,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import type { Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { after, describe, it } from "node:test";
import { JSDOM } from "jsdom";
import IncidentInputPanel from "../src/components/IncidentInputPanel.tsx";
import IncidentResultPanel from "../src/components/IncidentResultPanel.tsx";
import { useSpeechRecognition } from "../src/hooks/useSpeechRecognition.ts";
import { useSpeechSynthesis } from "../src/hooks/useSpeechSynthesis.ts";
import { createFallbackAnalysis } from "../src/lib/fallback-analysis.ts";
import {
  languageCodeById,
  languageOptions,
  operatorCopy,
  placeholders,
  type UiLanguage,
} from "../src/lib/ui-copy.ts";

const languages: readonly UiLanguage[] = ["mr", "hi", "kn", "en"];
const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost",
});

Object.defineProperties(globalThis, {
  window: { configurable: true, value: dom.window },
  document: { configurable: true, value: dom.window.document },
  navigator: { configurable: true, value: dom.window.navigator },
  HTMLElement: { configurable: true, value: dom.window.HTMLElement },
  File: { configurable: true, value: dom.window.File },
  Event: { configurable: true, value: dom.window.Event },
  IS_REACT_ACT_ENVIRONMENT: { configurable: true, value: true },
});

const { createRoot } = await import("react-dom/client");
const [{ default: axe }, { default: Home }] = await Promise.all([
  import("axe-core"),
  import("../src/app/page.tsx"),
]);

function SpeechRecognitionProbe({
  onTranscript,
}: {
  onTranscript: (transcript: string) => void;
}) {
  const { isRecording, errorMessage, toggleListening, clearError } =
    useSpeechRecognition(
      "en-US",
      { unavailable: "Speech unavailable", failed: "Speech failed" },
      onTranscript,
    );
  return createElement(
    "div",
    null,
    createElement("output", { "data-testid": "speech-state" }, isRecording ? "recording" : "idle"),
    createElement("p", { "data-testid": "speech-error" }, errorMessage ?? ""),
    createElement("button", { "data-action": "toggle", onClick: toggleListening }, "Toggle"),
    createElement("button", { "data-action": "clear", onClick: clearError }, "Clear"),
  );
}

function SpeechSynthesisProbe() {
  const { isSpeaking, speak, stopSpeaking } = useSpeechSynthesis();
  return createElement(
    "div",
    null,
    createElement("output", { "data-testid": "speech-state" }, isSpeaking ? "speaking" : "idle"),
    createElement("button", {
      "data-action": "speak",
      onClick: () => speak("Pump incident", "mr-IN"),
    }, "Speak"),
    createElement("button", { "data-action": "stop", onClick: stopSpeaking }, "Stop"),
  );
}

after(() => dom.window.close());

async function mount(element: ReactNode): Promise<{
  container: HTMLDivElement;
  root: Root;
}> {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(element));
  return { container, root };
}

async function unmount(root: Root, container: HTMLElement): Promise<void> {
  await act(async () => root.unmount());
  container.remove();
}

function restoreProperty(
  target: object,
  key: string,
  descriptor: PropertyDescriptor | undefined,
): void {
  if (descriptor) Object.defineProperty(target, key, descriptor);
  else Reflect.deleteProperty(target, key);
}

describe("incident panels render accessible localized markup", () => {
  it("clears an attached image from the remove-photo control", () => {
    const removedImages: Array<string | null> = [];
    const copy = operatorCopy.en;
    const tree = IncidentInputPanel({
      prompt: "",
      imagePreview: "data:image/jpeg;base64,/9j/",
      languageSelection: "en",
      copy,
      isLoading: false,
      isRecording: false,
      errorMessage: null,
      onPromptChange: () => {},
      onImageChange: (image) => removedImages.push(image),
      onLanguageChange: () => {},
      onToggleListening: () => {},
      onClearError: () => {},
      onError: () => {},
      onSubmit: () => {},
      placeholder: placeholders.en,
      speechLanguageCode: languageCodeById.en,
    });

    let removeButton:
      | ReactElement<{
          "aria-label"?: string;
          children?: ReactNode;
          onClick?: unknown;
        }>
      | undefined;
    const visit = (node: ReactNode): void => {
      if (Array.isArray(node)) {
        node.forEach(visit);
        return;
      }
      if (!isValidElement<{
        "aria-label"?: string;
        children?: ReactNode;
        onClick?: unknown;
      }>(node)) {
        return;
      }
      if (
        node.type === "button" &&
        node.props["aria-label"] === copy.removePhoto
      ) {
        removeButton = node;
      }
      visit(node.props.children);
    };

    visit(tree);
    assert.ok(removeButton);
    const onRemovePhoto = removeButton.props.onClick;
    if (typeof onRemovePhoto !== "function") {
      assert.fail("Remove-photo button must have a click handler");
    }
    Reflect.apply(onRemovePhoto, undefined, []);
    assert.deepEqual(removedImages, [null]);
  });

  it("renders localized input labels, language attributes, and touch targets", () => {
    for (const language of languages) {
      const copy = operatorCopy[language];
      const markup = renderToStaticMarkup(
        createElement(IncidentInputPanel, {
          prompt: "",
          imagePreview: null,
          languageSelection: language,
          copy,
          isLoading: false,
          isRecording: true,
          errorMessage: null,
          onPromptChange: () => {},
          onImageChange: () => {},
          onLanguageChange: () => {},
          onToggleListening: () => {},
          onClearError: () => {},
          onError: () => {},
          onSubmit: () => {},
          placeholder: placeholders[language],
          speechLanguageCode: languageCodeById[language],
        }),
      );

      assert.ok(markup.includes(`aria-label="${copy.voiceInput}"`));
      assert.ok(markup.includes('aria-pressed="true"'));
      assert.ok(markup.includes(`lang="${language}"`));
      assert.ok(markup.includes('aria-live="polite"'));
      assert.ok(markup.includes("min-h-[44px] min-w-[44px]"));
      assert.ok(
        markup.includes(
          "focus-within:ring-2 focus-within:ring-cyan-400 focus-within:ring-offset-2 focus-within:ring-offset-slate-950",
        ),
      );
      assert.match(
        markup,
        /<label[^>]*for="incident-image"[^>]*>[\s\S]*?<input[^>]*type="file"[\s\S]*?<\/label>/,
      );
      for (const option of languageOptions) {
        assert.ok(markup.includes(`lang="${option.lang}"`));
      }
    }
  });

  it("renders localized fallback and verified result status without conflating them", () => {
    for (const language of languages) {
      const copy = operatorCopy[language];
      const analysis = createFallbackAnalysis(languageCodeById[language]);
      const renderResult = (isVerifiedLive: boolean) =>
        renderToStaticMarkup(
          createElement(IncidentResultPanel, {
            analysis,
            isVerifiedLive,
            isSpeaking: false,
            onSpeak: () => {},
            onStopSpeaking: () => {},
            headingRef: createRef<HTMLHeadingElement>(),
            copy,
          }),
        );

      const fallbackMarkup = renderResult(false);
      assert.ok(fallbackMarkup.includes(copy.offlineFallback));
      assert.ok(!fallbackMarkup.includes(copy.schemaVerified));
      assert.ok(fallbackMarkup.includes(`lang="${language}"`));
      assert.ok(fallbackMarkup.includes('aria-live="polite"'));
      assert.ok(fallbackMarkup.includes(`aria-label="${copy.listenToResponse}"`));
      assert.ok(fallbackMarkup.includes("min-h-[44px] min-w-[44px]"));

      const verifiedMarkup = renderResult(true);
      assert.ok(verifiedMarkup.includes(copy.schemaVerified));
      assert.ok(!verifiedMarkup.includes(copy.offlineFallback));
    }
  });

  it("runs localized input interactions and reports invalid pasted and selected files", async () => {
    const copy = operatorCopy.mr;
    const events: string[] = [];
    const { container, root } = await mount(
      createElement(IncidentInputPanel, {
        prompt: "Pump leak",
        imagePreview: null,
        languageSelection: "mr",
        copy,
        isLoading: false,
        isRecording: false,
        errorMessage: copy.imageTypeError,
        onPromptChange: (value: string) => events.push(`prompt:${value}`),
        onImageChange: (value: string | null) => events.push(`image:${value}`),
        onLanguageChange: (language: string) => events.push(`language:${language}`),
        onToggleListening: () => events.push("voice"),
        onClearError: () => events.push("clear-error"),
        onError: (message: string | null) => events.push(`error:${message}`),
        onSubmit: () => events.push("submit"),
        placeholder: placeholders.mr,
        speechLanguageCode: languageCodeById.mr,
      }),
    );

    try {
      const textarea = container.querySelector("textarea");
      assert.ok(textarea);
      const valueSetter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        "value",
      )?.set;
      valueSetter?.call(textarea, "Boiler pump leak");
      await act(async () => {
        textarea.dispatchEvent(new window.Event("input", { bubbles: true }));
      });

      await act(async () => {
        container.querySelector<HTMLButtonElement>('button[lang="hi"]')?.click();
        container
          .querySelector<HTMLButtonElement>(
            `button[aria-label="${copy.voiceInput}"]`,
          )
          ?.click();
      });
      await act(async () => {
        container.querySelector("form")?.dispatchEvent(
          new window.Event("submit", { bubbles: true, cancelable: true }),
        );
      });

      const invalidImage = new window.File(["not an image"], "notes.txt", {
        type: "text/plain",
      });
      const fileInput = container.querySelector<HTMLInputElement>(
        'input[type="file"]',
      );
      assert.ok(fileInput);
      Object.defineProperty(fileInput, "files", {
        configurable: true,
        value: [invalidImage],
      });
      await act(async () => {
        fileInput.dispatchEvent(new window.Event("change", { bubbles: true }));
        await Promise.resolve();
      });

      const paste = new window.Event("paste", {
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(paste, "clipboardData", {
        value: {
          items: [{ type: "image/png", getAsFile: () => invalidImage }],
        },
      });
      await act(async () => {
        textarea.dispatchEvent(paste);
        await Promise.resolve();
      });

      assert.ok(events.includes("prompt:Boiler pump leak"));
      assert.ok(events.includes("clear-error"));
      assert.ok(events.includes("language:hi"));
      assert.ok(events.includes("voice"));
      assert.ok(events.includes("submit"));
      assert.equal(
        events.filter((event) => event === `error:${copy.imageTypeError}`).length,
        2,
      );
    } finally {
      await unmount(root, container);
    }
  });

  it("runs result controls, simulation updates, report exports, and cleanup", async () => {
    const copy = operatorCopy.en;
    const analysis = createFallbackAnalysis("en-US");
    const events: string[] = [];
    const { container, root } = await mount(
      createElement(IncidentResultPanel, {
        analysis,
        isVerifiedLive: false,
        isSpeaking: false,
        onSpeak: () => events.push("speak"),
        onStopSpeaking: () => events.push("stop-speaking"),
        headingRef: createRef<HTMLHeadingElement>(),
        copy,
      }),
    );
    const queuedTimers: Array<{ id: number; run: () => void }> = [];
    const clearedTimers = new Set<number>();
    let nextTimerId = 0;
    const originalSetTimeout = window.setTimeout;
    const originalClearTimeout = window.clearTimeout;
    const originalPrint = window.print;
    const originalAnchorClick = window.HTMLAnchorElement.prototype.click;

    window.setTimeout = ((handler: TimerHandler) => {
      const id = ++nextTimerId;
      if (typeof handler === "function") {
        queuedTimers.push({ id, run: () => handler() });
      }
      return id;
    }) as typeof window.setTimeout;
    window.clearTimeout = ((timerId?: number) => {
      if (typeof timerId === "number") clearedTimers.add(timerId);
    }) as typeof window.clearTimeout;
    window.print = () => events.push("print");
    window.HTMLAnchorElement.prototype.click = () => {};
    let isMounted = true;

    try {
      await act(async () => {
        container.querySelector<HTMLButtonElement>(
          `button[aria-label="${copy.listenToResponse}"]`,
        )?.click();
      });
      await act(async () => {
        root.render(
          createElement(IncidentResultPanel, {
            analysis,
            isVerifiedLive: true,
            isSpeaking: true,
            onSpeak: () => events.push("speak"),
            onStopSpeaking: () => events.push("stop-speaking"),
            headingRef: createRef<HTMLHeadingElement>(),
            copy,
          }),
        );
      });
      await act(async () => {
        container.querySelector<HTMLButtonElement>(
          `button[aria-label="${copy.stopSpeaking}"]`,
        )?.click();
        container
          .querySelectorAll<HTMLButtonElement>("button")
          .forEach((button) => {
            if (button.textContent?.includes(copy.exportMarkdown)) button.click();
            if (button.textContent?.includes(copy.exportJson)) button.click();
            if (button.textContent?.includes(copy.printReport)) button.click();
          });
        Array.from(container.querySelectorAll<HTMLButtonElement>("button"))
          .find((button) =>
            button.textContent?.includes(copy.previewResponsePlan),
          )
          ?.click();
      });
      assert.ok(container.textContent?.includes(copy.simulating));

      await act(async () => {
        queuedTimers
          .filter(({ id }) => !clearedTimers.has(id))
          .forEach(({ run }) => run());
      });

      assert.ok(events.includes("speak"));
      assert.ok(events.includes("stop-speaking"));
      assert.ok(events.includes("print"));
      assert.ok(container.textContent?.includes(copy.previewComplete));
      await act(async () => {
        Array.from(container.querySelectorAll<HTMLButtonElement>("button"))
          .find((button) =>
            button.textContent?.includes(copy.previewResponsePlan),
          )
          ?.click();
      });
      await unmount(root, container);
      isMounted = false;
      assert.ok(clearedTimers.size > 0);
    } finally {
      if (isMounted) await unmount(root, container);
      window.setTimeout = originalSetTimeout;
      window.clearTimeout = originalClearTimeout;
      window.print = originalPrint;
      window.HTMLAnchorElement.prototype.click = originalAnchorClick;
    }
  });

  it("smoke-tests the full page language and submission flow with axe", async () => {
    const analysis = createFallbackAnalysis("en-US");
    const requests: Array<{ prompt: string; languageCode: string }> = [];
    const originalFetch = globalThis.fetch;
    document.title = "RERRO accessibility test";
    globalThis.fetch = async (_input, init) => {
      requests.push(
        JSON.parse(String(init?.body)) as {
          prompt: string;
          languageCode: string;
        },
      );
      return new Response(JSON.stringify(analysis), {
        headers: {
          "Content-Type": "application/json",
          "X-RERRO-Analysis-Source": "live",
        },
      });
    };

    const { container, root } = await mount(createElement(Home));
    try {
      assert.ok(container.textContent?.includes("RERRO Safety Triage"));

      await act(async () => {
        container.querySelector<HTMLButtonElement>('button[lang="kn"]')?.click();
      });
      assert.equal(document.documentElement.lang, "kn");
      assert.ok(container.textContent?.includes(operatorCopy.kn.headerSubtitle));

      await act(async () => {
        container.querySelector<HTMLButtonElement>('button[lang="en"]')?.click();
      });
      assert.equal(document.documentElement.lang, "en");

      const textarea = container.querySelector("textarea");
      assert.ok(textarea);
      Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        "value",
      )?.set?.call(textarea, "An industrial pump is leaking.");
      await act(async () => {
        textarea.dispatchEvent(new window.Event("input", { bubbles: true }));
      });

      await act(async () => {
        container.querySelector("form")?.dispatchEvent(
          new window.Event("submit", { bubbles: true, cancelable: true }),
        );
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      });

      assert.deepEqual(requests, [
        {
          prompt: "An industrial pump is leaking.",
          image: "",
          languageCode: "en-US",
        },
      ]);
      assert.ok(container.textContent?.includes(operatorCopy.en.resultHeading));
      assert.ok(container.textContent?.includes(operatorCopy.en.schemaVerified));

      const { violations } = await axe.run(document);
      assert.equal(
        violations.length,
        0,
        violations
          .map(({ id, impact, help }) => `${id} (${impact}): ${help}`)
          .join("\n"),
      );
    } finally {
      await unmount(root, container);
      globalThis.fetch = originalFetch;
    }
  });

  it("appends speech transcripts, speaks results, and toggles audio playback", async () => {
    const recognitionDescriptor = Object.getOwnPropertyDescriptor(
      window,
      "SpeechRecognition",
    );
    const synthesisDescriptor = Object.getOwnPropertyDescriptor(
      window,
      "speechSynthesis",
    );
    const utteranceDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "SpeechSynthesisUtterance",
    );
    const originalFetch = globalThis.fetch;
    const requests: Array<{
      prompt: string;
      image: string;
      languageCode: string;
    }> = [];
    const recognitionInstances: MockRecognition[] = [];

    class MockRecognition {
      lang = "";
      continuous = false;
      interimResults = false;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onresult:
        | ((event: {
            results: ArrayLike<ArrayLike<{ transcript: string }>>;
          }) => void)
        | null = null;

      constructor() {
        recognitionInstances.push(this);
      }

      start() {
        this.onstart?.();
      }

      stop() {}
    }

    class MockUtterance {
      lang = "";
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;

      constructor(readonly text: string) {}
    }
    const utterances: MockUtterance[] = [];

    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: MockRecognition,
    });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        cancel: () => {},
        speak: (utterance: MockUtterance) => utterances.push(utterance),
      },
    });
    Object.defineProperty(globalThis, "SpeechSynthesisUtterance", {
      configurable: true,
      value: MockUtterance,
    });
    globalThis.fetch = async (_input, init) => {
      requests.push(
        JSON.parse(String(init?.body)) as {
          prompt: string;
          image: string;
          languageCode: string;
        },
      );
      return new Response(JSON.stringify(createFallbackAnalysis("en-US")), {
        headers: {
          "Content-Type": "application/json",
          "X-RERRO-Analysis-Source": "live",
        },
      });
    };

    const { container, root } = await mount(createElement(Home));
    try {
      const textarea = container.querySelector("textarea");
      assert.ok(textarea);
      Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        "value",
      )?.set?.call(textarea, "Pump leak");
      await act(async () => {
        textarea.dispatchEvent(new window.Event("input", { bubbles: true }));
      });

      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            `button[aria-label="${operatorCopy.en.voiceInput}"]`,
          )
          ?.click();
      });
      const recognitionInstance = recognitionInstances[0];
      assert.ok(recognitionInstance);
      await act(async () => {
        recognitionInstance?.onresult?.({
          results: [[{ transcript: "near the boiler" }]],
        });
      });
      assert.equal(textarea.value, "Pump leak near the boiler");

      await act(async () => {
        container.querySelector("form")?.dispatchEvent(
          new window.Event("submit", { bubbles: true, cancelable: true }),
        );
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      });

      assert.deepEqual(requests, [
        {
          prompt: "Pump leak near the boiler",
          image: "",
          languageCode: "en-US",
        },
      ]);
      assert.equal(utterances.length, 1);
      assert.equal(utterances[0].lang, "en-US");

      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            `button[aria-label="${operatorCopy.en.stopSpeaking}"]`,
          )
          ?.click();
      });
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            `button[aria-label="${operatorCopy.en.listenToResponse}"]`,
          )
          ?.click();
      });
      assert.equal(utterances.length, 2);
    } finally {
      await unmount(root, container);
      globalThis.fetch = originalFetch;
      restoreProperty(window, "SpeechRecognition", recognitionDescriptor);
      restoreProperty(window, "speechSynthesis", synthesisDescriptor);
      restoreProperty(
        globalThis,
        "SpeechSynthesisUtterance",
        utteranceDescriptor,
      );
    }
  });

  it("handles invalid API responses and clears the error banner after edits", async () => {
    const cases = [
      () => new Response("invalid JSON"),
      () =>
        new Response(JSON.stringify({ error: "unavailable" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        }),
      () =>
        new Response(JSON.stringify({}), {
          headers: { "Content-Type": "application/json" },
        }),
      () =>
        new Response(JSON.stringify(createFallbackAnalysis("mr-IN")), {
          headers: { "Content-Type": "application/json" },
        }),
    ];
    const originalFetch = globalThis.fetch;

    try {
      for (const responseFactory of cases) {
        let fetchCalls = 0;
        globalThis.fetch = async () => {
          fetchCalls += 1;
          return responseFactory();
        };
        const { container, root } = await mount(createElement(Home));

        try {
          await act(async () => {
            container.querySelector("form")?.dispatchEvent(
              new window.Event("submit", { bubbles: true, cancelable: true }),
            );
          });
          assert.equal(fetchCalls, 0);

          const textarea = container.querySelector("textarea");
          assert.ok(textarea);
          Object.getOwnPropertyDescriptor(
            window.HTMLTextAreaElement.prototype,
            "value",
          )?.set?.call(textarea, "Pump leak");
          await act(async () => {
            textarea.dispatchEvent(new window.Event("input", { bubbles: true }));
          });
          await act(async () => {
            container.querySelector("form")?.dispatchEvent(
              new window.Event("submit", { bubbles: true, cancelable: true }),
            );
            await new Promise<void>((resolve) => setTimeout(resolve, 0));
          });

          assert.ok(container.querySelector('[role="alert"]'));
          assert.ok(
            container.textContent?.includes(operatorCopy.en.offlineFallback),
          );
          Object.getOwnPropertyDescriptor(
            window.HTMLTextAreaElement.prototype,
            "value",
          )?.set?.call(textarea, "Pump leak checked");
          await act(async () => {
            textarea.dispatchEvent(new window.Event("input", { bubbles: true }));
          });
          assert.equal(container.querySelector('[role="alert"]'), null);
        } finally {
          await unmount(root, container);
        }
      }
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

});

describe("speech hook lifecycle and failure handling", () => {
  it("reports unsupported speech recognition and clears its localized error", async () => {
    const recognitionDescriptor = Object.getOwnPropertyDescriptor(
      window,
      "SpeechRecognition",
    );
    const webkitDescriptor = Object.getOwnPropertyDescriptor(
      window,
      "webkitSpeechRecognition",
    );
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(window, "webkitSpeechRecognition", {
      configurable: true,
      value: undefined,
    });

    const mounted = await mount(
      createElement(SpeechRecognitionProbe, { onTranscript: () => {} }),
    );
    try {
      await act(async () => {
        mounted.container
          .querySelector<HTMLButtonElement>('[data-action="toggle"]')
          ?.click();
      });
      assert.equal(
        mounted.container.querySelector('[data-testid="speech-error"]')
          ?.textContent,
        "Speech unavailable",
      );
      await act(async () => {
        mounted.container
          .querySelector<HTMLButtonElement>('[data-action="clear"]')
          ?.click();
      });
      assert.equal(
        mounted.container.querySelector('[data-testid="speech-error"]')
          ?.textContent,
        "",
      );
    } finally {
      await unmount(mounted.root, mounted.container);
      if (recognitionDescriptor) {
        Object.defineProperty(window, "SpeechRecognition", recognitionDescriptor);
      } else {
        Reflect.deleteProperty(window, "SpeechRecognition");
      }
      if (webkitDescriptor) {
        Object.defineProperty(window, "webkitSpeechRecognition", webkitDescriptor);
      } else {
        Reflect.deleteProperty(window, "webkitSpeechRecognition");
      }
    }
  });

  it("starts, stops, transcribes, and reports recognition errors", async () => {
    const recognitionDescriptor = Object.getOwnPropertyDescriptor(
      window,
      "SpeechRecognition",
    );
    const webkitDescriptor = Object.getOwnPropertyDescriptor(
      window,
      "webkitSpeechRecognition",
    );
    const transcripts: string[] = [];
    let throwOnStart = true;
    let throwOnStop = false;
    let stopCalls = 0;

    class MockRecognition {
      lang = "";
      continuous = false;
      interimResults = false;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onresult:
        | ((event: {
            results: ArrayLike<ArrayLike<{ transcript: string }>>;
          }) => void)
        | null = null;

      constructor() {
        recognitionInstances.push(this);
      }

      start() {
        if (throwOnStart) throw new Error("start failed");
        this.onstart?.();
      }

      stop() {
        stopCalls += 1;
        if (throwOnStop) throw new Error("stop failed");
        this.onend?.();
      }
    }
    const recognitionInstances: MockRecognition[] = [];
    const latestRecognition = () =>
      recognitionInstances[recognitionInstances.length - 1];

    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: MockRecognition,
    });
    Object.defineProperty(window, "webkitSpeechRecognition", {
      configurable: true,
      value: undefined,
    });

    const mounted = await mount(
      createElement(SpeechRecognitionProbe, {
        onTranscript: (transcript: string) => transcripts.push(transcript),
      }),
    );
    try {
      const state = () =>
        mounted.container.querySelector('[data-testid="speech-state"]')
          ?.textContent;
      const toggle = () =>
        mounted.container
          .querySelector<HTMLButtonElement>('[data-action="toggle"]')
          ?.click();

      await act(async () => toggle());
      assert.equal(
        mounted.container.querySelector('[data-testid="speech-error"]')
          ?.textContent,
        "Speech failed",
      );
      assert.equal(state(), "idle");

      throwOnStart = false;
      await act(async () => toggle());
      assert.equal(state(), "recording");
      assert.equal(latestRecognition()?.lang, "en-US");
      latestRecognition()?.onresult?.({
        results: [[{ transcript: "   " }]],
      });
      latestRecognition()?.onresult?.({
        results: [[{ transcript: "  Pump leak  " }]],
      });
      assert.deepEqual(transcripts, ["Pump leak"]);

      const endedRecognition = latestRecognition();
      await act(async () => endedRecognition?.onend?.());
      assert.equal(state(), "idle");
      endedRecognition?.onresult?.({
        results: [[{ transcript: "stale result" }]],
      });
      assert.deepEqual(transcripts, ["Pump leak"]);

      Object.defineProperty(window, "SpeechRecognition", {
        configurable: true,
        value: undefined,
      });
      Object.defineProperty(window, "webkitSpeechRecognition", {
        configurable: true,
        value: MockRecognition,
      });
      await act(async () => toggle());
      assert.equal(state(), "recording");
      await act(async () => latestRecognition()?.onerror?.());
      assert.equal(state(), "idle");
      assert.equal(
        mounted.container.querySelector('[data-testid="speech-error"]')
          ?.textContent,
        "Speech failed",
      );

      await act(async () => {
        mounted.container
          .querySelector<HTMLButtonElement>('[data-action="clear"]')
          ?.click();
      });
      await act(async () => toggle());
      throwOnStop = true;
      await act(async () => toggle());
      assert.equal(state(), "idle");
      assert.equal(
        mounted.container.querySelector('[data-testid="speech-error"]')
          ?.textContent,
        "Speech failed",
      );

      throwOnStop = false;
      await act(async () => toggle());
      assert.equal(state(), "recording");
    } finally {
      await unmount(mounted.root, mounted.container);
      if (recognitionDescriptor) {
        Object.defineProperty(window, "SpeechRecognition", recognitionDescriptor);
      } else {
        Reflect.deleteProperty(window, "SpeechRecognition");
      }
      if (webkitDescriptor) {
        Object.defineProperty(window, "webkitSpeechRecognition", webkitDescriptor);
      } else {
        Reflect.deleteProperty(window, "webkitSpeechRecognition");
      }
    }

    assert.ok(stopCalls >= 2);
  });

  it("handles unavailable synthesis, utterance completion/errors, stop, and cleanup", async () => {
    const synthesisDescriptor = Object.getOwnPropertyDescriptor(
      window,
      "speechSynthesis",
    );
    const utteranceDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "SpeechSynthesisUtterance",
    );
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: undefined,
    });

    const unavailable = await mount(createElement(SpeechSynthesisProbe));
    try {
      await act(async () => {
        unavailable.container
          .querySelector<HTMLButtonElement>('[data-action="speak"]')
          ?.click();
      });
      assert.equal(
        unavailable.container.querySelector('[data-testid="speech-state"]')
          ?.textContent,
        "idle",
      );
      await act(async () => {
        unavailable.container
          .querySelector<HTMLButtonElement>('[data-action="stop"]')
          ?.click();
      });
    } finally {
      await unmount(unavailable.root, unavailable.container);
    }

    class MockUtterance {
      lang = "";
      onend: ((event: unknown) => void) | null = null;
      onerror: ((event: unknown) => void) | null = null;

      constructor(readonly text: string) {}
    }

    const utterances: MockUtterance[] = [];
    let cancelCalls = 0;
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        cancel: () => {
          cancelCalls += 1;
        },
        speak: (utterance: MockUtterance) => utterances.push(utterance),
      },
    });
    Object.defineProperty(globalThis, "SpeechSynthesisUtterance", {
      configurable: true,
      value: MockUtterance,
    });

    const supported = await mount(createElement(SpeechSynthesisProbe));
    try {
      const state = () =>
        supported.container.querySelector('[data-testid="speech-state"]')
          ?.textContent;
      const speak = () =>
        supported.container
          .querySelector<HTMLButtonElement>('[data-action="speak"]')
          ?.click();

      await act(async () => speak());
      assert.equal(state(), "speaking");
      assert.equal(utterances[0].lang, "mr-IN");
      assert.equal(utterances[0].text, "Pump incident");
      await act(async () => utterances[0].onerror?.({}));
      assert.equal(state(), "idle");

      await act(async () => speak());
      await act(async () => utterances[1].onend?.({}));
      assert.equal(state(), "idle");

      await act(async () => speak());
      await act(async () => {
        supported.container
          .querySelector<HTMLButtonElement>('[data-action="stop"]')
          ?.click();
      });
      assert.equal(state(), "idle");
      assert.ok(cancelCalls >= 4);
    } finally {
      await unmount(supported.root, supported.container);
      if (synthesisDescriptor) {
        Object.defineProperty(window, "speechSynthesis", synthesisDescriptor);
      } else {
        Reflect.deleteProperty(window, "speechSynthesis");
      }
      if (utteranceDescriptor) {
        Object.defineProperty(
          globalThis,
          "SpeechSynthesisUtterance",
          utteranceDescriptor,
        );
      } else {
        Reflect.deleteProperty(globalThis, "SpeechSynthesisUtterance");
      }
    }
  });
});
