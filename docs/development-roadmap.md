# BriefReady 2.0 Development Roadmap

BriefReady 2.0 is built incrementally in clearly scoped phases. Each phase must be reviewed and approved before moving to the next.

| Phase | Title | Status |
| --- | --- | --- |
| Phase 1 | Project Foundation, Architecture, and Development Environment | Complete |
| Phase 2A | Architecture Diagram Generation (Mermaid.js) | Complete |
| Phase 2B | Complete Frontend Development & Core UI Integration | Complete |
| Phase 3 | Core Gemini Integration and Project Classification | Complete |
| Phase 4 | Requirement Analysis | Complete |
| Phase 5 | Ambiguity Detection, Missing Information, and Requirement Traceability | Complete |
| Phase 6 | Project Scope, Deliverables, and Client Questions | Complete |
| Phase 7 | Technology Stack Recommendations and Comparison (Standard & Advanced) | Complete |
| Phase 8 | Timeline and Effort Estimation | Complete |
| Phase 9 | Development Roadmap Generation | Complete |
| Phase 10 | Complexity and Feasibility Analysis (budget & risk register removed) | Complete |
| Phase 11 | PDF Upload and Document Analysis | Complete |
| Phase 12 | One-Click Analysis Orchestration | Skipped (intentionally rolled back) |
| Phase 13 | Editable Reports, Export, and WhatsApp Sharing | Complete (awaiting review) |
| Phase 14 | Testing, Performance Optimisation, and Deployment | Planned |

## Phase Details

### Phase 1 — Foundation
- Workspace inspection, repository structure, `.gitignore`, ESLint, Prettier, `.editorconfig`.
- React + Vite + Tailwind CSS + React Router frontend shell with live `/api/health` check.
- Cloudflare Workers backend with `wrangler.jsonc`, routing, CORS, request IDs, structured JSON logging, centralised error handling, payload limits, and `GET /api/health`.
- Architecture, API contract, and roadmap documentation.

### Phase 2A — Architecture Diagram Generation
- Lazy-loaded `/architecture` workspace and Mermaid.js rendering service (`securityLevel: 'strict'`, `htmlLabels: false`).
- Support for 5 diagram types (System, Component, Database ER, Data Flow, Deployment) with 5 explicit renderer test fixtures.
- Lightweight editable Mermaid editor with debounce, cancellation, reset, and LRU render cache.
- Pre-render validation, DOMParser SVG sanitization, React error boundary, zoom/pan preview, and SVG/PNG/source export.
- Unit tests and [architecture-diagrams.md](architecture-diagrams.md).

### Phase 2B — Complete Frontend Development & Core UI Integration (Current)
- Professional SaaS homepage (`/`) with Hero, How It Works, Feature Overview, and live backend health check.
- Responsive desktop & mobile navigation shell (`Home`, `Project Workspace`, `Architecture`, `About`).
- Lazy-loaded `/workspace` with project metadata, validated description textarea, local PDF file picker/drag-and-drop (no fake upload or extraction), and transparently disabled **Analyse Project** action.
- Reusable UI primitives under `frontend/src/components/ui/` and single `apiClient.js` extended with `X-Request-Id` propagation plus `analysisApiBoundary.js`.
- Preserved Phase 2A `frontend/src/features/architecture/` implementation untouched.
- Unit tests for project/PDF input validation (`npm run test:unit`).

### Phase 3 — Core Gemini Integration and Project Classification (Current)
- Modular `geminiProvider.js` calling Google Gemini Interactions API with `x-goog-api-key`, `store: false`, configurable `GEMINI_MODEL` (`gemini-3.5-flash-lite` default), timeouts, and bounded retries for `429/500/502/503/504`.
- Strict request and response schema validation (`classificationSchema.js`, zero `eval` on Cloudflare Workers).
- `POST /api/classify` endpoint integrated into `ProjectWorkspace.jsx` with loading state, duplicate-submit guard, actionable errors with Retry, and compact `ClassificationResult.jsx`.
- Vite dev proxy updated to return structured `503 BACKEND_UNREACHABLE` instead of empty `500` when the local Worker is stopped.
- Full non-AI unit tests covering validation, provider retries, auth sanitization, malformed JSON, and route behavior. Live Gemini API test cases documented and ready once `GEMINI_API_KEY` is provided in `backend/.dev.vars`.

