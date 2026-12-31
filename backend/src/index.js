import { getRuntimeConfig } from './config/env.js';
import { getCorsHeaders, handlePreflight } from './middleware/cors.js';
import { handleError } from './middleware/errorHandler.js';
import { createRequestContext } from './middleware/requestContext.js';
import { dispatchRoute } from './routes/index.js';
import { AppError, ErrorCodes } from './utils/errors.js';
import { createLogger } from './utils/logger.js';

export default {
  async fetch(request, env, _ctx) {
    const config = getRuntimeConfig(env);
    const context = createRequestContext(request, env, createLogger);
    const corsHeaders = getCorsHeaders(request, config.allowedOrigins);
    const isProduction = config.appEnv === 'production';

    try {
      if (context.method === 'OPTIONS') {
        return handlePreflight(request, config.allowedOrigins, context.requestId);
      }

      const response = await dispatchRoute(request, context, config, corsHeaders);
      const durationMs = Math.round((performance.now() - context.startedAt) * 100) / 100;

      context.logger.info('request.completed', {
        status: response.status,
        durationMs,
      });

      return response;
    } catch (error) {
      const responseHeaders =
        error instanceof AppError &&
        error.code === ErrorCodes.METHOD_NOT_ALLOWED &&
        error.allowedMethods
          ? { ...corsHeaders, Allow: error.allowedMethods }
          : corsHeaders;

      return handleError(error, context, responseHeaders, isProduction);
    }
  },
};
