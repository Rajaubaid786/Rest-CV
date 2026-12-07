<div align="center">

# Rest CV

**Local-first, open-source CV tailoring studio with 22+ templates, deterministic offline ATS optimization, drag-and-drop editing, version history, and PDF/Word export.**

[![License: MIT](https://img.shields.io/badge/License-MIT-1F513F.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5%2B-262420.svg)](#tech-stack)
[![React](https://img.shields.io/badge/React-19-262420.svg)](#tech-stack)
[![Offline First](https://img.shields.io/badge/Mode-100%25%20Offline%20Capable-1F513F.svg)](#zero-api-offline-engine--optional-custom-ai)
[![Templates](https://img.shields.io/badge/Templates-22%20Built--In-1F513F.svg)](#22-built-in-cv-templates)

</div>

---

## Why Rest CV?

Most resume builders lock your career history behind paywalls, require cloud accounts, or depend on paid AI subscriptions just to tailor a CV for a job description.

**Rest CV** flips the model:

- **Save once, tailor everywhere** — Maintain multiple master career profiles (e.g., *Full-Stack Engineer*, *Applied ML Researcher*, *Product Manager*) and track exactly how many tailored CVs have been generated per profile.
- **Works 100% without any AI API** — Built-in deterministic NLP engine extracts job description keywords, re-ranks relevant experience bullets and projects, prioritizes matching skills, calculates ATS section impact scores, surfaces keyword gaps, and drafts a tailored cover letter completely offline.
- **Bring your own AI model (optional, self-hosted)** — Connect **Ollama**, **LM Studio**, **OpenRouter**, **vLLM**, **OpenAI**, or **Gemini** via server-side `.env` variables whenever you want deeper phrasing polish—without exposing API keys in the browser.
- **Local-first & PC file storage** — Everything auto-saves in your browser (`IndexedDB` + `localStorage`) and syncs directly to a portable `.restcv.json` workspace file on your PC via the File System Access API (with universal download/upload fallback).
- **Real vector PDF & native Word (`.docx`) export** — Export selectable-text vector PDFs (A4 & US Letter) that pass real ATS parsers, native `.docx` files, standalone `.html`, Markdown (`.md`), ATS-safe plain text (`.txt`), and JSON.

---

## Key Features

- **Multi-Profile Master Manager**: Store separate profiles for different career tracks with live tailored-CV counts per profile.
- **Quick Resume Importer**: Import existing resumes directly in your browser from **Word (`.docx`)**, **JSON Resume / Rest CV (`.json`)**, or pasted plain text.
- **JD Tailoring & ATS Diagnostics**:
  - Automatic relevance re-ranking of experience bullets, skills, and highlighted projects.
  - Overall ATS score, keyword coverage %, quantified-bullet ratio, and action-verb strength.
  - Per-section impact breakdown and one-click insertion of missing JD keywords.
- **Drag-and-Drop Builder & Live Preview**: Reorder entire CV sections or entries inside sections with drag handles (or accessible keyboard/arrow controls) while watching an exact A4/Letter preview update in real time.
- **Version History & Diffing**: Automatic initial tailoring snapshots plus unlimited named manual checkpoints with ATS score deltas, quick comparisons, and safe one-click restore.
- **Tailored Cover Letter Studio**: Generates a JD-aligned cover letter pulling your highest-scoring achievements and projects in `Concise`, `Narrative`, or `Formal` tone, exportable to PDF, `.docx`, and `.txt`.
- **Application History & Status Tracker**: Searchable, filterable pipeline tracking every tailored CV across `Draft`, `Applied`, `Interview`, `Offer`, and `Archived`.
- **Responsive & Mobile-Friendly**: Calm minimalist interface that adapts smoothly from widescreen split-pane studio to mobile editing and previewing.

---

## 22 Built-In CV Templates

Rest CV uses a declarative plugin registry so community contributors can add regional or discipline-specific formats cleanly.

| Category | Included Templates |
| :--- | :--- |
| **International** | Europass Standard (with CEFR language table & nationality), Legal Brief, Federal & Public Sector |
| **Academic** | Academic Curriculum Vitae, Harvard Classic, Medical & Clinical, Graduate & Entry |
| **Minimal** | Swiss Minimal, Modern Editorial, Nordic Calm, ATS Plain Precision, Compact One-Pager |
| **Executive** | Executive Boardroom, Clean Two-Column, Right Rail Studio, Slate Masthead Split, Consulting Case (MBB) |
| **Technical** | LaTeX Clean (Jake's Style), Technical Systems, Startup Operator |
| **Creative** | Timeline Chronicle, Creative Portfolio |

---

## Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/<your-username>/rest-cv.git
cd rest-cv
npm install
```

### 2. Run Locally (Zero Config — 100% Offline Engine)

```bash
npm run dev
```

Open `http://localhost:3000` in your browser. No API keys or database setup required.

### 3. Production Build

```bash
npm run build
npm start
```

---

## Zero-API Offline Engine + Optional Custom AI

Rest CV defaults to its built-in **Offline Tool Engine** for instant, private, zero-cost tailoring. If you want optional AI-assisted phrasing polish for CVs and cover letters, configure your preferred provider on the server in `.env` (copy `.env.example` to `.env`):

### Option A: Local Open-Source Models via Ollama (Zero Cost, Private)

```env
CUSTOM_AI_BASE_URL="http://localhost:11434/v1"
CUSTOM_AI_MODEL="llama3.1"
CUSTOM_AI_API_KEY=""
```

### Option B: Any OpenAI-Compatible Provider (OpenRouter, Groq, LM Studio, vLLM, OpenAI)

```env
CUSTOM_AI_BASE_URL="https://openrouter.ai/api/v1"
CUSTOM_AI_MODEL="anthropic/claude-3.5-sonnet"
CUSTOM_AI_API_KEY="your-server-side-key"
```

### Option C: Built-In Gemini Integration

```env
GEMINI_API_KEY="your-server-side-gemini-key"
```

> **Security by design:** All optional AI requests are routed strictly through server-side `/api/ai/*` Express endpoints. API keys never touch client-side bundles or browser storage.

---

## Architecture Overview

```text
┌────────────────────────────────────────────────────────────────────┐
│  React 19 + Tailwind CSS Client (Local-First Workspace)            │
│  ├── IndexedDB / localStorage + PC .restcv.json File System Sync   │
│  ├── Deterministic Offline ATS, Tailoring & Cover Letter Engine    │
│  ├── Declarative 22-Template Registry + Vector Print Pipeline      │
│  ├── Drag-and-Drop Builder + Version Snapshots                     │
│  └── Client-Side Importer (.docx/.json/.txt) & Exporters (.docx)   │
└───────────────────────────────┬────────────────────────────────────┘
                                │ Optional AI Toggle Only
┌───────────────────────────────▼────────────────────────────────────┐
│  Express Server Proxy (server.ts)                                  │
│  ├── GET  /api/ai/status       (Discovers configured providers)    │
│  ├── POST /api/ai/tailor       (Gemini or Custom OpenAI endpoint)  │
│  └── POST /api/ai/cover-letter (Gemini or Custom OpenAI endpoint)  │
└────────────────────────────────────────────────────────────────────┘
```

---

## Contributing New Templates & Features

Community contributions are warmly welcomed—especially new regional CV standards (e.g., Japanese Rirekisho, German Lebenslauf, UK Academic, LATAM formats), domain keyword lexicons, and export enhancements.

Read **[CONTRIBUTING.md](./CONTRIBUTING.md)** for the 3-step template contribution guide.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Document Processing**: `docx` (native `.docx` export), `mammoth` (client-side `.docx` import), calibrated CSS `@page` vector PDF printing
- **Storage**: Browser `IndexedDB` + File System Access API (`.restcv.json` PC sync)
- **Optional Server Layer**: Express + `@google/genai` + OpenAI-compatible proxy

---

## License

Released under the [MIT License](./LICENSE). Free for personal, academic, and open-source community use.
