# BriefReady 2.0

BriefReady 2.0 is an AI-powered project requirement analysis and planning platform designed to convert vague client project requests into structured, actionable project briefs.

**Target users:** freelance developers, freelance designers, small development teams, small digital agencies, and independent consultants.

> **Status:** Phase 2B complete (homepage, reusable UI components, project input workspace with local PDF validation, About page, and client-side Mermaid.js Architecture Workspace). AI analysis endpoints (Gemini), PDF text extraction, and orchestration are scheduled for Phase 3+.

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
| Diagrams (Phase 2) | Mermaid.js 13 (lazy-loaded, client-side, strict sanitization) |
| Local Tooling | Wrangler 4, ESLint 9 (flat config), Prettier 3, Node test runner |
| Future AI (Phase 3+) | Google Gemini API (model configurable via `GEMINI_MODEL`) |
| Future Validation (Phase 3+) | JSON Schema + Ajv (standalone pre-compiled validators for Workers) |
| Future PDF Input (Phase 11) | PDF.js or compatible JS extractor |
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
| `GEMINI_API_KEY` | Secret | Google Gemini API key (unused in Phase 1; set via `wrangler secret put` in production) |
| `GEMINI_MODEL` | Config | Gemini model identifier (never hardcoded in source) |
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
| `/workspace` | Lazy | Project input panel (metadata, description validation, local PDF picker/dropzone) and gated Phase 3+ analysis action |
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
