# BriefReady 2.0 Architecture

This document defines the Phase 1 architectural baseline for BriefReady 2.0 and the boundaries prepared for subsequent phases.

## High-Level Topology

```mermaid
flowchart LR
  User["User Browser"] --> Pages["Cloudflare Pages\n(React + Vite SPA)"]
  Pages -->|"HTTPS JSON (/api/*)"| Worker["Cloudflare Worker\n(briefready-api)"]
  Worker -->|"Phase 3+ only"| Gemini["Google Gemini API"]
```

Frontend and backend are cleanly separated:

- **Frontend (`frontend/`):** Presentation shell, client-side routing, input collection, API client with timeout and round-trip latency measurement, and future Mermaid/PDF UI. Deployed as static assets on Cloudflare Pages.
- **Backend (`backend/`):** Stateless HTTP API running on Cloudflare Workers. Handles routing, CORS, request ID propagation, streaming payload size enforcement, environment validation, structured JSON logging, centralised error handling, and the future Gemini API boundary.

## Key Architectural Decisions

### 1. JavaScript Throughout

The entire repository uses ES modules in JavaScript. No TypeScript build step is introduced, keeping tooling minimal and readable.

### 2. `wrangler.jsonc` Over `wrangler.toml`

Cloudflare's current configuration standard recommends `wrangler.jsonc` because newer Wrangler features (including observability blocks and schema validation via `$schema`) are JSON-first and comments document choices cleanly.

### 3. Zero Runtime Dependencies on the Backend (Phase 1)

`backend/src/` uses only standard Web APIs (`fetch`, `Request`, `Response`, `URL`, `crypto.randomUUID`, `TextDecoder`, `ReadableStream`) plus `nodejs_compat` readiness. This minimizes cold-start overhead and bundle size.

### 4. Ajv Compatibility Note for Cloudflare Workers

JSON Schema validation with Ajv is planned for Phase 3+. Because Cloudflare Workers disallow dynamic code generation (`eval` / `new Function`), standard runtime `ajv.compile()` will fail in production Workers. When schemas are added, compile them into standalone validation modules at build time (Ajv standalone codegen) and commit or generate them as static JS modules. `ajv` is intentionally not installed in Phase 1 to avoid shipping an unused dependency.

### 5. No Mocked AI Functionality

`backend/src/services/aiClientBoundary.js` defines the module boundary for Gemini integration and explicitly returns HTTP `501 NOT_IMPLEMENTED`. No fabricated or static AI outputs exist anywhere in the codebase.

## Backend Request Pipeline

```mermaid
flowchart TD
  Req["Incoming Request"] --> Ctx["createRequestContext\n(UUID requestId, performance.now)"]
  Ctx --> Cors["CORS check / OPTIONS preflight"]
  Cors --> Route["dispatchRoute\n(O(1) Map lookup)"]
  Route -->|"Success"| Resp["Standard JSON envelope\n+ X-Request-Id + no-store"]
  Route -->|"Thrown Error"| Err["handleError\n(AppError vs safe 500)"]
  Resp --> Log["Structured JSON log\n(status, durationMs)"]
  Err --> Log
```

Invariants:

- No module-level mutable request state; every request passes its `context` explicitly.
- Request IDs use `crypto.randomUUID()` (or validated caller `X-Request-Id`).
- `ctx.passThroughOnException()` is never used for error handling.
- Secrets (`GEMINI_API_KEY`) are never returned in responses, logs, or frontend bundles.
- Production error responses omit internal stack traces and debug details.

## AI Integration Architecture (Phase 3)

All Gemini communication runs exclusively inside the Cloudflare Worker backend:

```text
React Frontend -> apiClient.js -> POST /api/classify -> projectClassifier.js
  -> geminiProvider.js -> Google Gemini Interactions API -> classificationSchema.js
  -> Standard JSON Envelope -> ClassificationResult.jsx
```

Modules:

