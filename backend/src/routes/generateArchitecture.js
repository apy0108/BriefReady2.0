import { generateProjectArchitecture } from '../services/architectureGenerator.js';
import { successResponse } from '../utils/response.js';
import { validateArchitectureRequest } from '../validators/architectureSchema.js';
import { readJsonWithLimit } from '../validators/requestLimits.js';

/**
 * POST /api/generate-architecture
 * Generates a project-specific Mermaid.js architecture diagram for Phase 13 reports.
 * Never logs raw project descriptions or secrets.
 */
export async function handleGenerateArchitecture(request, context, config, corsHeaders) {
  const rawBody = await readJsonWithLimit(request, config.maxRequestBodyBytes);
  const input = validateArchitectureRequest(rawBody);

  context.logger.info('architecture.generation_started', {
    hasProjectName: Boolean(input.projectName),
    descriptionLength: input.projectDescription.length,
    requirementCount: input.flatRequirements.length,
    hasTechnology: Boolean(input.technologyAnalysis),
  });

  const { architecture, providerMeta } = await generateProjectArchitecture({
    projectName: input.projectName,
    projectDescription: input.projectDescription,
    classification: input.classification,
    requirements: input.requirements,
    flatRequirements: input.flatRequirements,
    knownRequirementIds: input.knownRequirementIds,
    scopeAnalysis: input.scopeAnalysis,
    technologyAnalysis: input.technologyAnalysis,
    roadmapAnalysis: input.roadmapAnalysis,
    env: context.env,
    logger: context.logger,
  });

  return successResponse({ architecture }, context, {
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
