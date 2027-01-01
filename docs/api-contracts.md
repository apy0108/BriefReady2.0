# BriefReady 2.0 API Contracts

This document defines the standard HTTP API contract introduced in Phase 1. All future endpoints must follow these conventions.

## Base URL

- **Local development (via Vite proxy):** `/api` (proxied to `http://127.0.0.1:8787`)
- **Local Worker direct:** `http://127.0.0.1:8787/api`
- **Production:** Configured Cloudflare Worker domain via `VITE_API_BASE_URL`

## Standard Response Envelopes

Every JSON response includes `success` and `meta`.

### Success Response

```json
{
  "success": true,
  "data": {},
  "meta": {
    "requestId": "550e8400-e29b-41d4-a716-446655440000",
    "durationMs": 0.42
  }
}
```

### Error Response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request"
  },
  "meta": {
    "requestId": "550e8400-e29b-41d4-a716-446655440000",
    "durationMs": 0.31
  }
}
```

In non-production environments, `error.details` may be included when supplied by an `AppError`. Production responses never expose stack traces or internal diagnostic details.

## Headers

- Every response includes `X-Request-Id` matching `meta.requestId`.
- Dynamic JSON responses include `Content-Type: application/json; charset=utf-8`, `X-Content-Type-Options: nosniff`, and `Cache-Control: no-store`.
- Clients may send an optional `X-Request-Id` matching `/^[a-zA-Z0-9._-]{1,128}$/`; invalid values are replaced with a newly generated UUID.
- `405 Method Not Allowed` responses include an `Allow` header.
- Future JSON `POST` endpoints must send `Content-Type: application/json` and stay within `MAX_REQUEST_BODY_BYTES` (default `1048576` bytes / 1 MiB).

## Standard Error Codes

| Code | HTTP Status | Meaning |
| --- | --- | --- |
| `VALIDATION_ERROR` | `400` | Input failed schema or semantic validation |
| `INVALID_JSON` | `400` | Empty or malformed JSON request body |
| `NOT_FOUND` | `404` | Endpoint path does not exist |
| `METHOD_NOT_ALLOWED` | `405` | HTTP method not supported for the route |
| `PAYLOAD_TOO_LARGE` | `413` | Request body exceeds configured byte limit |
| `UNSUPPORTED_MEDIA_TYPE` | `415` | Expected `application/json` Content-Type |
| `CONFIGURATION_ERROR` | `500` | Required server environment variable or secret missing |
| `AI_AUTH_ERROR` | `502` | Gemini API key rejected or lacks model access |
| `AI_RATE_LIMIT` | `429` | Gemini provider rate limit reached |
| `AI_QUOTA_EXCEEDED` | `429` | Gemini provider quota exhausted |
| `AI_UNAVAILABLE` | `503` | Gemini provider temporarily unavailable |
| `AI_TIMEOUT` | `504` | Gemini provider request timed out |
| `AI_INVALID_RESPONSE` | `502` | Gemini response was incomplete, malformed JSON, or failed schema validation |
| `BACKEND_UNREACHABLE` | `503` | Local Vite dev proxy could not connect to Worker on port `8787` |
| `INTERNAL_ERROR` | `500` | Unhandled server error |
| `NOT_IMPLEMENTED` | `501` | Endpoint or capability reserved for a later phase |

## Implemented Endpoints

### `GET /api/health`

Reports whether the backend Worker is operational without exposing secrets or sensitive configuration.

**Response `200 OK`:**

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "service": "briefready-api",
    "version": "0.1.0",
    "environment": "development",
    "timestamp": "2026-12-31T09:45:00.000Z",
    "config": {
      "aiConfigured": false,
      "aiModelConfigured": false
    }
  },
  "meta": {
    "requestId": "550e8400-e29b-41d4-a716-446655440000",
    "durationMs": 0.25
  }
}
```

**Notes:**

