import { generateProjectRoadmap } from '../services/roadmapAnalyzer.js';
import { successResponse } from '../utils/response.js';
import { readJsonWithLimit } from '../validators/requestLimits.js';
import { validateRoadmapRequest } from '../validators/roadmapSchema.js';

/**
 * POST /api/generate-roadmap
 * Generates a structured, dependency-aware development roadmap reusing Phase 8 estimates.
 * Never logs raw project descriptions or secrets.
 */
export async function handleGenerateRoadmap(request, context, config, corsHeaders) {
  const rawBody = await readJsonWithLimit(request, config.maxRequestBodyBytes);
  const input = validateRoadmapRequest(rawBody);

  context.logger.info('roadmap.started', {
    hasProjectName: Boolean(input.projectName),
    descriptionLength: input.projectDescription.length,
    requirementCount: input.flatRequirements.length,
    deliverableCount: input.knownDeliverableIds.size,
    timelineTaskCount: input.knownTimelineTaskIds.size,
  });

  const { roadmapAnalysis, providerMeta } = await generateProjectRoadmap({
    projectName: input.projectName,
    projectDescription: input.projectDescription,
    classification: input.classification,
    requirements: input.requirements,
    flatRequirements: input.flatRequirements,
    knownRequirementIds: input.knownRequirementIds,
    ambiguityAnalysis: input.ambiguityAnalysis,
    scopeAnalysis: input.scopeAnalysis,
    knownDeliverableIds: input.knownDeliverableIds,
    technologyAnalysis: input.technologyAnalysis,
    timelineAnalysis: input.timelineAnalysis,
    knownTimelineTaskIds: input.knownTimelineTaskIds,
    env: context.env,
    logger: context.logger,
  });

  return successResponse({ roadmapAnalysis }, context, {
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
