import { classifyProject } from '../services/projectClassifier.js';
import { successResponse } from '../utils/response.js';
import { validateClassifyRequest } from '../validators/classificationSchema.js';
import { readJsonWithLimit } from '../validators/requestLimits.js';

/**
 * POST /api/classify
 * Classifies a user-supplied project description using the configured Gemini model.
 * Never logs raw project descriptions or secrets.
 */
export async function handleClassify(request, context, config, corsHeaders) {
  const rawBody = await readJsonWithLimit(request, config.maxRequestBodyBytes);
  const input = validateClassifyRequest(rawBody);

  context.logger.info('classify.started', {
    hasProjectName: Boolean(input.projectName),
    descriptionLength: input.projectDescription.length,
  });

  const { classification, providerMeta } = await classifyProject({
    projectName: input.projectName,
    projectDescription: input.projectDescription,
    env: context.env,
    logger: context.logger,
  });

  return successResponse({ classification }, context, {
    status: 200,
    headers: {
      ...corsHeaders,
      'X-Request-Id': context.requestId,
    },
    meta: {
      model: providerMeta.model,
      providerLatencyMs: providerMeta.providerLatencyMs,
    },
  });
}
