# RERRO — Resilient Emergency Response & Resource Orchestrator

## Chosen Vertical (Industries)

**Industries — Industrial Safety & Emergency Response Automation.** RERRO targets industrial sites such as factories, warehouses, and plants.

## Problem Identified

Industrial incident details arrive as unstructured text, speech, or photos. Delays and inconsistent reporting can impede a coordinated initial response.

## Target Audience

Industrial safety officers, site incident commanders, control-room operators, and emergency response coordinators.

## Proposed Solution

RERRO turns incident descriptions and optional images into a structured triage summary and response plan. It supports Marathi, Hindi, Kannada, and English. It is decision support only; it does not dispatch responders or replace approved site procedures.

## Approach & Logic

The browser compresses and submits optional image evidence with the incident text. A server-side Next.js route validates inputs and image magic bytes, checks browser request origins, applies a localized per-IP sliding-window limit (15 requests/minute), and calls Gemini using a server-only API key. The Gemini system instruction is the primary safety guardrail; a fast deterministic regex/normalizer filter provides defense in depth on incoming prompts and generated output, and unsafe or unavailable analysis falls back to deterministic localized safe guidance. None of these layers guarantees detection of every unsafe request or response; human review and approved site procedures remain essential.

The route uses [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) as its primary model and [Gemini 3.8 Flash](https://aistudio.google.com/docs/models/gemini-3.8-flash) as fallback, with an 8-second per-model timeout and a 15-second total deadline. The UI also supports optional browser speech recognition, speech synthesis, and timestamped Markdown/JSON report export.

## Technology Stack

- Next.js App Router, React, and TypeScript
- Tailwind CSS and Lucide icons
- Google Gemini API (`@google/genai`)
- Browser Web Speech APIs
- Vercel deployment

## Local Deployment Instructions

Requirements: Node.js 22.17 or later and npm.

1. Clone the repository and install the locked dependencies:

   ```bash
   git clone https://github.com/hajareakshata5-cell/rerro-ai.git
   cd rerro-ai
   npm ci
   ```

2. Create a private `.env.local` in the project root:

   ```text
   GEMINI_API_KEY=your_gemini_api_key
   ```

   `.env.local` is excluded by `.gitignore`; never commit the key.

3. Start the app at `http://localhost:3000`:

   ```bash
   npm run dev
   ```

4. Verify the checkout:

   ```bash
   npm run lint
   npx tsc --noEmit
   npm test
   npm run build
   ```

Tests use deterministic fixtures and need no live API key. Live AI analysis requires a configured key and network access.

## How It Works

1. An operator describes an industrial incident and may attach a photo or use voice input.
2. RERRO validates the text, language, image data URL, and image signature.
3. The route returns schema-valid, safety-filtered triage or a localized fallback.
4. The operator reviews the checklist and follows approved site procedures; speech and report export are optional.

## Sample Inputs & Expected Outputs

**Input:** Marathi report: “बॉयलर युनिट ३ मधील स्टीम पाईपमधून गळती होत आहे आणि जवळ कर्मचारी आहेत.” Attach an authorized boiler-area photo.

**Illustrative structured result:**

```json
{
  "languageCode": "mr-IN",
  "title": "बॉयलर युनिट ३ मधील स्टीम गळती",
  "overview": "गळतीजवळ कर्मचारी आहेत. सुरक्षित अंतरावर जा आणि मंजूर साइट प्रतिसाद योजना सक्रिय करा.",
  "priorityLevel": "CRITICAL",
  "cards": [
    { "heading": "तत्काळ कृती", "detail": "कर्मचाऱ्यांना सुरक्षित ठिकाणी हलवा.", "action": "साइट प्रतिसाद योजना सक्रिय करा" },
    { "heading": "PPE आणि ऊर्जा नियंत्रण", "detail": "साइट PPE वापरा; LOTO किंवा इंटरलॉक बायपास करू नका.", "action": "मंजूर प्रक्रिया पाळा" },
    { "heading": "वाढीव प्रतिसाद", "detail": "घटना समन्वयकाला कळवा; गरज असल्यास पात्र मदत मागवा.", "action": "समन्वयकाला कळवा" }
  ],
  "executionPlan": [
    "पायरी १: लोकांना धोक्याच्या क्षेत्रापासून दूर हलवा.",
    "पायरी २: मंजूर साइट प्रतिसाद योजना पाळा.",
    "पायरी ३: आवश्यक असल्यास पात्र आपत्कालीन सेवांशी संपर्क करा."
  ]
}
```

The example follows the severity rubric; actual analysis depends on submitted incident evidence.

## Verification & Security Evidence

- `npm test` runs Node's built-in coverage-enabled test runner, excludes `__tests__/**` from coverage, and measures `src/` files directly. The latest source-only report measured 98.14% lines, 88.47% branches, and 96.50% functions; gates are 90%, 75%, and 90%, respectively. It includes a JSDOM axe-core scan and a full-page language/submission smoke test. The axe scan reports zero violations; JSDOM does not implement canvas, so its color-contrast evaluation can be incomplete and should also be checked in a browser. The report is:

  | Source file | Lines | Branches | Functions |
  | --- | ---: | ---: | ---: |
  | `app/api/generate/route.ts` | 98.64% | 79.45% | 92.31% |
  | `app/page.tsx` | 93.58% | 64.29% | 91.67% |
  | `components/IncidentInputPanel.tsx` | 96.28% | 84.62% | 90.00% |
  | `components/IncidentResultPanel.tsx` | 100.00% | 100.00% | 100.00% |
  | `hooks/useSpeechRecognition.ts` | 100.00% | 100.00% | 100.00% |
  | `hooks/useSpeechSynthesis.ts` | 100.00% | 100.00% | 100.00% |
  | `lib/analysis-source.ts` | 100.00% | 100.00% | 100.00% |
  | `lib/fallback-analysis.ts` | 100.00% | 100.00% | 100.00% |
  | `lib/image-validation.ts` | 92.21% | 84.62% | 100.00% |
  | `lib/incident-schema.ts` | 100.00% | 95.83% | 100.00% |
  | `lib/language-resolver.ts` | 100.00% | 100.00% | 100.00% |
  | `lib/rate-limit.ts` | 88.89% | 84.62% | 83.33% |
  | `lib/safety-filter.ts` | 100.00% | 84.44% | 100.00% |
  | `lib/ui-copy.ts` | 100.00% | 100.00% | 100.00% |
  | `proxy.ts` | 100.00% | 100.00% | 100.00% |
  | `utils/imageCompression.ts` | 95.96% | 93.33% | 91.67% |
  | `utils/incidentReport.ts` | 100.00% | 100.00% | 100.00% |

  The lowest branch coverage is in `app/page.tsx` (64.29%); all other per-file results are shown in the table. Tests also cover schema validation, four-language responses, model/timeouts, image forwarding/signatures, localized rate limiting, origin enforcement, static/API proxy matching, image-compression browser API fallbacks, UI copy/report exports, component interactions, speech-hook failure/lifecycle cases, and unsafe PPE/LOTO/interlock/confined-space output.
- Production CSP uses a per-request nonce, `frame-ancestors 'none'`, and no `'unsafe-inline'` in `script-src`; proxy headers also set COOP/CORP, HSTS, and content/referrer protections. Unsafe incoming prompts receive additional mandatory-control instructions, and generated output is checked before it is returned. Both checks are heuristic defense in depth around the primary system instruction and deterministic safe fallback, not guarantees; qualified human review remains required.
- The source footprint is `< 0.42 MiB (~0.41 MiB)`, excluding ignored dependencies and build output, below the 10 MB submission limit.
- A warmed local language-switch render measured ~248 ms; this is not a cold-load or production benchmark. Dynamic nonce CSP requires on-demand rendering; Gemini model IDs are listed as stable in Google's model documentation, and calls use low thinking with the bounded timeout budget.
- CI audits dependencies and runs lint, type-check, tests, and a production build on pushes and pull requests to `main`.

## Live Application Link

https://rerro-ai.vercel.app

## Assumptions & Limitations

- RERRO is a hackathon prototype, not a certified safety system or dispatch service. Operators must verify AI guidance and follow approved procedures.
- The in-memory rate limiter is best-effort per-serverless-instance edge protection, not a durable or global quota. It is designed for Vercel deployment, where `x-real-ip` and `x-forwarded-for` are platform-managed; multi-instance deployments needing global enforcement require a shared store.
- Live analysis requires the Gemini API key and network access. Browser speech features vary by browser, language, and permissions.
- Submitted images are sent to the configured AI provider; only submit images you are authorized to share.
- The app uses dynamic rendering for nonce-based CSP and is not statically generated or served from default CDN page caching.
