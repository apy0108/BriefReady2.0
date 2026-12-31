import { ApiError } from './apiClient.js';

/**
 * Future API integration boundary for project analysis (Phase 3+).
 *
 * Intentionally does NOT call a non-existent backend endpoint and does NOT
 * return mocked/static AI responses.
 *
 * Expected future contract:
 *   POST /api/analyze
 *   Body: {
 *     projectName?: string,
 *     projectDomain?: string,
 *     description: string
 *   }
 *   Response: standard BriefReady JSON envelope ({ success, data, meta }).
 *
 * Note: PDF text extraction is scheduled for Phase 11 (client-side extraction
 * before submitting validated text to the analysis API).
 */
export const ANALYSIS_API_STATUS = Object.freeze({
  available: false,
  reason: 'AI project analysis endpoints are scheduled for Phase 3+ (Gemini API integration).',
  pdfExtractionAvailable: false,
  pdfReason: 'Client-side PDF text extraction is scheduled for Phase 11.',
});

export async function submitProjectAnalysis() {
  throw new ApiError({
    code: 'NOT_IMPLEMENTED',
    message: ANALYSIS_API_STATUS.reason,
    status: 501,
  });
}
