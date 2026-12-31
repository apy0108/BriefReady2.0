const DEFAULT_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
};

function computeDurationMs(startedAt) {
  if (typeof startedAt !== 'number') {
    return undefined;
  }
  return Math.round((performance.now() - startedAt) * 100) / 100;
}

export function buildMeta(context, extraMeta = {}) {
  const durationMs = computeDurationMs(context?.startedAt);
  return {
    requestId: context?.requestId || 'unknown',
    ...(durationMs !== undefined ? { durationMs } : {}),
    ...extraMeta,
  };
}

export function jsonResponse(body, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...DEFAULT_HEADERS,
      ...headers,
    },
  });
}

export function successResponse(data, context, { status = 200, headers = {}, meta = {} } = {}) {
  return jsonResponse(
    {
      success: true,
      data,
      meta: buildMeta(context, meta),
    },
    { status, headers }
  );
}

export function errorResponse(
  error,
  context,
  { status = 500, headers = {}, meta = {}, includeDetails = false } = {}
) {
  const errorPayload = {
    code: error?.code || 'INTERNAL_ERROR',
    message: error?.message || 'An unexpected error occurred.',
  };

  if (includeDetails && error?.details !== undefined) {
    errorPayload.details = error.details;
  }

  return jsonResponse(
    {
      success: false,
      error: errorPayload,
      meta: buildMeta(context, meta),
    },
    { status, headers }
  );
}
