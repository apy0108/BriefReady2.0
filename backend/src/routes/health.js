import { successResponse } from '../utils/response.js';

/**
 * GET /api/health
 * Returns operational status without exposing secrets or sensitive configuration.
 */
export function handleHealthCheck(_request, context, config, corsHeaders) {
  return successResponse(
    {
      status: 'ok',
      service: 'briefready-api',
      version: config.version,
      environment: config.appEnv,
      timestamp: new Date().toISOString(),
      config: {
        aiConfigured: config.geminiConfigured,
        aiModelConfigured: config.geminiModelConfigured,
      },
    },
    context,
    {
      status: 200,
      headers: {
        ...corsHeaders,
        'X-Request-Id': context.requestId,
      },
    }
  );
}