- `config.aiConfigured` and `config.aiModelConfigured` are strictly booleans indicating whether `GEMINI_API_KEY` and `GEMINI_MODEL` are non-empty. Secret values and model strings are never returned.
- Other methods (e.g., `POST /api/health`) return `405 METHOD_NOT_ALLOWED` with `Allow: GET`.

### `POST /api/classify` (Phase 3)

Classifies a project request using the configured Google Gemini model and returns strictly validated structured JSON.

**Request body:**

```json
{
  "projectName": "Cake Shop",
  "projectDescription": "Create a modern e-commerce website for a cake shop with product listings, online ordering and payment."
}
```

Validation limits:
- `projectName`: optional string, max `100` characters.
- `projectDescription`: required string, `10`–`12000` characters.

**Response `200 OK`:**

```json
{
  "success": true,
  "data": {
    "classification": {
      "primaryCategory": "E-commerce",
      "secondaryCategory": "Web Application",
      "projectType": "Online Store",
      "summary": "An online store for selling cakes with browsing, ordering, and payment.",
      "mainPurpose": "Enable customers to browse cakes and place paid orders online.",
      "platform": ["Web"],
      "confidence": 0.92,
      "evidence": ["User requested an e-commerce website with product listings, ordering, and payment."],
      "uncertainties": []
    }
  },
  "meta": {
    "requestId": "550e8400-e29b-41d4-a716-446655440000",
    "durationMs": 842.15,
    "model": "gemini-3.5-flash-lite",
    "providerLatencyMs": 838.4
  }
}
```

**Notes:**
- Illustrative structure only; live results come strictly from the configured Gemini API.
- `primaryCategory` and non-null `secondaryCategory` are validated against the 16 allowed project categories (including `Other`).
- `confidence` is validated to be a finite number in `[0, 1]`.
- Raw project descriptions and API keys are never logged.

### `POST /api/analyze-requirements` (Phase 4)

Extracts structured, evidence-grounded requirements from the original project description (with optional classification context).

**Request body:**

```json
{
  "projectName": "Cake Shop",
  "projectDescription": "Create a modern e-commerce website for my homemade cake shop with a user-friendly design. Customers should be able to browse cakes and place orders online.",
  "classification": {
    "primaryCategory": "E-commerce",
    "projectType": "Online Store",
    "platform": ["Web"]
  }
}
```

**Response `200 OK`:**

```json
{
  "success": true,
  "data": {
    "projectOverview": {
      "projectName": "Cake Shop",
      "projectCategory": "E-commerce",
      "projectType": "Online Store",
      "summary": "An online store for a homemade cake shop."
    },
    "requirements": {
      "functional": [
        {
          "id": "FR-001",
          "title": "Browse Cakes",
          "description": "Customers can browse available cakes online.",
          "priority": "High",
          "evidenceLevel": "explicit",
          "sourceText": "Customers should be able to browse cakes"
        }
      ],
      "nonFunctional": [],
      "userRoles": [],
      "businessObjectives": [],
      "platformRequirements": [],
      "dataRequirements": [],
      "integrationRequirements": []
    }
  },
  "meta": {
    "requestId": "550e8400-e29b-41d4-a716-446655440000",
    "durationMs": 1420.3,
    "model": "gemini-3.5-flash-lite",
    "providerLatencyMs": 1416.8
  }
}
```

**Validation rules:**
- `projectName` (optional, max `100` chars) and `projectDescription` (required, `10`–`12000` chars).
- IDs must be unique across all 7 arrays.
- `priority` must be one of `High`, `Medium`, `Low`, `Not specified`.
- `evidenceLevel` must be `explicit` or `directly_implied`.
- `nonFunctional[].category` must be one of the 10 standard quality categories.
- Empty arrays are valid when no supported items exist for a category.

### `POST /api/analyze-ambiguities` (Phase 5)

