import { AppError, ErrorCodes } from '../utils/errors.js';

const TRANSIENT_STATUSES = new Set([429, 500, 502, 503, 504]);
const BASE_RETRY_DELAY_MS = 350;
const MAX_RETRY_DELAY_MS = 4000;
const MIN_ATTEMPT_BUDGET_MS = 3000;
const DEFAULT_TOTAL_TIMEOUT_MS = 50000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function computeBackoffMs(attempt, retryAfterHeader) {
  if (retryAfterHeader) {
    const seconds = Number.parseInt(retryAfterHeader, 10);
    if (Number.isFinite(seconds) && seconds >= 0 && seconds <= 10) {
      return seconds * 1000;
    }
  }
  const exponential = Math.min(MAX_RETRY_DELAY_MS, BASE_RETRY_DELAY_MS * 2 ** attempt);
  const jitter = Math.floor(Math.random() * 150);
  return exponential + jitter;
}

/**
 * Maps HTTP failures from the Gemini API to safe, sanitised AppErrors.
 * Never returns raw upstream payloads or API keys to clients.
 */
function mapProviderError(status, rawBodyText = '') {
  const lower = String(rawBodyText).toLowerCase();

  if (status === 401 || (status === 400 && lower.includes('api key'))) {
    return new AppError(
      ErrorCodes.AI_AUTH_ERROR,
      'AI provider authentication failed. Verify the server GEMINI_API_KEY configuration.',
      502
    );
  }

  if (status === 403) {
    return new AppError(
      ErrorCodes.AI_AUTH_ERROR,
      'AI provider denied access. Check API key permissions and model access.',
      502
    );
  }

  if (status === 429) {
    if (lower.includes('quota') || lower.includes('exhausted') || lower.includes('billing')) {
      return new AppError(
        ErrorCodes.AI_QUOTA_EXCEEDED,
        'API quota exceeded for the Gemini provider. Try again later.',
        429
      );
    }
    return new AppError(
      ErrorCodes.AI_RATE_LIMIT,
      'API rate limit reached. Wait a few seconds and retry.',
      429
    );
  }

  if (status === 400) {
    return new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI provider rejected the request format. Check GEMINI_MODEL compatibility.',
      502
    );
  }

  if (status === 404) {
    return new AppError(
      ErrorCodes.AI_MODEL_NOT_FOUND,
      'Configured Gemini model was not found. Verify GEMINI_MODEL.',
      502
    );
  }

  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return new AppError(
      ErrorCodes.AI_UNAVAILABLE,
      'Gemini provider is temporarily unavailable. Please retry shortly.',
      503
    );
  }

  return new AppError(
    ErrorCodes.AI_UNAVAILABLE,
    'AI service returned an unexpected error. Please try again.',
    502
  );
}

/**
 * Extracts text output from the Gemini Interactions API REST response (`steps` array),
 * with compatibility fallbacks for SDK-style `outputs` / `output_text` shapes.
 */
export function extractGeminiText(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI provider returned an empty or invalid response.',
      502
    );
  }

  if (payload.status && payload.status !== 'completed') {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI provider did not complete the analysis request.',
      502
    );
  }

  if (Array.isArray(payload.steps)) {
    for (let i = payload.steps.length - 1; i >= 0; i -= 1) {
      const step = payload.steps[i];
      if (step?.type !== 'model_output' || !Array.isArray(step.content)) continue;
      for (const part of step.content) {
        if (part?.type === 'text' && typeof part.text === 'string' && part.text.trim()) {
          return part.text;
        }
      }
    }
  }

  if (Array.isArray(payload.outputs)) {
    for (let i = payload.outputs.length - 1; i >= 0; i -= 1) {
      const out = payload.outputs[i];
      if (typeof out?.text === 'string' && out.text.trim()) {
        return out.text;
      }
    }
  }

  if (typeof payload.output_text === 'string' && payload.output_text.trim()) {
    return payload.output_text;
  }

  // Fallback compatibility for classic generateContent `candidates` responses if ever configured.
  if (Array.isArray(payload.candidates)) {
    const parts = payload.candidates[0]?.content?.parts;
    if (Array.isArray(parts)) {
      const textPart = parts.find((part) => typeof part?.text === 'string' && part.text.trim());
      if (textPart) {
        return textPart.text;
      }
    }
  }

  throw new AppError(
    ErrorCodes.AI_INVALID_RESPONSE,
    'AI provider response did not contain structured text output.',
    502
  );
}

