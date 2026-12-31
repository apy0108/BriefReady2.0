import { recommendProjectTechnology } from '../services/technologyAdvisor.js';
import { successResponse } from '../utils/response.js';
import { readJsonWithLimit } from '../validators/requestLimits.js';
import { validateTechnologyRequest } from '../validators/technologySchema.js';

/**
 * POST /api/recommend-technology
 * Recommends technologies, 2-3 coherent stack options, standard/advanced comparisons, and scores.
 * Never logs raw project descriptions or secrets.
 */
export async function handleRecommendTechnology(request, context, config, corsHeaders) {
  const rawBody = await readJsonWithLimit(request, config.maxRequestBodyBytes);
  const input = validateTechnologyRequest(rawBody);

  context.logger.info('technology.started', {
    hasProjectName: Boolean(input.projectName),
    descriptionLength: input.projectDescription.length,
    requirementCount: input.flatRequirements.length,
    hasScope: Boolean(input.scopeAnalysis),
  });

  const { technologyAnalysis, providerMeta } = await recommendProjectTechnology({
    projectName: input.projectName,
    projectDescription: input.projectDescription,
    classification: input.classification,
    requirements: input.requirements,
    flatRequirements: input.flatRequirements,
    knownRequirementIds: input.knownRequirementIds,
    ambiguityAnalysis: input.ambiguityAnalysis,
    scopeAnalysis: input.scopeAnalysis,
    env: context.env,
    logger: context.logger,
  });

  return successResponse({ technologyAnalysis }, context, {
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
