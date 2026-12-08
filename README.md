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

The browser compresses and submits optional image evidence with the incident text. A server-side Next.js route validates inputs and image magic bytes, checks browser request origins, applies a localized per-IP sliding-window limit (15 requests/minute), and calls Gemini using a server-only API key. Structured responses are schema-checked and safety-filtered; unavailable or unsafe responses receive deterministic localized fallback guidance. The safety filter is a defense-in-depth heuristic, not a guarantee; human review and approved site procedures remain essential.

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

- `npm test` runs Node's built-in coverage-enabled test runner, excludes `__tests__/**` from coverage, and measures the `src/` files directly. The latest source-only report measured 97.63% lines, 86.17% branches, and 95.50% functions; gates are 90%, 75%, and 90%, respectively. `IncidentInputPanel.tsx` coverage is 96.28% lines / 79.17% branches / 90.00% functions, and `IncidentResultPanel.tsx` is 100% in all three measures. Branch coverage is lower in `proxy.ts` (50.00%) and `rate-limit.ts` (84.62%). Tests cover schema and four-language success, fallback/model/timeouts, image forwarding/signatures, compression errors, localized rate limiting, proxy headers, same-origin enforcement, language resolution, localized UI copy/report exports, localized component markup and interactions, and unsafe PPE/LOTO/interlock/confined-space output.
- Production CSP uses a per-request nonce, `frame-ancestors 'none'`, and no `'unsafe-inline'` in `script-src`; proxy headers also set COOP/CORP, HSTS, and content/referrer protections. Output filtering uses heuristic pattern checks as an additional safeguard; it cannot guarantee detection of every unsafe response and does not replace qualified human review.
- The source footprint is `< 0.42 MiB (~0.41 MiB)`, excluding ignored dependencies and build output, below the 10 MB submission limit.
- A warmed local language-switch render measured ~248 ms; this is not a cold-load or production benchmark. Dynamic nonce CSP requires on-demand rendering; Gemini model IDs are listed as stable in Google's model documentation, and calls use low thinking with the bounded timeout budget.
- CI audits dependencies and runs lint, type-check, tests, and a production build on pushes and pull requests to `main`.

## Live Application Link

https://rerro-ai.vercel.app

## Assumptions & Limitations

- RERRO is a hackathon prototype, not a certified safety system or dispatch service. Operators must verify AI guidance and follow approved procedures.
- The in-memory per-instance rate limiter is best-effort edge protection, not a durable or global quota; multi-instance deployments need a shared store for consistent enforcement.
- Live analysis requires the Gemini API key and network access. Browser speech features vary by browser, language, and permissions.
- Submitted images are sent to the configured AI provider; only submit images you are authorized to share.
- The app uses dynamic rendering for nonce-based CSP and is not statically generated or served from default CDN page caching.