Analyses ambiguities, missing decisions, and incomplete requirements via Gemini, paired with deterministic backend-computed requirement traceability and summary counts.

**Request body:**

```json
{
  "projectName": "Cake Shop",
  "projectDescription": "Original complete project description.",
  "classification": {
    "primaryCategory": "E-commerce",
    "projectType": "Online Store",
    "platform": ["Web"]
  },
  "requirements": {
    "functional": [],
    "nonFunctional": [],
    "userRoles": [],
    "businessObjectives": [],
    "platformRequirements": [],
    "dataRequirements": [],
    "integrationRequirements": []
  }
}
```

**Response `200 OK`:**

```json
{
  "success": true,
  "data": {
    "ambiguityAnalysis": {
      "ambiguities": [],
      "missingInformation": [],
      "incompleteRequirements": [],
      "traceability": [],
      "summary": {
        "ambiguityCount": 0,
        "missingInformationCount": 0,
        "incompleteRequirementCount": 0,
        "traceableRequirementCount": 0,
        "totalRequirementCount": 0,
        "criticalCount": 0,
        "importantCount": 0,
        "optionalCount": 0
      }
    }
  },
  "meta": {
    "requestId": "550e8400-e29b-41d4-a716-446655440000",
    "durationMs": 1650.2,
    "model": "gemini-3.5-flash-lite",
    "providerLatencyMs": 1644.8
  }
}
```

**Validation rules:**
- `requirements` object from Phase 4 is required.
- Finding IDs (`AMB-*`, `MISS-*`) must be unique; `incompleteRequirements[].requirementId` must be unique.
- Every `relatedRequirementIds` entry and `requirementId` must match an ID from the supplied Phase 4 requirements.
- `impact` must be `High`, `Medium`, or `Low`; `importance` must be `Critical`, `Important`, or `Optional`.
- Traceability status (`Fully supported`, `Directly implied`, `Partially supported`) and summary counts are computed deterministically server-side from verbatim `sourceText` matching against `projectDescription`.

### `POST /api/analyze-scope` (Phase 6)

Converts the original project description, Phase 4 requirements, and Phase 5 findings into project objectives, in/out-of-scope features, scope boundaries, deliverables, testable acceptance criteria, client clarification questions, and dependencies.

**Request body:** `{ projectName?, projectDescription, classification?, requirements, ambiguityAnalysis? }`

**Response `200 OK`:**

```json
{
  "success": true,
  "data": {
    "scopeAnalysis": {
      "projectObjectives": [],
      "inScope": [],
      "outOfScope": [],
      "scopeBoundaries": [],
      "deliverables": [],
      "acceptanceCriteria": [],
      "clarificationQuestions": [],
      "dependencies": [],
      "summary": {
        "objectiveCount": 0,
        "inScopeCount": 0,
        "outOfScopeCount": 0,
        "deliverableCount": 0,
        "acceptanceCriteriaCount": 0,
        "clarificationQuestionCount": 0,
        "dependencyCount": 0
      }
    }
  },
  "meta": {
    "requestId": "...",
    "durationMs": 0,
    "model": "gemini-3.5-flash-lite",
    "providerLatencyMs": 0
  }
}
```

**Validation rules:**
- IDs (`OBJ-*`, `SCP-*`, `OOS-*`, `DEL-*`, `AC-*`, `Q-*`, `DEP-*`) must be unique across the response.
- Every `relatedRequirementIds` entry must match a Phase 4 requirement ID; every `relatedFindingIds` entry must match a Phase 5 `AMB-*` or `MISS-*` ID; every non-null `relatedDeliverableId` must match a returned `DEL-*` ID.
- Summary counts are computed deterministically server-side.

### `POST /api/recommend-technology` (Phase 7)

Recommends suitable technologies and 1–3 coherent stack options with **Standard** and **Advanced** comparisons, complexity/feasibility scores (`1–10`), deterministically weighted technical suitability scores (`0–100`), preferred stack justification, and optional technologies.

