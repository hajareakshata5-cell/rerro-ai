# RERRO — Resilient Emergency Response & Resource Orchestrator

## Chosen Vertical (Industries)

**Industries — Industrial Safety & Emergency Response Automation.** RERRO is designed only for industrial sites such as factories, warehouses, and plants.

## Problem Identified

Industrial incidents need fast, structured communication, but incident details may arrive as unstructured text, voice transcripts, or photos. Delays and inconsistent reporting can make it harder for site teams to coordinate an initial response.

## Target Audience

Industrial safety officers, site incident commanders, control-room operators, and emergency response coordinators.

## Proposed Solution

RERRO accepts an incident description and an optional image, then requests a structured triage summary and response checklist. Operators can use supported regional languages for input and spoken output.

RERRO is a decision-support prototype; it does not dispatch responders, contact emergency services, or replace a site's approved emergency procedures.

## Approach & Logic

The browser sends the incident text and optional compressed image to a server-side Next.js route. The route validates the request, calls the Gemini API using a server-only key, and returns a response matching a defined incident schema. If the AI service is unavailable or returns invalid data, the route returns a deterministic safety-oriented fallback.

The interface also supports image upload/paste, optional browser speech recognition, and speech synthesis. These browser capabilities depend on browser support and user permissions.

## Technology Stack

- Next.js App Router and React
- TypeScript
- Tailwind CSS
- Google Gemini API via `@google/genai`
- Browser Web Speech APIs
- Vercel (live deployment)

## Local Deployment Instructions

Requirements: Node.js 20.9 or later and npm.

1. Clone the repository and enter its directory:

   ```bash
   git clone https://github.com/hajareakshata5-cell/rerro-ai.git
   cd rerro-ai
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create `.env.local` in the project root and add a Gemini API key:

   ```text
   GEMINI_API_KEY=your_gemini_api_key
   ```

   Keep this file private; it is excluded by `.gitignore`.

4. Start the development server and open `http://localhost:3000`:

   ```bash
   npm run dev
   ```

5. Run checks:

   ```bash
   npm test
   npm run build
   ```

The automated tests use deterministic fixtures and do not require a live API key. Live incident analysis does require a valid Gemini API key.

## How It Works

1. An operator describes an industrial safety incident and may attach a photo.
2. RERRO validates and sends the input to the server-side analysis route.
3. The route returns a typed triage response or a deterministic fallback.
4. The operator reviews the information and follows established site procedures; the UI can read the response aloud.

## Sample Inputs & Expected Outputs

**Input:** Marathi description: “बॉयलर युनिट ३ मधील स्टीम पाईपमधून गळती होत आहे आणि जवळ कर्मचारी आहेत.” Attach an authorized boiler-area photo if available.

**Expected structured output (illustrative):**

```json
{
  "languageCode": "mr-IN",
  "title": "बॉयलर युनिट ३ मधील स्टीम गळती",
  "overview": "स्टीम गळती आणि जवळ कर्मचारी असल्याचे नोंदवले आहे. सुरक्षित अंतरावर जा आणि मंजूर साइट प्रतिसाद योजना सक्रिय करा.",
  "priorityLevel": "CRITICAL",
  "cards": [
    {
      "heading": "तत्काळ कृती",
      "detail": "कर्मचाऱ्यांना सुरक्षित ठिकाणी हलवा आणि साइटच्या आपत्कालीन प्रतिसाद प्रक्रियेचे पालन करा.",
      "action": "साइट प्रतिसाद योजना सक्रिय करा"
    },
    {
      "heading": "PPE आणि ऊर्जा नियंत्रण",
      "detail": "साइट-निर्धारित PPE वापरा. LOTO किंवा सुरक्षा इंटरलॉक बायपास करू नका; नियंत्रण फक्त अधिकृत पात्र कर्मचाऱ्यांनी मंजूर प्रक्रियेनुसार करावे.",
      "action": "अधिकृत सुरक्षा प्रक्रियेचे पालन करा"
    },
    {
      "heading": "वाढीव प्रतिसाद",
      "detail": "साइट घटना समन्वयकाला कळवा आणि आवश्यक असल्यास पात्र आपत्कालीन मदत मागवा.",
      "action": "समन्वयकाला कळवा"
    }
  ],
  "executionPlan": [
    "पायरी १: कर्मचाऱ्यांना धोक्याच्या क्षेत्रापासून सुरक्षित अंतरावर हलवा.",
    "पायरी २: साइटची मंजूर आपत्कालीन प्रतिसाद योजना पाळा आणि अधिकृत समन्वयकाला कळवा.",
    "पायरी ३: आवश्यक असल्यास पात्र आपत्कालीन सेवांशी संपर्क साधा."
  ]
}
```

This example demonstrates the response shape and severity rubric; actual analysis depends on the submitted incident details and image.

## Verification & Security Evidence

- `npm test` exercises schema validation, mocked successful responses in Marathi, Hindi, Kannada, and English, localized fallbacks, timeout/model fallback, invalid inputs, image forwarding, and unsafe PPE/LOTO output rejection.
- Production Content Security Policy uses a fresh per-request nonce and does not allow `'unsafe-inline'` in `script-src`.
- Unsafe generated PPE/LOTO guidance is rejected and replaced with the deterministic fallback in the requested language.
- The source footprint is < 0.40 MiB (~0.37 MiB), excluding ignored `node_modules` and `.next` build output; it is below the 10 MB submission limit.
- A warmed local language-switch render measured ~248 ms (<1 second); a local development page reload took ~3.7 seconds, so the interaction measurement is not a cold-load or production benchmark. The page uses dynamic server rendering for per-request nonce CSP rather than static CDN page caching; Gemini calls use an 8-second per-model and 15-second total budget with Flash-Lite and low thinking.
- Run `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`, and `git diff --check` to verify the current checkout.

## Live Application Link

https://rerro-ai.vercel.app

## Assumptions & Limitations

- This is a hackathon decision-support prototype, not a certified safety system or an emergency dispatch service.
- AI output can be inaccurate or incomplete. Operators must verify it and follow approved site procedures and local emergency guidance.
- Live AI analysis requires a configured Gemini API key and network access. The fallback is available when analysis is unavailable.
- Browser speech recognition and synthesis vary by browser, language, and permission settings.
- Uploaded images are sent to the configured AI provider for analysis; do not submit sensitive images unless authorized.
- The main app page uses dynamic rendering for per-request nonce-based CSP, so it is not statically generated or served from default CDN page caching.
