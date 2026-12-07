<div align="center">

# Rest CV

### Local-First, Open-Source CV Tailoring Studio

**Maintain multiple career profiles once, paste any Job Description, and automatically tailor experience, skills, highlighted projects, ATS scores, and cover letters across 22+ templates—100% offline or with your own self-hosted AI model.**

[![License: MIT](https://img.shields.io/badge/License-MIT-1F513F?style=for-the-badge)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5+-262420?style=for-the-badge&logo=typescript&logoColor=white)](#tech-stack)
[![React 19](https://img.shields.io/badge/React-19-262420?style=for-the-badge&logo=react&logoColor=61DAFB)](#tech-stack)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-262420?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)](#tech-stack)
[![PRs Welcome](https://img.shields.io/badge/PRs-Welcome-1F513F?style=for-the-badge)](./CONTRIBUTING.md)

[![Templates](https://img.shields.io/badge/CV_Templates-22_Built--In-2D7359?style=flat-square)](#22-built-in-cv-templates)
[![Offline Engine](https://img.shields.io/badge/Tailoring-100%25_Offline_Capable-2D7359?style=flat-square)](#zero-api-offline-engine--bring-your-own-ai)
[![Import](https://img.shields.io/badge/Import-PDF_%7C_DOCX_%7C_JSON_%7C_TXT-3A3731?style=flat-square)](#key-features)
[![Export](https://img.shields.io/badge/Export-Vector_PDF_%7C_DOCX_%7C_HTML_%7C_MD_%7C_TXT_%7C_JSON-3A3731?style=flat-square)](#key-features)
[![Self-Host](https://img.shields.io/badge/Self--Host-Netlify_%7C_Local_%7C_Node-1F513F?style=flat-square)](#self-host-your-own-private-instance)

> **Privacy-First Open Source:** Don't trust third-party SaaS clouds with your career history. Fork or clone **Rest CV**, run it locally in 30 seconds, or deploy your own private static instance on Netlify for free.

</div>

---

## Why Rest CV?

Most resume tools gate basic exports behind subscriptions, break ATS parsers with rasterized PDF screenshots, or force you to pay for an AI wrapper just to reorder bullets.

**Rest CV** is engineered from the ground up as a fast, privacy-first career workbench:

- **Zero-API Deterministic Tailoring (Default)**: Works completely offline with no API key required. Extracts multi-word domain phrases and hard skills from any Job Description, re-ranks your highest-impact experience bullets and projects, prioritizes matching skills, scores ATS section impact, highlights missing keyword gaps, and synthesizes a matching cover letter.
- **Smart Single-Page & Multi-Page Pagination Engine**: Switch between **1-Page Auto-Fit** (proportional typography & spacing fit) and **Smart Anti-Cut Multi-Page** (DOM-measured A4/Letter pagination that keeps sections and roles intact instead of slicing headings or bullets across page breaks).
- **Multi-Profile Career Management & Application History**: Maintain separate master profiles (e.g., *Full-Stack Engineer*, *Applied ML Researcher*, *Product Manager*), track exact tailored CV counts per profile, and manage every application across `Draft`, `Applied`, `Interview`, `Offer`, and `Archived`.
- **Client-Side PDF, DOCX & JSON Importer**: Drop an existing `.pdf`, `.docx`, `.json` (Rest CV or JSON Resume), or paste raw text to bootstrap your master profile entirely inside the browser.
- **Local-First Browser + Direct PC Disk Sync**: Auto-saves to `IndexedDB` + `localStorage` and links directly to a portable `.restcv.json` workspace file on your PC via the File System Access API (with universal download/upload fallback).
- **22+ Open-Source Templates & Calm Light/Dark Mode**: Switch seamlessly across global CV standards—including **Europass**, **Academic CV**, **Harvard**, **LaTeX (Jake's Style)**, **Swiss Minimal**, **Executive**, **Medical**, **Legal**, and **Federal**—in a distraction-free light or dark editorial studio.

---

## Key Features

| Capability | Details |
| :--- | :--- |
| **Smart Pagination** | Choose **1 Page (Auto-Fit)** or **Multi-Page (Smart Anti-Cut)** with discrete A4 / US Letter sheets and exact print pagination. |
| **Drag-and-Drop Builder** | Reorder entire CV sections and items inside sections with drag handles or accessible keyboard arrows while watching the live preview update. |
| **ATS Gap & Impact Analyzer** | Real-time overall score, keyword coverage %, quantified bullet %, action verb strength, section impact bars, and one-click missing keyword insertion. |
| **Version History & Diffing** | Automatic initial snapshots + unlimited named manual checkpoints with ATS score deltas, section-change diffs, and safe rollback. |
| **Tailored Cover Letters** | Offline + optional AI cover letter generator synchronized to the same JD (`Concise`, `Narrative`, `Formal`), exportable to PDF, `.docx`, and `.txt`. |
| **Multi-Format Export** | Selectable-text **Vector PDF**, native **Microsoft Word (`.docx`)**, standalone **`.html`**, **Markdown (`.md`)**, **ATS-safe `.txt`**, and **`.json`**. |
| **Universal Resume Import** | Client-side parsing of **PDF (`.pdf`)** via `pdfjs-dist`, **Word (`.docx`)** via `mammoth`, **JSON Resume / Rest CV JSON**, and plain text. |
| **Light & Dark Workspace** | Zero-flash Tailwind v4 dark/light theme toggle preserving print-true white A4/Letter sheets on a calm desk canvas. |

---

## 22 Built-In CV Templates

Rest CV uses a declarative plugin registry (`src/templates/registry.ts`) so community contributors can ship new regional or industry formats with minimal boilerplate.

| Category | Templates |
| :--- | :--- |
| **International** | Europass Standard (CEFR language table + nationality), Legal Brief, Federal & Public Sector |
| **Academic** | Academic Curriculum Vitae, Harvard Classic, Medical & Clinical, Graduate & Entry |
| **Minimal** | Swiss Minimal, Modern Editorial, Nordic Calm, ATS Plain Precision, Compact One-Pager |
| **Executive** | Executive Boardroom, Clean Two-Column, Right Rail Studio, Slate Masthead Split, Consulting Case (MBB) |
| **Technical** | LaTeX Clean (Jake's Style), Technical Systems, Startup Operator |
| **Creative** | Timeline Chronicle, Creative Portfolio |

---

## Self-Host Your Own Private Instance

Rest CV is designed for **you to run yourself**—locally on your machine or on your own free static host—so your personal resume data never touches anyone else's server.

### Option 1: Run Locally (30 Seconds, Zero Config)

```bash
git clone https://github.com/<your-username>/rest-cv.git
cd rest-cv
npm install
npm run dev
```

Visit `http://localhost:3000`. Everything runs 100% locally in **Offline Tool Engine** mode with zero API keys or external databases.

### Option 2: Deploy Your Own Free Static Site on Netlify

This repository includes a pre-configured `netlify.toml` for zero-config static deployment (100% offline/client-side mode—no backend required):

1. **Fork** this repository to your own GitHub account.
2. Log into [Netlify](https://app.netlify.com/) → **Add new site** → **Import an existing project** → **GitHub**.
3. Select your forked `rest-cv` repository.
4. Netlify automatically detects `netlify.toml`:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
5. Click **Deploy site** — your private Rest CV instance is live in ~30 seconds!

### Option 3: Self-Host Full-Stack (With Optional Custom AI Models)

Run the built-in Express server (`server.ts`) if you want optional server-side AI phrasing polish using your own local or hosted LLM:

```bash
cp .env.example .env
# Edit .env with your preferred provider below
npm run build
npm start
```

---

## Zero-API Offline Engine + Bring Your Own AI

Rest CV works completely without AI out of the box. When self-hosting the Express backend, you can optionally connect **any OpenAI-compatible model** (local or cloud) or **Gemini** strictly via server-side `.env` variables—keeping API keys completely out of browser bundles:

```env
# Example A: 100% Private Local LLM via Ollama (No API Key Required)
CUSTOM_AI_BASE_URL="http://localhost:11434/v1"
CUSTOM_AI_MODEL="llama3.1"
CUSTOM_AI_API_KEY=""

# Example B: OpenRouter / OpenAI / Groq / vLLM / LM Studio
# CUSTOM_AI_BASE_URL="https://openrouter.ai/api/v1"
# CUSTOM_AI_MODEL="anthropic/claude-3.5-sonnet"
# CUSTOM_AI_API_KEY="your-server-key"

# Example C: Built-in Gemini Server Proxy
# GEMINI_API_KEY="your-server-gemini-key"
```

When multiple providers are configured in `.env`, Rest CV automatically discovers them via `/api/ai/status` and lets you pick your active model right inside Tailor Studio.

---

## Engineering & Architecture Highlights

```text
┌──────────────────────────────────────────────────────────────────────┐
│  Rest CV Client (React 19 + TypeScript + Tailwind CSS v4)            │
│  ├── Local-First Store: IndexedDB + localStorage + PC .restcv.json   │
│  ├── Deterministic NLP Engine: Multi-word phrase & skill extraction, │
│  │   bullet relevance scoring, quantification checks, cover letters  │
│  ├── Smart DOM Pagination Engine: Single-page Auto-Fit & Multi-page  │
│  │   anti-cut section layout with discrete A4 / US Letter sheets     │
│  ├── Client-Side Importers: PDF (pdfjs-dist) · DOCX (mammoth) · JSON │
│  └── Native Exporters: Vector PDF Print · DOCX (docx) · HTML/MD/TXT  │
└─────────────────────────────────┬────────────────────────────────────┘
                                  │ Optional AI Refinement Only
┌─────────────────────────────────▼────────────────────────────────────┐
│  Express Server Proxy (server.ts — Optional for Self-Hosters)        │
│  ├── GET  /api/ai/status       (Discovers configured .env providers) │
│  ├── POST /api/ai/tailor       (Structured JSON CV refinement)       │
│  └── POST /api/ai/cover-letter (Tone-matched cover letter polish)    │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Roadmap & Community Contributions

Love the project? **Star the repo** so more job seekers and open-source builders discover it, and feel free to open an issue or pull request!

- [x] 22 built-in CV templates (Europass, Academic, Harvard, LaTeX, Swiss, Executive, Technical, Medical, Legal, Federal)
- [x] Deterministic offline ATS & JD tailoring engine + Cover Letter synthesizer
- [x] Smart 1-Page Auto-Fit & Anti-Cut Multi-Page pagination engine
- [x] Client-side PDF, DOCX, JSON, and plain-text resume importer
- [x] Vector PDF, native `.docx`, HTML, Markdown, TXT, and JSON export
- [x] Local-first IndexedDB + direct PC `.restcv.json` disk sync + Light/Dark mode
- [ ] Additional regional templates (Japanese Rirekisho, German Lebenslauf, French CV)
- [ ] Direct LaTeX (`.tex`) source export
- [ ] Optional browser-local WebGPU LLM adapter

Check out **[CONTRIBUTING.md](./CONTRIBUTING.md)** to add a new CV template in 3 simple steps.

---

## Tech Stack

- **Core**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Client Document Pipelines**: `pdfjs-dist` (PDF parsing), `mammoth` (DOCX parsing), `docx` (native Word generation), calibrated CSS `@page` vector print sheets
- **Persistence**: `IndexedDB`, `localStorage`, File System Access API
- **Optional Backend**: Express, `@google/genai`, OpenAI-compatible HTTP proxy

---

## License

Released under the **[MIT License](./LICENSE)** — free to use, fork, self-host, and contribute to.

<div align="center">
  <sub>Built with care for open-source career tooling. If Rest CV helped you land an interview, consider dropping a ⭐ on GitHub!</sub>
</div>