- **`backend/src/services/geminiProvider.js`:** Provider-specific client calling `POST https://generativelanguage.googleapis.com/v1beta/interactions` (configurable via `GEMINI_API_BASE_URL`) with header `x-goog-api-key`, `store: false`, `generation_config.max_output_tokens`, and `response_format: { type: 'text', mime_type: 'application/json', schema }`. Omits deprecated sampling parameters (`temperature`, `top_p`, `top_k`) required by Gemini 3.5+. Enforces per-attempt `AbortController` timeouts and bounded retries with exponential backoff + jitter strictly for `429`, `500`, `502`, `503`, and `504`.
- **`backend/src/validators/classificationSchema.js`:** Defines the allowed categories, the JSON Schema sent to Gemini, and zero-`eval` runtime validation for both incoming requests and Gemini output (rejects incomplete/invalid payloads instead of fabricating defaults).
- **`backend/src/services/projectClassifier.js`:** Concise, grounded classification prompt builder decoupled from HTTP and Gemini wire details.
- **`backend/src/routes/classify.js`:** Exposes `POST /api/classify` without logging raw project descriptions or secrets.

### Local Secret Setup & Cloudflare Production Secrets

- **Local development:** copy `backend/.dev.vars.example` to `backend/.dev.vars` and set `GEMINI_API_KEY` (ignored by Git).
- **Production:** run `npx wrangler secret put GEMINI_API_KEY` inside `backend/` — never place keys in `wrangler.jsonc` or frontend `VITE_*` variables.

## Requirement Analysis Architecture (Phase 4)

Reuses the shared `geminiProvider.js` and existing Worker middleware without duplicating Gemini integration logic:

```text
ClassificationPage -> analysisApiBoundary.analyzeRequirements() -> POST /api/analyze-requirements
  -> requirementsAnalyzer.js (requirementsPrompt.js + geminiProvider.js)
  -> requirementsSchema.js -> Standard JSON Envelope -> RequirementsPage (/workspace/requirements)
```

Key design choices:

- **Original description preserved:** `ClassificationContext.jsx` keeps the original `projectDescription` in memory alongside `classification` so requirement extraction always analyses the complete client input rather than only the short classification summary.
- **No persistence / no stale results:** Both `sessionResult` and `requirementsResult` live purely in memory for the current SPA session, clear automatically on refresh or direct route entry, and clear prior requirements whenever a new classification is saved.
- **Strict grounding:** Prompt and zero-`eval` validator reject invented fields, duplicate IDs, invalid priorities, and unsupported NFR categories while explicitly permitting empty arrays.

## Ambiguity Detection & Deterministic Traceability (Phase 5)

Reuses the shared `geminiProvider.js`, `ClassificationContext.jsx`, and `CollapsibleSection.jsx`:

```text
RequirementsPage -> analysisApiBoundary.analyzeAmbiguities() -> POST /api/analyze-ambiguities
  -> ambiguityAnalyzer.js (ambiguityPrompt.js + geminiProvider.js + ambiguitySchema.js)
  + traceabilityBuilder.js (deterministic verbatim source verification + counts)
  -> AmbiguitiesPage (/workspace/ambiguities)
```

Key optimization: **Traceability and summary counts are computed deterministically on the backend** by verifying each Phase 4 `sourceText` directly inside the original `projectDescription`. This guarantees zero hallucinated quotations and reduces Gemini output tokens and latency.

## Project Scope, Deliverables & Clarification Questions (Phase 6)

Reuses the shared `geminiProvider.js`, `flattenRequirements()`, `ClassificationContext.jsx`, and `CollapsibleSection.jsx`:

```text
AmbiguitiesPage -> analysisApiBoundary.analyzeScope() -> POST /api/analyze-scope
  -> scopeAnalyzer.js (scopePrompt.js + geminiProvider.js + scopeSchema.js)
  -> ScopePage (/workspace/scope)
```

Strict cross-phase reference validation ensures every requirement ID, Phase 5 finding ID (`AMB-*`/`MISS-*`), and deliverable ID (`DEL-*`) in acceptance criteria resolves cleanly. Summary counts are computed server-side.

## Technology Recommendations & Stack Comparison (Phase 7)

Reuses the shared `geminiProvider.js`, `flattenRequirements()`, `ClassificationContext.jsx`, and `CollapsibleSection.jsx`:

```text
ScopePage -> analysisApiBoundary.recommendTechnology() -> POST /api/recommend-technology
  -> technologyAdvisor.js (technologyPrompt.js + geminiProvider.js + technologySchema.js)
  -> TechnologyPage (/workspace/technology)
```

