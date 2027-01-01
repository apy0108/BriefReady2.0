import { getGeminiConfig } from '../config/env.js';
import { flattenRequirements } from '../validators/ambiguitySchema.js';
import { ROADMAP_RESPONSE_SCHEMA, validateRoadmapOutput } from '../validators/roadmapSchema.js';
import { generateStructuredJson } from './geminiProvider.js';
import { buildRoadmapPrompt, ROADMAP_SYSTEM_INSTRUCTION } from './roadmapPrompt.js';
import { finalizeRoadmapSchedule } from './roadmapScheduler.js';

const ROADMAP_MAX_OUTPUT_TOKENS = 6000;

function collectIds(list) {
  const set = new Set();
  if (!Array.isArray(list)) return set;
  for (const item of list) {
    if (item && typeof item.id === 'string' && item.id.trim()) {
      set.add(item.id.trim());
    }
  }
  return set;
}

/**
 * Generates a dependency-aware development roadmap grounded in Phases 3-8 outputs.
 */
export async function generateProjectRoadmap({
  projectName,
  projectDescription,
  classification = null,
  requirements = null,
  flatRequirements = null,
  knownRequirementIds = null,
  ambiguityAnalysis = null,
  scopeAnalysis = null,
  knownDeliverableIds = null,
  technologyAnalysis = null,
  timelineAnalysis = null,
  knownTimelineTaskIds = null,
  env,
  logger = null,
  fetchImpl = fetch,
}) {
  const geminiConfig = getGeminiConfig(env);
  const flattened =
    flatRequirements && knownRequirementIds
      ? { items: flatRequirements, idSet: knownRequirementIds }
      : flattenRequirements(requirements);

  const deliverableIds = knownDeliverableIds || collectIds(scopeAnalysis?.deliverables);
  const timelineTaskIds = knownTimelineTaskIds || collectIds(timelineAnalysis?.taskEstimates);

  const input = buildRoadmapPrompt({
    projectName,
    projectDescription,
    classification,
    flatRequirements: flattened.items,
    ambiguityAnalysis,
    scopeAnalysis,
    technologyAnalysis,
    timelineAnalysis,
  });

  const providerResult = await generateStructuredJson({
    geminiConfig,
    systemInstruction: ROADMAP_SYSTEM_INSTRUCTION,
    input,
    schema: ROADMAP_RESPONSE_SCHEMA,
    maxOutputTokens: ROADMAP_MAX_OUTPUT_TOKENS,
    fetchImpl,
    logger,
  });

  const validated = validateRoadmapOutput(providerResult.data, {
    knownRequirementIds: flattened.idSet,
    knownDeliverableIds: deliverableIds,
    knownTimelineTaskIds: timelineTaskIds,
  });

  const roadmapAnalysis = finalizeRoadmapSchedule(validated, {
    knownRequirementIds: flattened.idSet,
    knownDeliverableIds: deliverableIds,
    timelineAnalysis,
  });

  return {
    roadmapAnalysis,
    providerMeta: providerResult.meta,
  };
}
