import { apiRequest } from './apiClient.js';

// All AI endpoint timeouts exceed the backend's 50s total retry budget (GEMINI_TOTAL_TIMEOUT_MS)
// so backend retry/timeout classification completes before the frontend aborts prematurely.
const CLASSIFY_TIMEOUT_MS = 60000;
const REQUIREMENTS_TIMEOUT_MS = 60000;
const AMBIGUITIES_TIMEOUT_MS = 60000;
const SCOPE_TIMEOUT_MS = 65000;
const TECHNOLOGY_TIMEOUT_MS = 65000;
const TIMELINE_TIMEOUT_MS = 65000;
const ROADMAP_TIMEOUT_MS = 65000;
const PROJECT_ANALYSIS_TIMEOUT_MS = 75000;
const DOCUMENT_UPLOAD_TIMEOUT_MS = 30000;
const ARCHITECTURE_TIMEOUT_MS = 60000;

/**
 * Generates a project-specific Mermaid.js architecture diagram (`POST /api/generate-architecture`).
 */
export function generateArchitecture({
  projectName = '',
  projectDescription,
  classification = null,
  requirements = null,
  scopeAnalysis = null,
  technologyAnalysis = null,
  roadmapAnalysis = null,
  signal,
}) {
  return apiRequest('/api/generate-architecture', {
    method: 'POST',
    timeoutMs: ARCHITECTURE_TIMEOUT_MS,
    signal,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      projectName: projectName.trim(),
      projectDescription: projectDescription.trim(),
      ...(classification
        ? {
            classification: {
              primaryCategory: classification.primaryCategory,
              projectType: classification.projectType,
              platform: classification.platform,
            },
          }
        : {}),
      ...(requirements ? { requirements } : {}),
      ...(scopeAnalysis ? { scopeAnalysis } : {}),
      ...(technologyAnalysis ? { technologyAnalysis } : {}),
      ...(roadmapAnalysis ? { roadmapAnalysis } : {}),
    }),
  });
}

/**
 * Uploads a PDF document to `POST /api/analyze-document` for genuine page-level text extraction.
 */
export function analyzeDocument({ file, signal }) {
  const formData = new FormData();
  formData.append('file', file, file.name);
  return apiRequest('/api/analyze-document', {
    method: 'POST',
    timeoutMs: DOCUMENT_UPLOAD_TIMEOUT_MS,
    signal,
    body: formData,
  });
}

/**
 * Calls the backend project classification endpoint (`POST /api/classify`).
 * All Gemini API communication stays exclusively on the Cloudflare Worker backend.
 */
export function classifyProject({ projectName = '', projectDescription, signal }) {
  return apiRequest('/api/classify', {
    method: 'POST',
    timeoutMs: CLASSIFY_TIMEOUT_MS,
    signal,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      projectName: projectName.trim(),
      projectDescription: projectDescription.trim(),
    }),
  });
}

/**
 * Calls the backend requirement analysis endpoint (`POST /api/analyze-requirements`).
 * Always sends the original complete projectDescription alongside classification context.
 */
export function analyzeRequirements({
  projectName = '',
  projectDescription,
  classification = null,
  signal,
}) {
  return apiRequest('/api/analyze-requirements', {
    method: 'POST',
    timeoutMs: REQUIREMENTS_TIMEOUT_MS,
    signal,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      projectName: projectName.trim(),
      projectDescription: projectDescription.trim(),
      ...(classification
        ? {
            classification: {
              primaryCategory: classification.primaryCategory,
              projectType: classification.projectType,
              summary: classification.summary,
              platform: classification.platform,
            },
          }
        : {}),
    }),
  });
}

/**
 * Calls the backend ambiguity & traceability analysis endpoint (`POST /api/analyze-ambiguities`).
 */
