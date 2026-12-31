import { analyzeProjectScope } from '../services/scopeAnalyzer.js';
import { successResponse } from '../utils/response.js';
import { readJsonWithLimit } from '../validators/requestLimits.js';
import { validateScopeRequest } from '../validators/scopeSchema.js';

/**
 * POST /api/analyze-scope
 * Generates project scope, deliverables, acceptance criteria, clarification questions, and dependencies.
 * Never logs raw project descriptions or secrets.
 */
export async function handleAnalyzeScope(request, context, config, corsHeaders) {
  const rawBody = await readJsonWithLimit(request, config.maxRequestBodyBytes);
  const input = validateScopeRequest(rawBody);

  context.logger.info('scope.started', {
    hasProjectName: Boolean(input.projectName),
    descriptionLength: input.projectDescription.length,
    requirementCount: input.flatRequirements.length,
    findingCount: input.knownFindingIds.size,
  });

  const { scopeAnalysis, providerMeta } = await analyzeProjectScope({
    projectName: input.projectName,
    projectDescription: input.projectDescription,
    classification: input.classification,
    requirements: input.requirements,
    flatRequirements: input.flatRequirements,
    knownRequirementIds: input.knownRequirementIds,
    ambiguityAnalysis: input.ambiguityAnalysis,
    knownFindingIds: input.knownFindingIds,
    env: context.env,
    logger: context.logger,
  });

  return successResponse({ scopeAnalysis }, context, {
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
