import { estimateProjectTimeline } from '../services/timelineEstimator.js';
import { successResponse } from '../utils/response.js';
import { readJsonWithLimit } from '../validators/requestLimits.js';
import { validateTimelineRequest } from '../validators/timelineSchema.js';

/**
 * POST /api/estimate-timeline
 * Estimates project duration, PERT-calculated task/aggregate effort, stage estimates,
 * dependency impacts, team scenarios, assumptions, schedule concerns, and confidence.
 * Never logs raw project descriptions or secrets.
 */
export async function handleEstimateTimeline(request, context, config, corsHeaders) {
  const rawBody = await readJsonWithLimit(request, config.maxRequestBodyBytes);
  const input = validateTimelineRequest(rawBody);

  context.logger.info('timeline.started', {
    hasProjectName: Boolean(input.projectName),
    descriptionLength: input.projectDescription.length,
    requirementCount: input.flatRequirements.length,
    deliverableCount: input.knownDeliverableIds.size,
    hasTechnology: Boolean(input.technologyAnalysis),
  });

  const { timelineAnalysis, providerMeta } = await estimateProjectTimeline({
    projectName: input.projectName,
    projectDescription: input.projectDescription,
    classification: input.classification,
    requirements: input.requirements,
    flatRequirements: input.flatRequirements,
    knownRequirementIds: input.knownRequirementIds,
    ambiguityAnalysis: input.ambiguityAnalysis,
    scopeAnalysis: input.scopeAnalysis,
    knownDeliverableIds: input.knownDeliverableIds,
    knownPhase6DepIds: input.knownPhase6DepIds,
    technologyAnalysis: input.technologyAnalysis,
    env: context.env,
    logger: context.logger,
  });

  return successResponse({ timelineAnalysis }, context, {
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