export function analyzeAmbiguities({
  projectName = '',
  projectDescription,
  classification = null,
  requirements,
  signal,
}) {
  return apiRequest('/api/analyze-ambiguities', {
    method: 'POST',
    timeoutMs: AMBIGUITIES_TIMEOUT_MS,
    signal,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      projectName: projectName.trim(),
      projectDescription: projectDescription.trim(),
      ...(classification
        ? {
            classification: {
              primaryCategory: classification.primaryCategory,
              projectType: classification.projectType,
              platform: classification.platform,
            },
          }
        : {}),
      requirements,
    }),
  });
}

/**
 * Calls the backend scope, deliverables, acceptance criteria, questions & dependencies endpoint.
 */
export function analyzeScope({
  projectName = '',
  projectDescription,
  classification = null,
  requirements,
  ambiguityAnalysis = null,
  signal,
}) {
  return apiRequest('/api/analyze-scope', {
    method: 'POST',
    timeoutMs: SCOPE_TIMEOUT_MS,
    signal,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      projectName: projectName.trim(),
      projectDescription: projectDescription.trim(),
      ...(classification
        ? {
            classification: {
              primaryCategory: classification.primaryCategory,
              projectType: classification.projectType,
              platform: classification.platform,
            },
          }
        : {}),
      requirements,
      ...(ambiguityAnalysis ? { ambiguityAnalysis } : {}),
    }),
  });
}

/**
 * Calls the backend technology recommendation & stack comparison endpoint.
 */
export function recommendTechnology({
  projectName = '',
  projectDescription,
  classification = null,
  requirements = null,
  ambiguityAnalysis = null,
  scopeAnalysis = null,
  signal,
}) {
  return apiRequest('/api/recommend-technology', {
    method: 'POST',
    timeoutMs: TECHNOLOGY_TIMEOUT_MS,
    signal,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      projectName: projectName.trim(),
      projectDescription: projectDescription.trim(),
      ...(classification
        ? {
            classification: {
              primaryCategory: classification.primaryCategory,
              projectType: classification.projectType,
              platform: classification.platform,
            },
          }
        : {}),
      ...(requirements ? { requirements } : {}),
      ...(ambiguityAnalysis ? { ambiguityAnalysis } : {}),
      ...(scopeAnalysis ? { scopeAnalysis } : {}),
    }),
  });
}

/**
 * Calls the backend timeline and effort estimation endpoint (`POST /api/estimate-timeline`).
 */
export function estimateTimeline({
  projectName = '',
  projectDescription,
  classification = null,
  requirements = null,
  ambiguityAnalysis = null,
  scopeAnalysis = null,
  technologyAnalysis = null,
  signal,
}) {
  return apiRequest('/api/estimate-timeline', {
    method: 'POST',
    timeoutMs: TIMELINE_TIMEOUT_MS,
    signal,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      projectName: projectName.trim(),
      projectDescription: projectDescription.trim(),
      ...(classification
        ? {
            classification: {
              primaryCategory: classification.primaryCategory,
              projectType: classification.projectType,
              platform: classification.platform,
            },
          }
        : {}),
      ...(requirements ? { requirements } : {}),
      ...(ambiguityAnalysis ? { ambiguityAnalysis } : {}),
      ...(scopeAnalysis ? { scopeAnalysis } : {}),
      ...(technologyAnalysis ? { technologyAnalysis } : {}),
    }),
  });
}

/**
 * Calls the backend development roadmap endpoint (`POST /api/generate-roadmap`).
 */
export function generateRoadmap({
  projectName = '',
  projectDescription,
  classification = null,
  requirements = null,
  ambiguityAnalysis = null,
  scopeAnalysis = null,
  technologyAnalysis = null,
  timelineAnalysis = null,
  signal,
}) {
  return apiRequest('/api/generate-roadmap', {
    method: 'POST',
    timeoutMs: ROADMAP_TIMEOUT_MS,
    signal,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      projectName: projectName.trim(),
      projectDescription: projectDescription.trim(),
      ...(classification
        ? {
            classification: {
              primaryCategory: classification.primaryCategory,
              projectType: classification.projectType,
              platform: classification.platform,
            },
          }
        : {}),
      ...(requirements ? { requirements } : {}),
      ...(ambiguityAnalysis ? { ambiguityAnalysis } : {}),
      ...(scopeAnalysis ? { scopeAnalysis } : {}),
      ...(technologyAnalysis ? { technologyAnalysis } : {}),
      ...(timelineAnalysis ? { timelineAnalysis } : {}),
    }),
  });
}