Enforces pragmatic, non-overengineered recommendations (no Redis/Elasticsearch/vector DB/microservices/Kubernetes unless genuinely justified). `technicalSuitabilityScore` (`0–100`) is recomputed deterministically server-side from the weighted `scoreBreakdown` so scores remain consistent across all stack options.

## Timeline & Effort Estimation (Phase 8)

Reuses the shared `geminiProvider.js`, `flattenRequirements()`, `ClassificationContext.jsx`, and `UnifiedAnalysisWorkspace.jsx`:

```text
Technology -> analysisApiBoundary.estimateTimeline() -> POST /api/estimate-timeline
  -> timelineEstimator.js (timelinePrompt.js + geminiProvider.js + timelineSchema.js)
  + timelineCalculator.js (deterministic PERT, aggregate effort, stage rollups, scenario ordering)
  -> TimelineReport (/workspace/timeline)
```

Key design choices:
- **Deterministic PERT & totals:** Gemini supplies task optimistic/likely/pessimistic ranges; `timelineCalculator.js` applies `(O + 4M + P) / 6`, computes `totalPersonHours` / `totalPersonDays`, rolls up stage effort, and verifies `bestCase ≤ expected ≤ conservative`.
- **Unified workspace tab 7:** Registered in `analysisSections.js` with `sessionStorage` persistence and sequential execution after Phase 7.

## Development Roadmap Generation (Phase 9)

Reuses the shared `geminiProvider.js`, `flattenRequirements()`, `ClassificationContext.jsx`, and `UnifiedAnalysisWorkspace.jsx`:

```text
Timeline -> analysisApiBoundary.generateRoadmap() -> POST /api/generate-roadmap
  -> roadmapAnalyzer.js (roadmapPrompt.js + geminiProvider.js + roadmapSchema.js)
  + roadmapScheduler.js (DFS cycle detection, Phase 8 estimate preservation, deliverable mapping, Gantt bars)
  -> RoadmapReport (/workspace/roadmap)
```

Key design choices:
- **Deterministic graph checks:** Rejects task or milestone dependency cycles via 3-color DFS before returning.
- **Phase 8 preservation:** Maps roadmap tasks to Phase 8 `TASK-*` IDs by reference and preserves `expectedDuration` and `totalPersonHours` without overwriting them.
- **Unified workspace tab 8:** Registered in `analysisSections.js` with a lightweight CSS relative Gantt timeline (no heavy charting library).

## Complexity & Feasibility Analysis (Phase 10)

Reuses the shared `geminiProvider.js`, `flattenRequirements()`, `ClassificationContext.jsx`, and `UnifiedAnalysisWorkspace.jsx`:

```text
Roadmap -> analysisApiBoundary.analyzeProject() -> POST /api/analyze-project
  -> projectAnalysisService.js (projectAnalysisPrompt.js + geminiProvider.js + projectAnalysisSchema.js)
  + projectAnalysisCalculator.js (deterministic weighted complexity & feasibility scores)
  -> ProjectAnalysisReport (/workspace/project-analysis)
```

Key design choices:
- **Deterministic weighted scoring:** Gemini emits independent unweighted `0–100` factor/dimension scores; `projectAnalysisCalculator.js` computes weighted complexity (`10` factors totaling `100%`) and weighted feasibility (`4` core dimensions totaling `100%`: Technical `35%`, Schedule `25%`, Resource `20%`, Operational `20%`).
- **No fabricated budgets or risk registers:** Budget estimation and the separate Risk Register / `5×5` Risk Matrix were intentionally removed so costs and risk scores are never invented. Economic feasibility is labeled `Requires further information` (`score: null`) unless genuine cost constraints are supplied.
- **Concise feasibility considerations:** Key integration, technical uncertainty, external dependency, offline sync, and schedule considerations remain linked to Phase 4/6/8/9 IDs without a risk register.
- **Unified workspace tab 9:** Registered in `analysisSections.js` with cross-phase links to `/workspace/roadmap` and `/workspace/timeline`.

## PDF Upload & Document Extraction (Phase 11)

