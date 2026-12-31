import { AppError, ErrorCodes } from '../utils/errors.js';

/**
 * AI integration boundary placeholder (Phase 1).
 *
 * Intentionally contains NO mocked or fabricated AI output.
 * Phase 3 will implement genuine Google Gemini API calls with:
 * - Configurable model via env.GEMINI_MODEL (never hardcoded)
 * - Structured output schemas (validated via pre-compiled Ajv validators)
 * - Configurable timeouts and output token limits
 * - Bounded retries with exponential backoff + jitter for 429/500/502/503/504
 */
export async function invokeGeminiAnalysis() {
  throw new AppError(
    ErrorCodes.NOT_IMPLEMENTED,
    'Gemini AI analysis is not implemented in Phase 1.',
    501
  );
}
