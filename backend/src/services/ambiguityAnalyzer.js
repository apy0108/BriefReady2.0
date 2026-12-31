import { getGeminiConfig } from '../config/env.js';
import {
  AMBIGUITY_RESPONSE_SCHEMA,
  flattenRequirements,
  validateAmbiguityOutput,
} from '../validators/ambiguitySchema.js';
import { AMBIGUITY_SYSTEM_INSTRUCTION, buildAmbiguityPrompt } from './ambiguityPrompt.js';
import { generateStructuredJson } from './geminiProvider.js';
import { buildAmbiguitySummary, buildTraceabilityMatrix } from './traceabilityBuilder.js';

const AMBIGUITY_MAX_OUTPUT_TOKENS = 2400;

/**
 * Analyses ambiguities, missing decisions, incomplete requirements, and deterministic traceability.
 * Reuses the shared Gemini provider without duplicating API integration code.
 */
export async function analyzeProjectAmbiguities({
  projectName,
  projectDescription,
  classification = null,
  requirements,
  flatRequirements = null,
  knownRequirementIds = null,
  env,
  logger = null,
  fetchImpl = fetch,
}) {
  const geminiConfig = getGeminiConfig(env);
  const flattened =
    flatRequirements && knownRequirementIds
      ? { items: flatRequirements, idSet: knownRequirementIds }
      : flattenRequirements(requirements);

  const input = buildAmbiguityPrompt({
    projectName,
    projectDescription,
    classification,
    flatRequirements: flattened.items,
  });

  const providerResult = await generateStructuredJson({
    geminiConfig,
    systemInstruction: AMBIGUITY_SYSTEM_INSTRUCTION,
    input,
    schema: AMBIGUITY_RESPONSE_SCHEMA,
    maxOutputTokens: AMBIGUITY_MAX_OUTPUT_TOKENS,
    fetchImpl,
    logger,
  });

  const validated = validateAmbiguityOutput(providerResult.data, flattened.idSet);
  const traceability = buildTraceabilityMatrix(
    projectDescription,
    flattened.items,
    validated.incompleteRequirements
  );
  const summary = buildAmbiguitySummary({
    ...validated,
    traceability,
  });

  return {
    ambiguityAnalysis: {
      ambiguities: validated.ambiguities,
      missingInformation: validated.missingInformation,
      incompleteRequirements: validated.incompleteRequirements,
      traceability,
      summary,
    },
    providerMeta: providerResult.meta,
  };
}
