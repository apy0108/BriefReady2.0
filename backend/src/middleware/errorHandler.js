import { AppError, ErrorCodes } from '../utils/errors.js';
import { errorResponse } from '../utils/response.js';

export function handleError(error, context, corsHeaders = {}, isProduction = false) {
  if (error instanceof AppError) {
    context.logger.warn('request.error', {
      code: error.code,
      status: error.status,
      message: error.message,
    });

    return errorResponse(error, context, {
      status: error.status,
      headers: {
        ...corsHeaders,
        'X-Request-Id': context.requestId,
      },
      includeDetails: !isProduction,
    });
  }

  context.logger.error('request.unhandled_error', {
    name: error?.name || 'Error',
    message: error instanceof Error ? error.message : String(error),
  });

  return errorResponse(
    {
      code: ErrorCodes.INTERNAL_ERROR,
      message: 'An unexpected internal error occurred.',
    },
    context,
    {
      status: 500,
      headers: {
        ...corsHeaders,
        'X-Request-Id': context.requestId,
      },
    }
  );
}