Uses `unpdf` (serverless `pdf.js` build compatible with Cloudflare Workers, zero `canvas`/`fs` Node-only dependencies):

```text
FileUpload / ProjectWorkspace -> analysisApiBoundary.analyzeDocument()
  -> POST /api/analyze-document (multipart/form-data or application/pdf)
  -> pdfExtractor.js (MIME/extension/%PDF- signature/size checks + unpdf page-level extraction)
  -> DocumentPreviewCard (compact summary + collapsed-by-default page-by-page viewer)
  -> documentProvenance.js (text_only | pdf_only | text_and_pdf + conflict preservation)
```

Key design choices:
- **Page-level preservation:** Returns `pages: [{ pageNumber, text, charCount, hasText }]` alongside `[Page N]`-marked `extractedText` and PDF metadata so downstream phases retain exact page provenance.
- **Honest extraction statuses:** `success`, `partial`, `no_extractable_text` (`requiresOcr: true`), `password_protected`, `invalid_pdf`, `extraction_failed`. Never fabricates content for scanned/image-only PDFs; OCR is not yet supported in Phase 11.
- **Source provenance & conflict handling:** Supports Text-only, PDF-only (no manual copy-paste required), and Text + PDF (labeled sections keeping both sources distinguishable and surfacing contradictions explicitly).
- **Security & privacy:** Validates `%PDF-` magic header, MIME type, `.pdf` extension, configurable `MAX_PDF_BYTES` (`10 MiB`), `MAX_PDF_PAGES` (`100`), `MAX_EXTRACTED_TEXT_CHARS` (`120000`), and `PDF_EXTRACT_TIMEOUT_MS` (`15000`); never logs extracted document text.

## Editable Project Report, Architecture Integration, PDF Export & Sharing (Phase 13)

Reuses existing Phase 2 Mermaid infrastructure (`mermaidService.js`, `DiagramRenderer.jsx`, `DiagramEditor.jsx`, `diagramExporter.js`, `diagramValidator.js`) and Phases 3–11 outputs verbatim:

```text
ClassificationContext (Phases 3–11)
  -> reportBuilder.js (14 read-only generatedReport sections, zero extra AI calls)
  -> reportStorage.js (browser-local userOverrides in localStorage, never overwrites originals)
  -> ProjectReportView (/workspace/report)
       ├── ReportArchitectureSection (POST /api/generate-architecture + Phase 2 Mermaid editor/export)
       ├── ProjectReportPrintDocument (dedicated print/PDF layout + landscape SVG diagram page)
       └── ReportShareModal (official wa.me share URL + Web Share API fallback)
```

Key design choices:
- **Zero budget / risk register / Phase 12:** Report excludes removed budget and risk-register sections and keeps Phase 12 intentionally skipped.
- **No insecure public links:** Because BriefReady has no user authentication or persistent report database yet, report edits live locally in `localStorage` and WhatsApp sharing uses `https://wa.me/?text=...` + Web Share API + PDF attachment guidance rather than unprotected public URLs.

## AI Integration Boundary (Phase 14+)

All future Gemini communication will live behind `backend/src/services/`:

- Model identifier read solely from `env.GEMINI_MODEL` via `getGeminiConfig(env)`.
- API key read solely from `env.GEMINI_API_KEY` (Cloudflare secret in production).
- Compact, task-focused prompts sent once per logical module; avoid repeating full raw input when a compact structured project summary suffices.
- Structured JSON output requested where supported and strictly validated against pre-compiled JSON Schemas.
- Output token limits explicitly set per analysis module.
- Configurable request timeout via `AbortController`.
- Bounded retries with exponential backoff and jitter strictly for transient statuses (`429`, `500`, `502`, `503`, `504`). Permanent `4xx` errors fail fast without retry.
- Incomplete or schema-invalid responses are rejected rather than silently accepted.

## Future Analysis Modules & Data Flow

Independent modules planned across Phases 2–12 should run concurrently where inputs allow:

