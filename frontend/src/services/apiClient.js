import { config } from '../utils/config.js';

export class ApiError extends Error {
  constructor({
    code = 'NETWORK_ERROR',
    message = 'Request failed',
    status = 0,
    requestId = null,
    elapsedMs = null,
  }) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.requestId = requestId;
    this.elapsedMs = elapsedMs;
  }
}

/**
 * Lightweight fetch wrapper expecting BriefReady's standard JSON envelope:
 *   Success: { success: true, data, meta }
 *   Error:   { success: false, error: { code, message }, meta }
 *
 * Measures client round-trip latency so performance stays observable.
 */
function createRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return null;
}

export async function apiRequest(path, options = {}) {
  const {
    signal: externalSignal,
    timeoutMs = config.requestTimeoutMs,
    requestId = createRequestId(),
    headers,
    ...rest
  } = options;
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
  const requestHeaders = {
    Accept: 'application/json',
    ...(requestId ? { 'X-Request-Id': requestId } : {}),
    ...headers,
  };

  try {
    const response = await fetch(url, {
      ...rest,
      signal: controller.signal,
      headers: requestHeaders,
    });

    const elapsedMs = Math.round((performance.now() - startedAt) * 100) / 100;
    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const payload = isJson ? await response.json() : null;
    const responseRequestId =
      payload?.meta?.requestId || response.headers.get('x-request-id') || requestId;

    if (!response.ok || !payload?.success) {
      throw new ApiError({
        code: payload?.error?.code || 'HTTP_ERROR',
        message: payload?.error?.message || `Unexpected response (${response.status})`,
        status: response.status,
        requestId: responseRequestId,
        elapsedMs,
      });
    }

    return {
      data: payload.data,
      meta: {
        ...payload.meta,
        ...(responseRequestId ? { requestId: responseRequestId } : {}),
      },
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
      const elapsedMs = Math.round((performance.now() - startedAt) * 100) / 100;
      throw new ApiError({
        code: 'TIMEOUT',
        message: `Backend service did not respond within ${Math.round(timeoutMs / 1000)}s.`,
        status: 0,
        requestId,
        elapsedMs,
      });
    }
    const elapsedMs = Math.round((performance.now() - startedAt) * 100) / 100;
    throw new ApiError({
      code: 'NETWORK_ERROR',
      message: 'Network connection was interrupted before receiving a response.',
      status: 0,
      requestId,
      elapsedMs,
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
