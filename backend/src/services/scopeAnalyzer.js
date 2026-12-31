import { getGeminiConfig } from '../config/env.js';
import { flattenRequirements } from '../validators/ambiguitySchema.js';
import { SCOPE_RESPONSE_SCHEMA, validateScopeOutput } from '../validators/scopeSchema.js';
import { generateStructuredJson } from './geminiProvider.js';
import { buildScopePrompt, SCOPE_SYSTEM_INSTRUCTION } from './scopePrompt.js';

const SCOPE_MAX_OUTPUT_TOKENS = 4000;

export function buildScopeSummary(validated) {
  return {
    objectiveCount: validated.projectObjectives.length,
    inScopeCount: validated.inScope.length,
    outOfScopeCount: validated.outOfScope.length,
    deliverableCount: validated.deliverables.length,
    acceptanceCriteriaCount: validated.acceptanceCriteria.length,
    clarificationQuestionCount: validated.clarificationQuestions.length,
    dependencyCount: validated.dependencies.length,
  };
}

/**
 * Generates structured project scope, deliverables, acceptance criteria, clarification questions,
 * and dependencies using the shared Gemini provider.
 */
export async function analyzeProjectScope({
  projectName,
  projectDescription,
  classification = null,
  requirements,
  flatRequirements = null,
  knownRequirementIds = null,
  ambiguityAnalysis = null,
  knownFindingIds = null,
  env,
  logger = null,
  fetchImpl = fetch,
}) {
  const geminiConfig = getGeminiConfig(env);
  const flattened =
    flatRequirements && knownRequirementIds
      ? { items: flatRequirements, idSet: knownRequirementIds }
      : flattenRequirements(requirements);

  const findingIds = knownFindingIds || new Set();
  if (!knownFindingIds && ambiguityAnalysis) {
    for (const key of ['ambiguities', 'missingInformation']) {
      for (const item of ambiguityAnalysis[key] || []) {
        if (item?.id) findingIds.add(item.id.trim());
      }
    }
  }

  const input = buildScopePrompt({
    projectName,
    projectDescription,
    classification,
    flatRequirements: flattened.items,
    ambiguityAnalysis,
  });

  const providerResult = await generateStructuredJson({
    geminiConfig,
    systemInstruction: SCOPE_SYSTEM_INSTRUCTION,
    input,
    schema: SCOPE_RESPONSE_SCHEMA,
    maxOutputTokens: SCOPE_MAX_OUTPUT_TOKENS,
    fetchImpl,
    logger,
  });

  const validated = validateScopeOutput(providerResult.data, {
    knownRequirementIds: flattened.idSet,
    knownFindingIds: findingIds,
  });

  return {
    scopeAnalysis: {
      ...validated,
      summary: buildScopeSummary(validated),
    },
    providerMeta: providerResult.meta,
  };
}
