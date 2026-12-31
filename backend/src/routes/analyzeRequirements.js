import { analyzeProjectRequirements } from '../services/requirementsAnalyzer.js';
import { successResponse } from '../utils/response.js';
import { readJsonWithLimit } from '../validators/requestLimits.js';
import { validateRequirementsRequest } from '../validators/requirementsSchema.js';

/**
 * POST /api/analyze-requirements
 * Extracts structured requirements from the original project description.
 * Never logs raw project descriptions or secrets.
 */
export async function handleAnalyzeRequirements(request, context, config, corsHeaders) {
  const rawBody = await readJsonWithLimit(request, config.maxRequestBodyBytes);
  const input = validateRequirementsRequest(rawBody);

  context.logger.info('requirements.started', {
    hasProjectName: Boolean(input.projectName),
    hasClassification: Boolean(input.classification),
    descriptionLength: input.projectDescription.length,
  });

  const { analysis, providerMeta } = await analyzeProjectRequirements({
    projectName: input.projectName,
    projectDescription: input.projectDescription,
    classification: input.classification,
    env: context.env,
    logger: context.logger,
  });

  return successResponse(analysis, context, {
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
