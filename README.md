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

The browser compresses and submits optional image evidence with the incident text. A server-side Next.js route validates inputs and image magic bytes, checks browser request origins, applies a localized per-client sliding-window limit (15 requests/minute), and calls Gemini using a server-only API key. When both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are configured, an atomic Redis REST script shares the limit across instances; otherwise a bounded in-memory limiter is used. The limiter is lazily initialized and cached on the first valid request; Redis REST calls abort after 2 seconds, and transient Redis failures/timeouts emit a structured warning and fall back to the bounded in-memory limiter. Partial credentials are a configuration error and return `503`. The Gemini system instruction is the primary safety guardrail; a fast deterministic regex/normalizer filter provides defense in depth on incoming prompts and generated output using auditable PPE, control-bypass, hazard-action, and safe-exception rule tables. Unsafe or unavailable analysis falls back to deterministic localized safe guidance. None of these layers guarantees detection of every unsafe request or response; human review and approved site procedures remain essential.

The route uses [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) as its primary model and [Gemini 3.8 Flash](https://aistudio.google.com/docs/models/gemini-3.8-flash) as fallback, with an 8-second per-model timeout, a 15-second total deadline, and a 2,048-token output budget for complete multilingual JSON responses. The UI also supports optional browser speech recognition, speech synthesis, and timestamped Markdown/JSON report export.

## Technology Stack

- Next.js App Router, React, and TypeScript
- Tailwind CSS and Lucide icons
- Google Gemini API (`@google/genai`)
- Optional Upstash Redis REST rate limiting (no additional client dependency)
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
   GEMINI_API_KEY=
# Optional fallback key if primary quota is exhausted:
GEMINI_API_KEY_BACKUP=your_gemini_api_key
   # Optional shared rate limiting; configure both values to enable:
   # UPSTASH_REDIS_REST_URL=https://your-database.upstash.io
   # UPSTASH_REDIS_REST_TOKEN=your_rest_token
   ```

   `.env.local` is excluded by `.gitignore`; never commit credentials. If Upstash is enabled, both values are required.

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

The same boiler-unit scenario can be reported in each supported language. These are illustrative localized result excerpts (not live API responses):

**English (`en-US`)**

```json
{
  "languageCode": "en-US",
  "title": "Steam leak at Boiler Unit 3",
  "overview": "Steam is escaping near workers. Move personnel to a safe distance and activate the approved site response plan.",
  "priorityLevel": "CRITICAL",
  "cards": [
    { "heading": "Immediate action", "detail": "Move personnel away from the leak.", "action": "Activate the site response plan." },
    { "heading": "PPE and energy control", "detail": "Use required PPE; do not bypass LOTO or interlocks.", "action": "Follow approved isolation procedures." },
    { "heading": "Escalation", "detail": "Notify the incident coordinator.", "action": "Request qualified responders as needed." }
  ],
  "executionPlan": ["Move people to a safe area.", "Follow site procedures.", "Contact qualified emergency services if needed."]
}
```

**Hindi (`hi-IN`)**

```json
{
  "languageCode": "hi-IN",
  "title": "बॉयलर यूनिट 3 में भाप का रिसाव",
  "overview": "कर्मचारियों के पास पाइप से भाप निकल रही है। सभी को सुरक्षित दूरी पर ले जाएँ और स्वीकृत साइट प्रतिक्रिया योजना सक्रिय करें।",
  "priorityLevel": "CRITICAL",
  "cards": [
    { "heading": "तत्काल कार्रवाई", "detail": "कर्मचारियों को रिसाव से दूर सुरक्षित स्थान पर ले जाएँ।", "action": "साइट प्रतिक्रिया योजना सक्रिय करें।" },
    { "heading": "PPE और ऊर्जा नियंत्रण", "detail": "आवश्यक PPE पहनें; LOTO या इंटरलॉक को बायपास न करें।", "action": "स्वीकृत आइसोलेशन प्रक्रिया अपनाएँ।" },
    { "heading": "सूचना", "detail": "घटना समन्वयक को सूचित करें।", "action": "आवश्यकता पर प्रशिक्षित आपातकालीन कर्मियों को बुलाएँ।" }
  ],
  "executionPlan": ["लोगों को सुरक्षित क्षेत्र में ले जाएँ।", "साइट प्रक्रिया का पालन करें।", "आवश्यकता पर योग्य आपातकालीन सेवाओं से संपर्क करें।"]
}
```

**Kannada (`kn-IN`)**

```json
{
  "languageCode": "kn-IN",
  "title": "ಬಾಯ್ಲರ್ ಘಟಕ 3ರಲ್ಲಿ ಉಗಿ ಸೋರಿಕೆ",
  "overview": "ಕಾರ್ಮಿಕರ ಸಮೀಪದ ಪೈಪ್‌ನಿಂದ ಉಗಿ ಸೋರಿಕೆಯಾಗುತ್ತಿದೆ. ಎಲ್ಲರನ್ನೂ ಸುರಕ್ಷಿತ ಅಂತರಕ್ಕೆ ಕರೆದೊಯ್ದು, ಅನುಮೋದಿತ ಸ್ಥಳೀಯ ಪ್ರತಿಕ್ರಿಯಾ ಯೋಜನೆಯನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿ.",
  "priorityLevel": "CRITICAL",
  "cards": [
    { "heading": "ತಕ್ಷಣದ ಕ್ರಮ", "detail": "ಕಾರ್ಮಿಕರನ್ನು ಸೋರಿಕೆಯಿಂದ ದೂರದ ಸುರಕ್ಷಿತ ಸ್ಥಳಕ್ಕೆ ಕರೆದೊಯ್ಯಿರಿ.", "action": "ಸ್ಥಳದ ಪ್ರತಿಕ್ರಿಯಾ ಯೋಜನೆಯನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿ." },
    { "heading": "PPE ಮತ್ತು ಶಕ್ತಿ ನಿಯಂತ್ರಣ", "detail": "ಅಗತ್ಯ PPE ಧರಿಸಿ; LOTO ಅಥವಾ ಇಂಟರ್‌ಲಾಕ್ ಅನ್ನು ಬೈಪಾಸ್ ಮಾಡಬೇಡಿ.", "action": "ಅನುಮೋದಿತ ಐಸೋಲೇಷನ್ ಕ್ರಮಗಳನ್ನು ಅನುಸರಿಸಿ." },
    { "heading": "ಮಾಹಿತಿ ಮತ್ತು ನೆರವು", "detail": "ಘಟನೆ ಸಂಯೋಜಕರಿಗೆ ತಿಳಿಸಿ.", "action": "ಅಗತ್ಯವಿದ್ದರೆ ತರಬೇತಿ ಪಡೆದ ಪ್ರತಿಕ್ರಿಯಾಕಾರರನ್ನು ಕರೆಸಿ." }
  ],
  "executionPlan": ["ಎಲ್ಲರನ್ನೂ ಸುರಕ್ಷಿತ ಪ್ರದೇಶಕ್ಕೆ ಕರೆದೊಯ್ಯಿರಿ.", "ಸ್ಥಳದ ಅನುಮೋದಿತ ಕ್ರಮಗಳನ್ನು ಅನುಸರಿಸಿ.", "ಅಗತ್ಯವಿದ್ದರೆ ಅರ್ಹ ತುರ್ತು ಸೇವೆಗಳನ್ನು ಸಂಪರ್ಕಿಸಿ."]
}
```

## Verification & Security Evidence

- `npm test` runs Node's built-in coverage-enabled test runner, excludes `__tests__/**` from coverage, and measures `src/` files directly. The latest run passed all 158 tests and measured 99.19% lines, 91.85% branches, and 98.70% functions; gates are 90%, 75%, and 90%, respectively. It includes a JSDOM axe-core scan and a full-page language/submission smoke test. The axe scan reports zero violations; JSDOM does not implement canvas, so its color-contrast evaluation can be incomplete and should also be checked in a browser. The measured per-file report is:

  | Source file | Lines | Branches | Functions |
  | --- | ---: | ---: | ---: |
  | `app/api/generate/route.ts` | 98.17% | 85.71% | 92.86% |
  | `app/page.tsx` | 100.00% | 87.80% | 100.00% |
  | `components/IncidentInputPanel.tsx` | 100.00% | 88.89% | 100.00% |
  | `components/IncidentResultPanel.tsx` | 100.00% | 100.00% | 100.00% |
  | `hooks/useSpeechRecognition.ts` | 100.00% | 100.00% | 100.00% |
  | `hooks/useSpeechSynthesis.ts` | 100.00% | 100.00% | 100.00% |
  | `lib/analysis-source.ts` | 100.00% | 100.00% | 100.00% |
  | `lib/fallback-analysis.ts` | 100.00% | 100.00% | 100.00% |
  | `lib/image-validation.ts` | 92.21% | 84.62% | 100.00% |
  | `lib/incident-schema.ts` | 100.00% | 95.92% | 100.00% |
  | `lib/language-resolver.ts` | 100.00% | 100.00% | 100.00% |
  | `lib/rate-limit.ts` | 96.98% | 88.46% | 100.00% |
  | `lib/safety-filter.ts` | 100.00% | 90.16% | 100.00% |
  | `lib/ui-copy.ts` | 100.00% | 100.00% | 100.00% |
  | `proxy.ts` | 100.00% | 100.00% | 100.00% |
  | `utils/imageCompression.ts` | 95.96% | 93.33% | 91.67% |
  | `utils/incidentReport.ts` | 100.00% | 100.00% | 100.00% |

  The lowest per-file branch coverage is in `lib/image-validation.ts` (84.62%); `app/page.tsx` reaches 87.80% branches. Tests also cover schema validation, four-language responses, model/timeouts, image forwarding/signatures and removal, local and Upstash rate limiting, origin enforcement, static/API proxy matching, image-compression browser API fallbacks, UI copy/report exports, component interactions, speech-hook failure/lifecycle cases, and unsafe PPE/LOTO/interlock/confined-space output.
- Production CSP uses a per-request nonce, `frame-ancestors 'none'`, and no `'unsafe-inline'` in `script-src`; proxy headers also set COOP/CORP, HSTS, and content/referrer protections. Unsafe incoming prompts receive additional mandatory-control instructions, and generated output is checked before it is returned. Both checks are heuristic defense in depth around the primary system instruction and deterministic safe fallback, not guarantees; qualified human review remains required.
- Accessibility source audit: foreground/background token pairs were checked against WCAG 2.1 relative-luminance contrast. The lowest normal-text pair is white on the cyan-700 action-button hover state at 5.28:1 (the default cyan-800 state is 7.25:1); slate-400 on slate-950 placeholder text is 7.68:1. Status colors and translucent alert panels also exceed 4.5:1. Disabled controls are exempt from the WCAG text-contrast requirement. Global keyboard focus uses a 2px cyan outline with a 3px offset; the photo-upload label adds a 2px cyan focus-within ring and 2px offset, the document uses a dark native-control color scheme, and visible actions use at least 44px touch targets. Component tests assert the upload focus ring and touch-target markup; the axe/JSDOM result is documented above, noting that JSDOM cannot fully evaluate rendered color contrast.
- Live accessibility smoke check after deployment of commit `06c6174`: on [rerro-ai.vercel.app](https://rerro-ai.vercel.app), verified a single `<main>` landmark, Marathi/English selection toggles, visible keyboard focus on language controls, textarea, and the Attach Photo label (including its computed focus-within ring), and the dark color scheme. The root has no inline style attribute, and the browser console reported no errors, including no CSP style violation. This focused production smoke check is not a complete WCAG certification.
- The source footprint is `< 0.42 MiB (~0.41 MiB)`, excluding ignored dependencies and build output, below the 10 MB submission limit.
- A warmed local language-switch render measured ~248 ms; this is not a cold-load or production benchmark. Dynamic nonce CSP requires on-demand rendering; Gemini model IDs are listed as stable in Google's model documentation, and calls use low thinking with the bounded timeout budget.
- CI audits dependencies and runs lint, type-check, tests, and a production build on pushes and pull requests to `main`.

## Live Application Link

https://rerro-ai.vercel.app

## Assumptions & Limitations

- RERRO is a hackathon prototype, not a certified safety system or dispatch service. Operators must verify AI guidance and follow approved procedures.
- Without Upstash configuration, the bounded in-memory rate limiter is best-effort per-serverless-instance edge protection, not a durable or global quota. Configure both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to share an atomic sliding window across instances; a Redis error or 2-second request timeout logs a structured warning and falls back to the in-memory limiter, while partial credentials return `503`. The limiter is designed for Vercel deployment, where `x-real-ip` and `x-forwarded-for` are platform-managed.
- Live analysis requires the Gemini API key and network access. Browser speech features vary by browser, language, and permissions.
- Submitted images are sent to the configured AI provider; only submit images you are authorized to share.
- The app uses dynamic rendering for nonce-based CSP and is not statically generated or served from default CDN page caching.