/**
 * Calls the Google Gemini Interactions REST API for structured JSON output.
 *
 * Security & reliability invariants:
 * - Authenticates via `x-goog-api-key` header (never in URL query params or logs).
 * - Sets `store: false` so user project descriptions are not retained server-side by default.
 * - Omits deprecated sampling parameters (temperature, top_p, top_k) required by Gemini 3.5+.
 * - Enforces per-attempt AbortController timeout and bounded retries strictly for 429/500/502/503/504.
 */
export async function generateStructuredJson({
  geminiConfig,
  systemInstruction,
  input,
  schema,
  maxOutputTokens = 700,
  fetchImpl = fetch,
  logger = null,
}) {
  const requestBody = JSON.stringify({
    model: geminiConfig.model,
    system_instruction: systemInstruction,
    input,
    store: false,
    generation_config: {
      max_output_tokens: maxOutputTokens,
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  });

  const maxAttempts = geminiConfig.maxRetries + 1;
  const totalBudgetMs = Math.max(
    geminiConfig.timeoutMs,
    geminiConfig.totalTimeoutMs || DEFAULT_TOTAL_TIMEOUT_MS
  );
  let lastError = null;
  const startedAt = performance.now();

  const remainingBudgetMs = () =>
    Math.max(0, Math.round(totalBudgetMs - (performance.now() - startedAt)));

  const canAffordRetry = (attemptIndex, delayMs) =>
    attemptIndex < maxAttempts - 1 && remainingBudgetMs() - delayMs >= MIN_ATTEMPT_BUDGET_MS;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const attemptBudgetMs = Math.min(geminiConfig.timeoutMs, remainingBudgetMs());
    if (attemptBudgetMs < 500) {
      break;
    }

    const controller = new AbortController();
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, attemptBudgetMs);

    try {
      const response = await fetchImpl(geminiConfig.endpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiConfig.apiKey,
        },
        body: requestBody,
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        const mappedError = mapProviderError(response.status, errorText);
        const delayMs = computeBackoffMs(attempt, response.headers.get('retry-after'));
        const canRetry =
          TRANSIENT_STATUSES.has(response.status) && canAffordRetry(attempt, delayMs);

        logger?.warn('gemini.request_failed', {
          attempt: attempt + 1,
          providerStatus: response.status,
          errorCode: mappedError.code,
          elapsedMs: Math.round(performance.now() - startedAt),
          retrying: canRetry,
          retryDelayMs: canRetry ? delayMs : 0,
        });

        if (canRetry) {
          lastError = mappedError;
          await sleep(delayMs);
          continue;
        }
        throw mappedError;
      }

      const payload = await response.json().catch(() => null);
      const rawText = extractGeminiText(payload);

      let parsedJson;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        throw new AppError(
          ErrorCodes.AI_INVALID_RESPONSE,
          'AI provider returned malformed JSON output.',
          502
        );
      }

      const latencyMs = Math.round((performance.now() - startedAt) * 100) / 100;
      logger?.info('gemini.request_succeeded', {
        attempts: attempt + 1,
        latencyMs,
        model: geminiConfig.model,
      });

      return {
        data: parsedJson,
        meta: {
          provider: 'gemini',
          model: geminiConfig.model,
          attempts: attempt + 1,
          providerLatencyMs: latencyMs,
        },
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      if (timedOut || error?.name === 'AbortError') {
        const elapsedMs = Math.round(performance.now() - startedAt);
        const timeoutError = new AppError(
          ErrorCodes.AI_TIMEOUT,
          'Request exceeded the configured Gemini processing time. Please retry.',
          504
        );
        const delayMs = computeBackoffMs(attempt);
        if (canAffordRetry(attempt, delayMs)) {
          lastError = timeoutError;
          logger?.warn('gemini.request_timeout', {
            attempt: attempt + 1,
            attemptBudgetMs,
            elapsedMs,
            retrying: true,
          });
          await sleep(delayMs);
          continue;
        }
        logger?.warn('gemini.request_timeout', {
          attempt: attempt + 1,
          attemptBudgetMs,
          elapsedMs,
          retrying: false,
        });
        throw timeoutError;
      }

      const elapsedMs = Math.round(performance.now() - startedAt);
      const networkError = new AppError(
        ErrorCodes.AI_UNAVAILABLE,
        'Gemini provider is temporarily unavailable. Please retry shortly.',
        503
      );
      const delayMs = computeBackoffMs(attempt);
      if (canAffordRetry(attempt, delayMs)) {
        lastError = networkError;
        logger?.warn('gemini.network_error', {
          attempt: attempt + 1,
          elapsedMs,
          retrying: true,
        });
        await sleep(delayMs);
        continue;
      }
      throw networkError;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw (
    lastError ||
    new AppError(
      ErrorCodes.AI_TIMEOUT,
      'Request exceeded the configured Gemini processing time. Please retry.',
      504
    )
  );
}
