# BriefReady 2.0 live  demo  link :- https://briefready-8oc.pages.dev/

BriefReady 2.0 is an AI-powered project requirement analysis and planning platform designed to convert vague client project requests into structured, actionable project briefs.

**Target users:** freelance developers, freelance designers, small development teams, small digital agencies, and independent consultants.

> **Status:** Phase 13 complete (Gemini classification, requirements, ambiguity & traceability, scope & deliverables, technology recommendations, PERT timeline & effort estimation, canonical roadmap, complexity & feasibility, PDF upload/extraction, and editable consolidated Project Report with project-specific Mermaid architecture, PDF export, and WhatsApp sharing). Phase 12 (one-click orchestration) was intentionally skipped.

## Planned Capabilities

When complete, BriefReady 2.0 will analyse a project description or PDF document and generate:

1. Project classification
2. Confirmed, unclear, and missing requirements
3. Ambiguity detection and requirement traceability
4. Project scope and deliverables checklist
5. Client clarification questions
6. Technology stack recommendations with standard and advanced comparisons
7. Complexity and feasibility scores
8. Realistic timeline and effort estimation
9. System architecture diagrams (Mermaid.js)
10. Development roadmap, risk register, and budget estimation
11. Editable project report with export and sharing

## Technology Stack (Phase 1)

| Layer | Technology |
| --- | --- |
| Frontend | React 19, JavaScript, Vite 6, Tailwind CSS 4, React Router 7 |
| Backend | Cloudflare Workers, JavaScript (zero runtime dependencies) |
| AI (Phase 3) | Google Gemini Interactions API (configurable via `GEMINI_MODEL`, default `gemini-3.5-flash-lite`) |
| Diagrams (Phase 2) | Mermaid.js 13 (lazy-loaded, client-side, strict sanitization) |
| Local Tooling | Wrangler 4, ESLint 9 (flat config), Prettier 3, Node test runner |
| PDF Extraction (Phase 11) | `unpdf` (serverless `pdf.js` build compatible with Cloudflare Workers; text-based PDFs, OCR not yet supported) |
| Deployment | Cloudflare Pages (frontend) + Cloudflare Workers (backend) |

No database is introduced in Phase 1; persistent storage will only be added when a defined feature requires it.

## Prerequisites

- **Node.js:** `>= 20.19.0` (verified on `v26.15.1`)
- **npm:** `>= 10` (verified on `11.21.3`)
- **Git:** installed and available in `PATH`

## Installation

Install root tooling, frontend dependencies, and backend dependencies separately:

```bash
npm install
npm --prefix frontend install
npm --prefix backend install
```

## Environment Configuration

### Backend (`backend/.dev.vars`)

Copy the example file for local development:

```bash
cp backend/.dev.vars.example backend/.dev.vars
```

Variables:

| Name | Type | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Secret | Google Gemini API key (required for `POST /api/classify`; set via `backend/.dev.vars` locally and `npx wrangler secret put GEMINI_API_KEY` in production) |
| `GEMINI_MODEL` | Config | Gemini model identifier (never hardcoded in logic; default in `wrangler.jsonc`: `gemini-3.5-flash-lite`) |
| `GEMINI_API_BASE_URL` | Config | Optional REST endpoint override (defaults to `https://generativelanguage.googleapis.com/v1beta/interactions`) |
| `GEMINI_TIMEOUT_MS` | Config | Per-attempt request timeout in ms (default `20000`) |
| `GEMINI_MAX_RETRIES` | Config | Max retries for transient statuses `429/500/502/503/504` (default `2`) |
| `APP_ENV` | Config | `development`, `staging`, `production`, or `test` |
| `ALLOWED_ORIGINS` | Config | Comma-separated CORS origin allowlist |
| `MAX_REQUEST_BODY_BYTES` | Config | Maximum JSON request body size in bytes (default `1048576`) |

Never commit `.dev.vars`, `.env`, or real API keys.

