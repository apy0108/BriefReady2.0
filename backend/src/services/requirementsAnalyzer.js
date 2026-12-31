import { getGeminiConfig } from '../config/env.js';
import {
  REQUIREMENTS_RESPONSE_SCHEMA,
  validateRequirementsOutput,
} from '../validators/requirementsSchema.js';
import { generateStructuredJson } from './geminiProvider.js';
import { buildRequirementsPrompt, REQUIREMENTS_SYSTEM_INSTRUCTION } from './requirementsPrompt.js';

const REQUIREMENTS_MAX_OUTPUT_TOKENS = 2400;

/**
 * Extracts structured, evidence-grounded project requirements using the shared Gemini provider.
 */
export async function analyzeProjectRequirements({
  projectName,
  projectDescription,
  classification = null,
  env,
  logger = null,
  fetchImpl = fetch,
}) {
  const geminiConfig = getGeminiConfig(env);
  const input = buildRequirementsPrompt({
    projectName,
    projectDescription,
    classification,
  });

  const providerResult = await generateStructuredJson({
    geminiConfig,
    systemInstruction: REQUIREMENTS_SYSTEM_INSTRUCTION,
    input,
    schema: REQUIREMENTS_RESPONSE_SCHEMA,
    maxOutputTokens: REQUIREMENTS_MAX_OUTPUT_TOKENS,
    fetchImpl,
    logger,
  });

  const analysis = validateRequirementsOutput(providerResult.data);

  return {
    analysis,
    providerMeta: providerResult.meta,
  };
}
