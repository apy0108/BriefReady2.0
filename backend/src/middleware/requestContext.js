export function createRequestContext(request, env, logger) {
  const incomingId = request.headers.get('x-request-id');
  const isValidIncomingId =
    typeof incomingId === 'string' &&
    incomingId.length > 0 &&
    incomingId.length <= 128 &&
    /^[a-zA-Z0-9._-]+$/.test(incomingId);

  const requestId = isValidIncomingId ? incomingId : crypto.randomUUID();
  const url = new URL(request.url);

  return {
    requestId,
    startedAt: performance.now(),
    method: request.method.toUpperCase(),
    path: url.pathname,
    url,
    env,
    logger: logger({
      requestId,
      method: request.method.toUpperCase(),
      path: url.pathname,
    }),
  };
}