### Frontend (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env` only if you need to override `VITE_API_BASE_URL`. During local development, leave it empty so Vite proxies `/api` requests to `http://127.0.0.1:8787`.

Never store secrets in `VITE_*` variables because Vite embeds them in client bundles.

## Frontend Routes

| Route | Loaded | Purpose |
| --- | --- | --- |
| `/` | Eager | Professional SaaS homepage, workflow overview, feature status, and live `/api/health` check |
| `/workspace` | Lazy | Project input panel (metadata, description validation, local PDF picker/dropzone) |
| `/workspace/classification` | Lazy | Project classification report with **Analyse Project Requirements** trigger |
| `/workspace/requirements` | Lazy | Structured requirement analysis report across 7 expandable categories |
| `/workspace/ambiguities` | Lazy | Ambiguities, missing decisions, incomplete requirements, and deterministic traceability matrix |
| `/workspace/scope` | Lazy | Objectives, in/out-of-scope, boundaries, deliverables checklist, acceptance criteria, clarification questions, and dependencies |
| `/workspace/technology` | Lazy | Recommended stack, alternatives, standard & advanced comparisons, complexity/feasibility/suitability scores, and optional technologies |
| `/workspace/timeline` | Lazy | Best-case/expected/conservative durations, PERT effort breakdown, stage estimates, schedule dependencies, team scenarios, assumptions & confidence |
| `/workspace/roadmap` | Lazy | Relative Gantt-style timeline, milestones, sequenced tasks, deliverable mapping, parallel work groups, unresolved decisions & cycle validation |
| `/workspace/project-analysis` | Lazy | Weighted 10-factor complexity, 4-dimension feasibility (plus economic feasibility status), and key feasibility considerations |
| `/workspace/report` | Lazy | Consolidated 14-section editable Project Report with project-specific architecture diagram, PDF print export, and WhatsApp sharing |
| `/architecture` | Lazy | Client-side Mermaid.js Architecture Diagram Workspace (render, edit, validate, sanitize, zoom/pan, SVG/PNG export) |
| `/about` | Lazy | Product overview, engineering principles, and delivery phase status |

## Development Commands

Run from the repository root:

```bash
# Start backend Worker locally on http://127.0.0.1:8787
npm run dev:backend

# Start frontend dev server on http://localhost:5173
npm run dev:frontend

# Verify backend Worker bundle (dry run)
npm run check:backend

# Build frontend for production (outputs frontend/dist)
npm run build:frontend

# Preview built frontend
npm run preview:frontend

# Unit tests (Node built-in test runner)
npm run test:unit

# Lint and format checks
npm run lint
npm run format:check
```

## Project Structure

```text
briefready2.0/
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/               # Reusable Button, Badge, Card, Input, Textarea, Modal, Tooltip, FileUpload, states
│   │   │   └── StatusBadge.jsx
│   │   ├── features/
│   │   │   ├── architecture/     # Phase 2A Mermaid.js workspace (lazy-loaded)
│   │   │   └── workspace/        # Phase 2B project input panel & validation (lazy-loaded)
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/                # HomePage, WorkspacePage, ArchitecturePage, AboutPage, NotFoundPage
│   │   ├── services/             # apiClient.js (with X-Request-Id), analysisApiBoundary.js
│   │   ├── styles/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   └── validators/
│   ├── .dev.vars.example
│   ├── package.json
│   └── wrangler.jsonc
├── docs/
│   ├── api-contracts.md
│   ├── architecture.md
│   └── development-roadmap.md
├── .editorconfig
├── .gitignore
├── .prettierignore
├── .prettierrc.json
├── eslint.config.js
├── package.json
└── README.md
```

## Documentation

- [Architecture](docs/architecture.md)
- [Architecture Diagrams](docs/architecture-diagrams.md)
- [API Contracts](docs/api-contracts.md)
- [Development Roadmap](docs/development-roadmap.md)
