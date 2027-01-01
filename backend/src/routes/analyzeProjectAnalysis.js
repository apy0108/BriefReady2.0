import { analyzeProjectComprehensive } from '../services/projectAnalysisService.js';
import { successResponse } from '../utils/response.js';
import { readJsonWithLimit } from '../validators/requestLimits.js';
import { validateProjectAnalysisRequest } from '../validators/projectAnalysisSchema.js';

/**
 * POST /api/analyze-project
 * Computes Phase 10 complexity, feasibility, risk register/matrix, and budget estimates.
 * Never logs raw project descriptions or secrets.
 */
export async function handleAnalyzeProject(request, context, config, corsHeaders) {
  const rawBody = await readJsonWithLimit(request, config.maxRequestBodyBytes);
  const input = validateProjectAnalysisRequest(rawBody);

  context.logger.info('project_analysis.started', {
    hasProjectName: Boolean(input.projectName),
    descriptionLength: input.projectDescription.length,
    currency: input.currency,
    requirementCount: input.flatRequirements.length,
    hasTimeline: Boolean(input.timelineAnalysis),
    hasRoadmap: Boolean(input.roadmapAnalysis),
  });

  const { projectAnalysis, providerMeta } = await analyzeProjectComprehensive({
    projectName: input.projectName,
    projectDescription: input.projectDescription,
    currency: input.currency,
    classification: input.classification,
    requirements: input.requirements,
    flatRequirements: input.flatRequirements,
    knownRequirementIds: input.knownRequirementIds,
    ambiguityAnalysis: input.ambiguityAnalysis,
    scopeAnalysis: input.scopeAnalysis,
    knownDeliverableIds: input.knownDeliverableIds,
    technologyAnalysis: input.technologyAnalysis,
    timelineAnalysis: input.timelineAnalysis,
    roadmapAnalysis: input.roadmapAnalysis,
    knownMilestoneIds: input.knownMilestoneIds,
    knownTaskIds: input.knownTaskIds,
    env: context.env,
    logger: context.logger,
  });

  return successResponse({ projectAnalysis }, context, {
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