```mermaid
flowchart TD
  Input["Project Text / Extracted PDF Text"] --> Norm["Normalise & Enforce Limits"]
  Norm --> Classify["Project Classification (Phase 3)"]
  Classify --> Reqs["Requirements & Ambiguity (Phases 4–5)"]
  Reqs --> Parallel["Parallel Independent Modules"]
  Parallel --> Scope["Scope & Deliverables (Phase 6)"]
  Parallel --> Stack["Tech Stack Comparison (Phase 7)"]
  Parallel --> Arch["Architecture Diagram (Phase 2)"]
  Scope --> Plan["Timeline, Roadmap, Risk & Budget (Phases 8–10)"]
  Stack --> Plan
  Arch --> Plan
  Plan --> Report["Structured Editable Report (Phase 13)"]
```

## Frontend Routes & Component Organisation (Phase 2B)

| Route | Loading Strategy | Responsibility |
| --- | --- | --- |
| `/` (`HomePage`) | Eager | Hero, How It Works, Feature Overview (accurately badged Active vs Planned), and `/api/health` card |
| `/workspace` (`WorkspacePage`) | `React.lazy` | Project metadata/description input, local PDF file selection & validation, gated **Analyse Project** button |
| `/architecture` (`ArchitecturePage`) | `React.lazy` | Wraps existing `ArchitectureWorkspace` (Phase 2A) unchanged, plus back-link to `/workspace` |
| `/about` (`AboutPage`) | `React.lazy` | Target users, engineering principles, and delivery phase summary |

Component layers:

- **`frontend/src/components/ui/`:** Minimal reusable primitives (`Button`, `Badge`, `Card`, `Input`, `Textarea`, `Modal`, `Tooltip`, `LoadingState`, `ErrorState`, `EmptyState`, `FileUpload`).
- **`frontend/src/features/architecture/`:** Self-contained Phase 2A Mermaid.js module (preserved untouched).
- **`frontend/src/features/workspace/`:** Project brief input validation (`projectInputValidator.js`), state hook (`useProjectWorkspace.js`), and `ProjectWorkspace.jsx`.
- **`frontend/src/services/apiClient.js`:** Single shared fetch wrapper with timeout, `AbortController`, client latency measurement, and `X-Request-Id` generation/propagation.
- **`frontend/src/services/analysisApiBoundary.js`:** Phase 3+ service boundary throwing `501 NOT_IMPLEMENTED` — never calls non-existent endpoints or returns fabricated AI results.

Known Phase 2B limitations:

- PDF selection validates extension/MIME and size (`<= 10 MB`) locally only; no upload or text extraction happens until Phase 11.
- The **Analyse Project** action stays disabled until real Gemini API integration is implemented in Phase 3.

## Architecture Diagram Module (Phase 2A)

Client-side diagram rendering lives under `frontend/src/features/architecture/` and is mounted on a lazy-loaded `/architecture` route (`React.lazy` + `Suspense`). See [architecture-diagrams.md](architecture-diagrams.md) for full details on:

- Dynamic lazy loading and singleton initialization of Mermaid.js (`securityLevel: 'strict'`, `htmlLabels: false`).
- Input validation, complexity bounds, and DOMParser-based SVG sanitization.
- LRU render caching, debounced/cancellable rendering, and safe DOM mounting without `dangerouslySetInnerHTML`.
- Client-side SVG, PNG, and source export with zero backend rendering traffic.
- Future Gemini integration contract (structured architecture data → validated Mermaid definition → client renderer).

## Performance & Latency Considerations

- **Small bundles:** Only `react`, `react-dom`, `react-router-dom` in frontend runtime deps; zero backend runtime deps in Phase 1. Heavy libraries (`mermaid`, `pdfjs-dist`) will be added only in their respective phases and lazy-loaded via dynamic `import()`.
- **Streaming body guards:** `readJsonWithLimit()` checks `Content-Length` fast-path and counts streamed bytes before decoding, preventing unbounded memory buffering.
- **Abortable client calls:** `apiClient.js` enforces timeouts and supports `AbortController` cancellation.
- **Measured latency:** Backend returns `meta.durationMs` and frontend measures client round-trip time on every request.
- **Observability:** `wrangler.jsonc` enables Cloudflare Workers Logs (`head_sampling_rate: 1`) and Traces (`head_sampling_rate: 0.1`) with structured JSON log output.
- **Security headers:** API responses emit `X-Content-Type-Options: nosniff` and `Cache-Control: no-store`.
