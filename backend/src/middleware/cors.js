export function getCorsHeaders(request, allowedOrigins) {
  const origin = request.headers.get('origin');
  if (!origin || allowedOrigins.length === 0) {
    return {};
  }

  const isAllowed = allowedOrigins.includes('*') || allowedOrigins.includes(origin);
  if (!isAllowed) {
    return {};
  }

  return {
    'Access-Control-Allow-Origin': allowedOrigins.includes('*') ? '*' : origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Request-Id',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function handlePreflight(request, allowedOrigins, requestId) {
  const corsHeaders = getCorsHeaders(request, allowedOrigins);
  if (Object.keys(corsHeaders).length === 0) {
    return new Response(null, { status: 403 });
  }
  return new Response(null, {
    status: 204,
    headers: {
      ...corsHeaders,
      'X-Request-Id': requestId,
    },
  });
}