### Phase 4 — Requirement Analysis (Current)
- Modular `requirementsSchema.js`, `requirementsPrompt.js`, `requirementsAnalyzer.js`, and `POST /api/analyze-requirements` reusing the shared `geminiProvider.js`.
- Extracts 7 categories (Functional, Non-Functional, User Roles, Business Objectives, Platform, Data, Integration) with unique IDs, priorities (`High`/`Medium`/`Low`/`Not specified`), evidence levels (`explicit`/`directly_implied`), and verbatim `sourceText`.
- Dedicated lazy-loaded `/workspace/requirements` report page reusing `CollapsibleSection`, with clean empty states and disabled **Continue to Ambiguity Analysis** (`Coming in Phase 5`).
- In-memory session state preserving original `projectDescription`, clearing cleanly on refresh or new submission.
- Verified with unit tests and 7 genuine live Gemini test cases.

### Phase 5 — Ambiguity Detection, Missing Information, and Requirement Traceability (Current)
- Modular `ambiguitySchema.js`, `traceabilityBuilder.js`, `ambiguityPrompt.js`, `ambiguityAnalyzer.js`, and `POST /api/analyze-ambiguities` reusing the shared `geminiProvider.js`.
- Deterministic backend-computed traceability matrix verifying verbatim Phase 4 quotations against `projectDescription`, plus deterministic summary counts.
- Strict reference validation ensuring every `relatedRequirementIds` and `requirementId` exists in Phase 4 requirements.
- Lazy-loaded `/workspace/ambiguities` report page with compact counts, collapsible sections, responsive traceability table, and disabled **Continue to Project Scope and Deliverables** (`Coming in Phase 6`).
- Verified with unit tests and genuine live Gemini test cases.

### Phase 6 — Project Scope, Deliverables, and Client Questions (Current)
- Modular `scopeSchema.js`, `scopePrompt.js`, `scopeAnalyzer.js`, and `POST /api/analyze-scope` reusing the shared `geminiProvider.js`.
- Generates objectives (`explicit`/`proposed`), in/out-of-scope features, scope boundaries, deliverables checklist, testable acceptance criteria, client clarification questions, and dependencies with strict cross-phase ID validation.
- Lazy-loaded `/workspace/scope` report page with compact counts, collapsible sections, and disabled **Continue to Technology Recommendations** (`Coming in Phase 7`).
- Verified with unit tests and genuine live Gemini Phase 4 → 5 → 6 test cases.

### Phase 7 — Technology Stack Recommendations and Comparison (Current)
- Modular `technologySchema.js`, `technologyPrompt.js`, `technologyAdvisor.js`, and `POST /api/recommend-technology` reusing `geminiProvider.js`.
- Generates 1–3 coherent stack options, **Standard Comparison**, **Advanced Comparison** (only relevant domains), complexity/feasibility scores (`1–10`), deterministically weighted technical suitability (`0–100`), optional technologies, and preferred stack rationale.
- Lazy-loaded `/workspace/technology` page with disabled **Continue to Timeline and Effort Estimation** (`Coming in Phase 8`).
- Verified with unit tests and 5 genuine live Gemini test cases (cake shop, educational platform, Android expense tracker, simple portfolio, AI document Q&A).

### Phase 8 — Timeline and Effort Estimation (Current)
- Modular `timelineSchema.js`, `timelineCalculator.js`, `timelinePrompt.js`, `timelineEstimator.js`, and `POST /api/estimate-timeline` reusing `geminiProvider.js`.
- Deterministic PERT effort calculations (`(O + 4M + P) / 6`), aggregate person-hours/person-days, stage rollups, and monotonic `bestCase <= expected <= conservative` scenario validation.
- Integrated as tab 7 (`/workspace/timeline`) in the unified analysis workspace with expandable task table, stage bars, schedule dependencies, non-linear team scenarios, assumptions, confidence, schedule concerns, and disabled **Continue to Development Roadmap** (`Coming in Phase 9`).
- Verified with unit tests and 6 genuine live Gemini test scenarios (cake shop, learning platform, Android expense tracker, simple portfolio, AI document assistant, hospital management system).