**Request body:** `{ projectName?, projectDescription, classification?, requirements?, ambiguityAnalysis?, scopeAnalysis? }`

**Response `200 OK`:**

```json
{
  "success": true,
  "data": {
    "technologyAnalysis": {
      "projectContext": { "projectCategory": "", "projectType": "", "platform": [] },
      "technologyRecommendations": [],
      "stackOptions": [],
      "standardComparison": [],
      "advancedComparison": [],
      "recommendedStack": { "stackId": "STACK-A", "equallySuitableAlternatives": false, "reason": "", "whyOverAlternatives": "", "tradeOffs": [], "assumptions": [], "decisionsRequiringApproval": [] },
      "optionalTechnologies": [],
      "summary": {}
    }
  },
  "meta": { "requestId": "...", "durationMs": 0, "model": "gemini-3.5-flash-lite", "providerLatencyMs": 0 }
}
```

**Scoring weights (recomputed deterministically server-side from `scoreBreakdown`):**
- Requirement compatibility: `30%`
- Implementation feasibility: `25%`
- Performance & scalability suitability: `15%`
- Security suitability: `10%`
- Maintenance & ecosystem: `10%`
- Operational simplicity: `10%`

### `POST /api/estimate-timeline` (Phase 8)

Generates realistic duration estimates (best-case, expected, conservative), PERT-calculated task-level and aggregate person-hours/person-days, stage estimates, schedule dependencies, non-linear team scenarios, assumptions, schedule concerns, and confidence.

**Request body:** `{ projectName?, projectDescription, classification?, requirements?, ambiguityAnalysis?, scopeAnalysis?, technologyAnalysis? }`

**Response `200 OK`:**

```json
{
  "success": true,
  "data": {
    "timelineAnalysis": {
      "projectSummary": { "projectName": "", "recommendedStack": "", "estimationBasis": "", "calendarTimeNote": "" },
      "overallEstimate": { "bestCase": {}, "expected": {}, "conservative": {} },
      "effortSummary": { "totalPersonHours": 0, "totalMinimumHours": 0, "totalMaximumHours": 0, "totalPersonDays": 0, "workingHoursPerDay": 8, "workingDaysPerWeek": 5 },
      "taskEstimates": [],
      "stageEstimates": [],
      "dependencies": [],
      "teamScenarios": [],
      "assumptions": [],
      "scheduleConcerns": [],
      "confidence": { "level": "Medium", "explanation": "" },
      "summary": {}
    }
  },
  "meta": { "requestId": "...", "durationMs": 0, "model": "gemini-3.5-flash-lite", "providerLatencyMs": 0 }
}
```

**Validation & calculation rules:**
- Task IDs (`TASK-*`), schedule dependency IDs (`SCHDEP-*`), and assumption IDs (`ASM-*`) must be unique.
- All cross-phase references (`relatedRequirementIds`, `relatedDeliverableIds`, `relatedPhase6DependencyId`, `dependencyIds`, `stageEstimates[].taskIds`) are validated strictly; self-cycles are rejected.
- `minimumHours <= estimatedHours <= maximumHours` must hold; backend applies PERT `(O + 4M + P) / 6`, computes aggregate totals/stage rollups, and enforces monotonic scenario ordering.

### `POST /api/generate-roadmap` (Phase 9)

Generates a project-specific, dependency-aware development roadmap with milestones, sequenced tasks, parallel work groups, deliverable mapping, unresolved decisions, external dependencies, and relative Gantt coordinates aligned to Phase 8 estimates.

**Request body:** `{ projectName?, projectDescription, classification?, requirements?, ambiguityAnalysis?, scopeAnalysis?, technologyAnalysis?, timelineAnalysis? }`

**Response `200 OK`:**