/**
 * Calls the backend Phase 10 complexity & feasibility analysis endpoint.
 */
export function analyzeProject({
  projectName = '',
  projectDescription,
  classification = null,
  requirements = null,
  ambiguityAnalysis = null,
  scopeAnalysis = null,
  technologyAnalysis = null,
  timelineAnalysis = null,
  roadmapAnalysis = null,
  signal,
}) {
  return apiRequest('/api/analyze-project', {
    method: 'POST',
    timeoutMs: PROJECT_ANALYSIS_TIMEOUT_MS,
    signal,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      projectName: projectName.trim(),
      projectDescription: projectDescription.trim(),
      ...(classification
        ? {
            classification: {
              primaryCategory: classification.primaryCategory,
              projectType: classification.projectType,
              platform: classification.platform,
            },
          }
        : {}),
      ...(requirements ? { requirements } : {}),
      ...(ambiguityAnalysis ? { ambiguityAnalysis } : {}),
      ...(scopeAnalysis ? { scopeAnalysis } : {}),
      ...(technologyAnalysis ? { technologyAnalysis } : {}),
      ...(timelineAnalysis ? { timelineAnalysis } : {}),
      ...(roadmapAnalysis ? { roadmapAnalysis } : {}),
    }),
  });
}

const ERROR_GUIDANCE = Object.freeze({
  CONFIGURATION_ERROR:
    'The AI service is not configured on the server yet. Set GEMINI_API_KEY and GEMINI_MODEL on the backend.',
  AI_MODEL_NOT_FOUND:
    'The configured Gemini model was not found. Verify GEMINI_MODEL on the backend (e.g., gemini-3.5-flash-lite).',
  AI_AUTH_ERROR:
    'The server could not authenticate with the AI provider. Check backend API key settings.',
  AI_QUOTA_EXCEEDED: 'API quota exceeded for the Gemini provider. Try again later.',
  AI_RATE_LIMIT: 'API rate limit reached. Wait a few seconds and retry.',
  AI_UNAVAILABLE: 'Gemini provider is temporarily unavailable. Please retry shortly.',
  AI_TIMEOUT: 'Request exceeded the configured Gemini processing time. Please retry.',
  AI_INVALID_RESPONSE: 'The AI response could not be validated. Please retry.',
  INVALID_PDF: 'The uploaded file is not a valid readable PDF document. Please select another PDF.',
  PASSWORD_PROTECTED_PDF:
    'This PDF is password-protected. Please upload an unlocked copy of the document.',
  PDF_EXTRACTION_FAILED:
    'Could not extract text from this PDF right now. Try again or paste the text manually.',
  PAYLOAD_TOO_LARGE: 'The uploaded PDF exceeds the maximum allowed file size (10 MB).',
  UNSUPPORTED_MEDIA_TYPE: 'Only PDF documents (.pdf) are supported.',
  BACKEND_UNREACHABLE:
    'The backend server is not running. Start the Worker locally with npm run dev:backend.',
  NETWORK_ERROR: 'Network connection was interrupted while contacting the backend. Please retry.',
  TIMEOUT:
    'Backend service timed out before responding. Confirm the backend server is healthy and retry.',
});

export function formatAnalysisError(error) {
  const code = error?.code || 'INTERNAL_ERROR';
  return {
    code,
    message: ERROR_GUIDANCE[code] || error?.message || 'Unable to complete AI analysis right now.',
    requestId: error?.requestId || null,
    elapsedMs: error?.elapsedMs ?? null,
  };
}
