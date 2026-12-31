import { config } from '../utils/config.js';

export class ApiError extends Error {
  constructor({
    code = 'NETWORK_ERROR',
    message = 'Request failed',
    status = 0,
    requestId = null,
  }) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.requestId = requestId;
  }
}

/**
 * Lightweight fetch wrapper expecting BriefReady's standard JSON envelope:
 *   Success: { success: true, data, meta }
 *   Error:   { success: false, error: { code, message }, meta }
 *
 * Measures client round-trip latency so performance stays observable.
 */
export async function apiRequest(path, options = {}) {
  const { signal: externalSignal, timeoutMs = config.requestTimeoutMs, headers, ...rest } = options;
  const controller = new AbortController();
  let timedOut = false;

  const timerId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timerId);
      throw new DOMException('Request aborted', 'AbortError');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const startedAt = performance.now();
  const url = `${config.apiBaseUrl}${path}`;

  try {
    const response = await fetch(url, {
      ...rest,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...headers,
      },
    });

    const elapsedMs = Math.round((performance.now() - startedAt) * 100) / 100;
    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const payload = isJson ? await response.json() : null;

    if (!response.ok || !payload?.success) {
      throw new ApiError({
        code: payload?.error?.code || 'HTTP_ERROR',
        message: payload?.error?.message || `Unexpected response (${response.status})`,
        status: response.status,
        requestId: payload?.meta?.requestId || null,
      });
    }

    return {
      data: payload.data,
      meta: payload.meta || {},
      clientDurationMs: elapsedMs,
    };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error?.name === 'AbortError' && !timedOut) {
      throw error;
    }
    if (timedOut) {
      throw new ApiError({
        code: 'TIMEOUT',
        message: `Request timed out after ${timeoutMs} ms.`,
        status: 0,
      });
    }
    throw new ApiError({
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the backend service.',
      status: 0,
    });
  } finally {
    clearTimeout(timerId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export function fetchHealth(signal) {
  return apiRequest('/api/health', { signal });
}