```json
{
  "success": true,
  "data": {
    "roadmapAnalysis": {
      "projectSummary": { "projectName": "", "recommendedStack": "", "overview": "", "sequencingRationale": "", "expectedDuration": 0, "durationUnit": "weeks", "totalEffortHours": 0, "totalEffortDays": 0, "estimationSource": "" },
      "milestones": [],
      "tasks": [],
      "parallelWorkGroups": [],
      "externalDependencies": [],
      "unresolvedDecisions": [],
      "scheduleNotes": [],
      "gantt": { "totalWeeks": 0, "bars": [] },
      "validation": { "unmappedDeliverables": [], "unmappedRequirements": [], "warnings": [], "hasCircularDependencies": false },
      "summary": {}
    }
  },
  "meta": { "requestId": "...", "durationMs": 0, "model": "gemini-3.5-flash-lite", "providerLatencyMs": 0 }
}
```

**Validation rules:**
- Milestone IDs (`MS-*`), roadmap task IDs (`RD-*`), and group IDs (`PWG-*`) must be unique.
- All cross-phase references (`sourceTimelineTaskId`, `requirementIds`, `deliverableIds`, `milestoneId`, `dependencyIds`, `affectedMilestoneId`, `affectedTaskIds`) are validated strictly.
- Circular dependencies across tasks or milestones are rejected deterministically via 3-color DFS (`502 AI_INVALID_RESPONSE`).

### `POST /api/analyze-project` (Phase 10)

Computes weighted project complexity (`0–100`), weighted core feasibility (`0–100` across Technical, Schedule, Resource, and Operational), economic feasibility status (unscored unless cost info is provided), and concise grounded feasibility considerations based on Phases 3–9 outputs. Budget estimates and risk registers/matrices are intentionally excluded.

**Request body:** `{ projectName?, projectDescription, classification?, requirements?, ambiguityAnalysis?, scopeAnalysis?, technologyAnalysis?, timelineAnalysis?, roadmapAnalysis? }`

**Response `200 OK`:**

```json
{
  "success": true,
  "data": {
    "projectAnalysis": {
      "complexity": { "overallScore": 0, "category": "Moderate", "factors": [], "components": [], "mainDrivers": [], "couldIncreaseComplexity": [], "couldReduceComplexity": [] },
      "feasibility": {
        "overallScore": 0,
        "category": "Good",
        "classification": "Feasible with conditions",
        "classificationReason": "",
        "dimensions": [],
        "economic": { "status": "requires_further_information", "score": null, "label": "Economic feasibility", "category": "Requires further information", "explanation": "", "evidence": [], "limitations": [], "recommendations": [] }
      },
      "considerations": [],
      "baseline": { "expectedDuration": null, "durationUnit": "weeks", "totalPersonHours": 0, "preservedFromPhase8": true },
      "summary": {}
    }
  },
  "meta": { "requestId": "...", "durationMs": 0, "model": "gemini-3.5-flash-lite", "providerLatencyMs": 0 }
}
```

**Scoring weights & validation rules:**
- Complexity weights (sum `100%`): Functional `16%`, Non-functional `8%`, Architecture `12%`, Technology `10%`, Integration `12%`, Data & Database `10%`, Security `10%`, User & Role `6%`, Infrastructure `6%`, Development & Testing `10%`.
- Core feasibility weights (sum `100%`): Technical `35%`, Schedule `25%`, Resource `20%`, Operational `20%`.
- Economic feasibility is excluded from the weighted total and forces `score: null` when `status === "requires_further_information"`.
- All `considerations[]` references (`requirementIds`, `deliverableIds`, `taskIds`, `affectedMilestoneIds`) are verified strictly against supplied Phase 4/6/8/9 IDs.

### `POST /api/analyze-document` (Phase 11)

Validates an uploaded text-based PDF and extracts page-level text and metadata using `unpdf` (Cloudflare Workers compatible). Never logs extracted document content.

**Request:** `multipart/form-data` with field `file` (`.pdf`, `application/pdf`), OR raw `application/pdf` binary body with optional `X-File-Name` header.

