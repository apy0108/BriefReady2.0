import { getGeminiConfig } from '../config/env.js';
import { flattenRequirements } from '../validators/ambiguitySchema.js';
import {
  SUITABILITY_WEIGHTS,
  TECHNOLOGY_RESPONSE_SCHEMA,
  validateTechnologyOutput,
} from '../validators/technologySchema.js';
import { generateStructuredJson } from './geminiProvider.js';
import { buildTechnologyPrompt, TECHNOLOGY_SYSTEM_INSTRUCTION } from './technologyPrompt.js';

const TECHNOLOGY_MAX_OUTPUT_TOKENS = 5500;

export function buildTechnologySummary(validated) {
  const recStack = validated.stackOptions.find(
    (s) => s.stackId === validated.recommendedStack?.stackId
  );
  return {
    stackCount: validated.stackOptions.length,
    requiredTechnologyCount: validated.technologyRecommendations.filter(
      (t) => t.necessity === 'required'
    ).length,
    optionalTechnologyCount: validated.optionalTechnologies.length,
    standardComparisonCount: validated.standardComparison.length,
    advancedComparisonCount: validated.advancedComparison.length,
    recommendedStackId: validated.recommendedStack?.stackId || null,
    recommendedSuitabilityScore: recStack?.technicalSuitabilityScore ?? null,
    weights: SUITABILITY_WEIGHTS,
  };
}

/**
 * Generates technology recommendations, stack options, standard & advanced comparisons,
 * complexity/feasibility/suitability scores, and preferred stack justification.
 */
export async function recommendProjectTechnology({
  projectName,
  projectDescription,
  classification = null,
  requirements = null,
  flatRequirements = null,
  knownRequirementIds = null,
  ambiguityAnalysis = null,
  scopeAnalysis = null,
  env,
  logger = null,
  fetchImpl = fetch,
}) {
  const geminiConfig = getGeminiConfig(env);
  const flattened =
    flatRequirements && knownRequirementIds
      ? { items: flatRequirements, idSet: knownRequirementIds }
      : flattenRequirements(requirements);

  const input = buildTechnologyPrompt({
    projectName,
    projectDescription,
    classification,
    flatRequirements: flattened.items,
    ambiguityAnalysis,
    scopeAnalysis,
  });

  const providerResult = await generateStructuredJson({
    geminiConfig,
    systemInstruction: TECHNOLOGY_SYSTEM_INSTRUCTION,
    input,
    schema: TECHNOLOGY_RESPONSE_SCHEMA,
    maxOutputTokens: TECHNOLOGY_MAX_OUTPUT_TOKENS,
    fetchImpl,
    logger,
  });

  const validated = validateTechnologyOutput(providerResult.data, {
    knownRequirementIds: flattened.idSet,
  });

  return {
    technologyAnalysis: {
      ...validated,
      summary: buildTechnologySummary(validated),
    },
    providerMeta: providerResult.meta,
  };
}
