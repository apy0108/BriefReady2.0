import { getGeminiConfig } from '../config/env.js';
import { flattenRequirements } from '../validators/ambiguitySchema.js';
import { TIMELINE_RESPONSE_SCHEMA, validateTimelineOutput } from '../validators/timelineSchema.js';
import { generateStructuredJson } from './geminiProvider.js';
import { calculateTimelineMetrics } from './timelineCalculator.js';
import { buildTimelinePrompt, TIMELINE_SYSTEM_INSTRUCTION } from './timelinePrompt.js';

const TIMELINE_MAX_OUTPUT_TOKENS = 5500;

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
 * Generates task-level effort estimates, PERT-calculated totals, duration scenarios,
 * dependency impacts, team scenarios, assumptions, schedule concerns, and confidence.
 */
export async function estimateProjectTimeline({
  projectName,
  projectDescription,
  classification = null,
  requirements = null,
  flatRequirements = null,
  knownRequirementIds = null,
  ambiguityAnalysis = null,
  scopeAnalysis = null,
  knownDeliverableIds = null,
  knownPhase6DepIds = null,
  technologyAnalysis = null,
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
  const phase6DepIds = knownPhase6DepIds || collectIds(scopeAnalysis?.dependencies);

  const input = buildTimelinePrompt({
    projectName,
    projectDescription,
    classification,
    flatRequirements: flattened.items,
    ambiguityAnalysis,
    scopeAnalysis,
    technologyAnalysis,
  });

  const providerResult = await generateStructuredJson({
    geminiConfig,
    systemInstruction: TIMELINE_SYSTEM_INSTRUCTION,
    input,
    schema: TIMELINE_RESPONSE_SCHEMA,
    maxOutputTokens: TIMELINE_MAX_OUTPUT_TOKENS,
    fetchImpl,
    logger,
  });

  const validated = validateTimelineOutput(providerResult.data, {
    knownRequirementIds: flattened.idSet,
    knownDeliverableIds: deliverableIds,
    knownPhase6DepIds: phase6DepIds,
  });

  const timelineAnalysis = calculateTimelineMetrics(validated, {
    projectDescription,
  });

  return {
    timelineAnalysis,
    providerMeta: providerResult.meta,
  };
}