**Limits (configurable via `wrangler.jsonc`):**
- `MAX_PDF_BYTES`: `10485760` (10 MiB)
- `MAX_PDF_PAGES`: `100`
- `MAX_EXTRACTED_TEXT_CHARS`: `120000`
- `PDF_EXTRACT_TIMEOUT_MS`: `15000`

**Response `200 OK` (`success`, `partial`, or `no_extractable_text`):**

```json
{
  "success": true,
  "data": {
    "document": {
      "fileName": "client-brief.pdf",
      "fileSize": 12345,
      "mimeType": "application/pdf",
      "pageCount": 3,
      "pagesProcessed": 3,
      "extractionStatus": "success",
      "requiresOcr": false,
      "truncated": false,
      "charCount": 420,
      "extractedText": "[Page 1]\n...",
      "pages": [
        { "pageNumber": 1, "text": "...", "charCount": 140, "hasText": true }
      ],
      "metadata": { "title": null, "author": null, "subject": null, "creator": null, "producer": null, "creationDate": null },
      "warnings": [],
      "extractionDurationMs": 12.4
    }
  },
  "meta": { "requestId": "...", "durationMs": 14.2 }
}
```

**Error responses:**
- `400 INVALID_PDF` — empty file, missing `%PDF-` signature, or corrupted/unparseable PDF structure.
- `413 PAYLOAD_TOO_LARGE` — exceeds `MAX_PDF_BYTES`.
- `415 UNSUPPORTED_MEDIA_TYPE` — wrong MIME type or non-`.pdf` extension.
- `422 PASSWORD_PROTECTED_PDF` — encrypted/password-protected PDF.
- `502 PDF_EXTRACTION_FAILED` / `504 PDF_EXTRACTION_FAILED` — unexpected extraction failure or timeout.

**OCR limitation:** Text-based PDFs only. Scanned/image-only PDFs return `extractionStatus: "no_extractable_text"` with `requiresOcr: true` and an empty `extractedText` (never fabricated).

### `POST /api/generate-architecture` (Phase 13)

Generates a project-specific Mermaid.js architecture diagram strictly grounded in the supplied project description, requirements, scope, recommended stack, and roadmap. Returns `status: "insufficient_information"` instead of fabricating boilerplate when technical details are insufficient.

**Request body:** `{ projectName?, projectDescription, classification?, requirements?, scopeAnalysis?, technologyAnalysis?, roadmapAnalysis? }`

**Response `200 OK`:**

```json
{
  "success": true,
  "data": {
    "architecture": {
      "status": "generated",
      "title": "System Architecture",
      "summary": "...",
      "mermaidSource": "flowchart TD\n  ...",
      "components": [{ "name": "", "role": "", "technology": "", "relatedRequirementIds": [] }],
      "notes": [],
      "generatedAt": "2027-01-01T00:00:00.000Z"
    }
  },
  "meta": { "requestId": "...", "durationMs": 0, "model": "gemini-3.5-flash-lite", "providerLatencyMs": 0 }
}
```

**Security validation:** Rejects `%%{init}` directives, `<script>`/`<iframe>`/`<foreignObject>`, inline `on*=` attributes, `javascript:` URIs, and `click` callbacks, matching Phase 2's client-side `diagramValidator.js`.

## Guidelines for Future Endpoints

1. Parse JSON request bodies via `readJsonWithLimit(request, config.maxRequestBodyBytes)`.
2. Validate request payloads and AI outputs against pre-compiled JSON Schemas.
3. Return compact, purpose-built payloads — avoid echoing large raw inputs unnecessarily.
4. Use `successResponse()` and throw `AppError` for predictable failures so `handleError()` formats all errors uniformly.
5. Register routes explicitly in `backend/src/routes/index.js`.
6. Never expose API keys, raw provider error bodies containing credentials, or stack traces.
