import { analyzeProjectAmbiguities } from '../services/ambiguityAnalyzer.js';
import { successResponse } from '../utils/response.js';
import { validateAmbiguityRequest } from '../validators/ambiguitySchema.js';
import { readJsonWithLimit } from '../validators/requestLimits.js';

/**
 * POST /api/analyze-ambiguities
 * Analyses ambiguities, missing decisions, incomplete requirements, and requirement traceability.
 * Never logs raw project descriptions or secrets.
 */
export async function handleAnalyzeAmbiguities(request, context, config, corsHeaders) {
  const rawBody = await readJsonWithLimit(request, config.maxRequestBodyBytes);
  const input = validateAmbiguityRequest(rawBody);

  context.logger.info('ambiguities.started', {
    hasProjectName: Boolean(input.projectName),
    descriptionLength: input.projectDescription.length,
    requirementCount: input.flatRequirements.length,
  });

  const { ambiguityAnalysis, providerMeta } = await analyzeProjectAmbiguities({
    projectName: input.projectName,
    projectDescription: input.projectDescription,
    classification: input.classification,
    requirements: input.requirements,
    flatRequirements: input.flatRequirements,
    knownRequirementIds: input.knownRequirementIds,
    env: context.env,
    logger: context.logger,
  });

  return successResponse({ ambiguityAnalysis }, context, {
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