### Phase 9 — Development Roadmap Generation (Current)
- Modular `roadmapSchema.js`, `roadmapScheduler.js`, `roadmapPrompt.js`, `roadmapAnalyzer.js`, and `POST /api/generate-roadmap` reusing `geminiProvider.js`.
- 3-color DFS circular dependency rejection, deterministic deliverable/requirement coverage validation, relative Gantt week coordinate calculation, and strict Phase 8 estimate preservation.
- Integrated as tab 8 (`/workspace/roadmap`) in the unified analysis workspace with a lightweight CSS Gantt timeline, expandable milestones, parallel work groups, unresolved decisions, and disabled **Continue to Risk & Feasibility Analysis** (`Coming in Phase 10`).
- Verified with unit tests and 6 genuine live Gemini test scenarios (cake shop, learning platform, Android expense tracker, simple portfolio, AI document assistant, hospital management system).

### Phase 10 — Complexity and Feasibility Analysis
- Modular `projectAnalysisSchema.js`, `projectAnalysisCalculator.js`, `projectAnalysisPrompt.js`, `projectAnalysisService.js`, and `POST /api/analyze-project` reusing `geminiProvider.js`.
- Weighted 10-factor complexity (`0–100`), 4-dimension weighted feasibility (`Technical 35%`, `Schedule 25%`, `Resource 20%`, `Operational 20%`), Economic feasibility labeled `Requires further information` when no cost constraints are provided, and concise feasibility considerations linked to Phase 4/6/8/9 IDs.
- Budget estimation and the separate Risk Register / `5×5` Risk Matrix were completely removed in the Phase 8–10 refinement (`38b172b`).

### Phase 11 — PDF Upload and Document Analysis (Current)
- Cloudflare Workers-compatible `unpdf` extraction (`backend/src/services/pdfExtractor.js`) behind `POST /api/analyze-document` supporting `multipart/form-data` and raw `application/pdf`.
- Strict validation (`%PDF-` magic header, MIME, `.pdf` extension, configurable `MAX_PDF_BYTES`, empty/corrupt/password-protected/image-only/partial handling) with zero document-content logging.
- Page-level text preservation (`pages: [{ pageNumber, text, charCount, hasText }]`), metadata extraction, honest `requiresOcr: true` detection for scanned PDFs, and compact expandable preview UI (`DocumentPreviewCard.jsx`).
- Supports Text-only, PDF-only, and Text + PDF with source provenance and explicit conflict detection (`documentProvenance.js`).
- Verified with 97 unit & genuine ISO 32000 PDF binary tests.

### Phase 12 — One-Click Analysis Orchestration
- Intentionally skipped per project decision (rolled back to `2988efa` prior to Phase 13).

### Phase 13 — Editable Project Report, Architecture Diagram, PDF Export, and WhatsApp Sharing (Current)
- Project-specific Mermaid architecture generation (`POST /api/generate-architecture`) reusing `geminiProvider.js` and strict Phase 2 security rules, with `insufficient_information` fallback.
- Consolidated 14-section `/workspace/report` page built directly from existing Phases 3–11 results (`reportBuilder.js`, zero extra AI calls, zero budget/risk register).
- Editable sections with isolated `localStorage` `userOverrides` (`reportStorage.js`), unsaved-changes guard, **Restore Original**, and **Restore Report**.
- Embeds Phase 2 `DiagramRenderer`, `DiagramEditor` (`Drawer`), and SVG/PNG exporters directly into Section 13.
- Dedicated print/PDF layout (`ProjectReportPrintDocument.jsx`) with cover page, table of contents, readable tables, and landscape SVG architecture page.
- Safe WhatsApp sharing modal (`ReportShareModal.jsx`) via official `https://wa.me/?text=...` and Web Share API fallback (no unprotected public report links).

### Phase 14 — Testing, Performance Optimisation, and Deployment
- End-to-end verification, latency profiling, bundle audits, Cloudflare Pages & Workers production deployment, and secret configuration.
