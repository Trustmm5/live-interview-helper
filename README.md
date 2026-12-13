# CueDesk — Bilingual Live Interview & Siri-Style Assistant

CueDesk is a bilingual (**English + Hindi / Hinglish**) live interview assistant and translucent liquid-glass corner bar built with React, TypeScript, Tailwind CSS, Express, and the Gemini API.

It transcribes interviewer speech (from your microphone or shared meeting tab), streams natural multi-paragraph spoken answers in both **English** and **Devanagari Hindi** (with formatted code blocks when needed), and includes downloadable companion packages so the floating bar can stay on your screen even after closing the website.

## Features

- **Live Interview Desk:** Listen via laptop mic or meeting tab audio, type quick prompts, switch between `Quick Cue`, `Balanced`, and `Full AI`, and keep per-session Q&A history.
- **Bilingual English & Hindi:** Supports `Auto (EN + हिन्दी)`, `English`, `हिन्दी (Hindi)`, and `Hinglish` modes with live `hi-IN` / `en-IN` speech recognition and Hindi-first answer ordering when Hindi is selected.
- **Liquid-Glass Siri Corner Bar:** Frosted translucent corner bar in crisp light mode and obsidian dark mode—draggable anywhere on screen, shrinkable to a compact orb, with `Ctrl+Shift+H` / `Cmd+Shift+H` instant hide/show and `Pop Out` Document Picture-in-Picture mode.
- **Chrome Side-Panel Extension (`.zip`):** Generated right inside **Extension & App** with your backend URL baked in—stays open alongside Google Meet or Zoom even after closing the CueDesk tab.
- **Mac & Windows Floating Siri Bar (`.zip`):** Standalone Electron overlay that hides from the Dock/Taskbar, excludes itself from screen sharing (`setContentProtection`), supports full-screen dragging, and stays alive in the Tray/Menu Bar even after closing your browser.

---

## Local Setup

### Prerequisites
- **Node.js 22+** (`.nvmrc` included; Node 22 runs `server.ts` natively without extra build steps)
- A **Gemini API Key** from [Google AI Studio](https://aistudio.google.com/)

### Run Locally

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
npm install
cp .env.example .env
```

Open `.env` and set your key:

```env
GEMINI_API_KEY="your_actual_gemini_api_key"
PORT=3000
```

Start the development server:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## Deploying from GitHub

Because CueDesk keeps your `GEMINI_API_KEY` secure on the Node.js server (`/api/*`), deploy the full-stack app to a Node host (rather than raw static HTML only):

### Option 1: Render (Free Tier via `render.yaml`)
1. Push this repository to GitHub.
2. In [Render](https://render.com/), click **New -> Blueprint** (or **New Web Service**) and connect your GitHub repository.
3. Render automatically picks up `render.yaml` (`npm install && npm run build`, `npm start`, `NODE_ENV=production`).
4. Add `GEMINI_API_KEY` in Render **Environment Variables** and deploy.

### Option 2: Docker / Google Cloud Run / Railway
A ready-to-run `Dockerfile` (Node 22 Alpine) is included:
- **Build & Run:** `docker build -t cuedesk . && docker run -p 3000:3000 -e GEMINI_API_KEY=your_key cuedesk`

### Option 3: Static Frontend on GitHub Pages + Remote Backend
`vite.config.ts` sets `base: './'` so `dist/` assets load cleanly under `https://<username>.github.io/<repo>/` without blank pages. If you publish `dist/` statically on GitHub Pages:
1. Host the Node backend (`server.ts`) on Render/Cloud Run/Railway.
2. Either set `VITE_API_URL=https://your-backend-url.com` before running `npm run build`, or connect your backend URL under the **Deploy Guide** tab in the UI.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts Express + Vite dev server on port `3000` |
| `npm run build` | Builds the production frontend into `dist/` |
| `npm start` | Runs production server (`NODE_ENV=production node server.ts`) |
| `npm run lint` | Typechecks the codebase (`tsc --noEmit`) |
| `npm test` | Runs unit tests (`tsx --test src/utils/interviewLogic.test.ts`) |

---

## License

Apache-2.0 — see [LICENSE](./LICENSE).
