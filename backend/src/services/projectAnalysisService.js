import { getGeminiConfig } from '../config/env.js';
import { flattenRequirements } from '../validators/ambiguitySchema.js';
import {
  PROJECT_ANALYSIS_RESPONSE_SCHEMA,
  validateProjectAnalysisOutput,
} from '../validators/projectAnalysisSchema.js';
import { generateStructuredJson } from './geminiProvider.js';
import { calculateProjectAnalysis } from './projectAnalysisCalculator.js';
import {
  buildProjectAnalysisPrompt,
  PROJECT_ANALYSIS_SYSTEM_INSTRUCTION,
} from './projectAnalysisPrompt.js';

const PROJECT_ANALYSIS_MAX_OUTPUT_TOKENS = 6500;

function collectIds(list, key = 'id') {
  const set = new Set();
  if (!Array.isArray(list)) return set;
  for (const item of list) {
    if (item && typeof item[key] === 'string' && item[key].trim()) {
      set.add(item[key].trim());
    }
  }
  return set;
}

/**
 * Generates Phase 10 complexity, feasibility, risk register/matrix, and INR budget analysis.
 */
export async function analyzeProjectComprehensive({
  projectName,
  projectDescription,
  currency = 'INR',
  classification = null,
  requirements = null,
  flatRequirements = null,
  knownRequirementIds = null,
  ambiguityAnalysis = null,
  scopeAnalysis = null,
  knownDeliverableIds = null,
  technologyAnalysis = null,
  timelineAnalysis = null,
  roadmapAnalysis = null,
  knownMilestoneIds = null,
  knownTaskIds = null,
  env,
  logger = null,
  fetchImpl = fetch,
}) {
  const geminiConfig = getGeminiConfig(env);
  const flattened =
    flatRequirements && knownRequirementIds
      ? { items: flatRequirements, idSet: knownRequirementIds }
      : flattenRequirements(requirements);

  const deliverableIds = knownDeliverableIds || collectIds(scopeAnalysis?.deliverables, 'id');
  const milestoneIds = knownMilestoneIds || collectIds(roadmapAnalysis?.milestones, 'milestoneId');
  const taskIds =
    knownTaskIds ||
    new Set([
      ...collectIds(timelineAnalysis?.taskEstimates, 'id'),
      ...collectIds(roadmapAnalysis?.tasks, 'taskId'),
    ]);

  const input = buildProjectAnalysisPrompt({
    projectName,
    projectDescription,
    currency,
    classification,
    flatRequirements: flattened.items,
    ambiguityAnalysis,
    scopeAnalysis,
    technologyAnalysis,
    timelineAnalysis,
    roadmapAnalysis,
  });

  const providerResult = await generateStructuredJson({
    geminiConfig,
    systemInstruction: PROJECT_ANALYSIS_SYSTEM_INSTRUCTION,
    input,
    schema: PROJECT_ANALYSIS_RESPONSE_SCHEMA,
    maxOutputTokens: PROJECT_ANALYSIS_MAX_OUTPUT_TOKENS,
    fetchImpl,
    logger,
  });

  const validated = validateProjectAnalysisOutput(providerResult.data, {
    knownRequirementIds: flattened.idSet,
    knownDeliverableIds: deliverableIds,
    knownMilestoneIds: milestoneIds,
    knownTaskIds: taskIds,
  });

  const projectAnalysis = calculateProjectAnalysis(validated, {
    timelineAnalysis,
    currencyOverride: currency,
  });

  return {
    projectAnalysis,
    providerMeta: providerResult.meta,
  };
}
