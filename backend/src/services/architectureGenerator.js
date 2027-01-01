import { getGeminiConfig } from '../config/env.js';
import { flattenRequirements } from '../validators/ambiguitySchema.js';
import {
  ARCHITECTURE_GEMINI_SCHEMA,
  validateArchitectureOutput,
} from '../validators/architectureSchema.js';
import { ARCHITECTURE_SYSTEM_INSTRUCTION, buildArchitecturePrompt } from './architecturePrompt.js';
import { generateStructuredJson } from './geminiProvider.js';

const ARCHITECTURE_MAX_OUTPUT_TOKENS = 2200;

/**
 * Generates a project-specific Mermaid.js architecture diagram reusing the shared Gemini provider.
 * Uses structured graph JSON (`nodes` + `edges`) compiled deterministically to valid Mermaid 13
 * so unescaped quotes inside raw Mermaid strings can never truncate output.
 */
export async function generateProjectArchitecture({
  projectName,
  projectDescription,
  classification = null,
  requirements = null,
  flatRequirements = null,
  knownRequirementIds = null,
  scopeAnalysis = null,
  technologyAnalysis = null,
  roadmapAnalysis = null,
  env,
  logger = null,
  fetchImpl = fetch,
}) {
  const geminiConfig = getGeminiConfig(env);
  const flattened =
    flatRequirements && knownRequirementIds
      ? { items: flatRequirements, idSet: knownRequirementIds }
      : flattenRequirements(requirements);

  const input = buildArchitecturePrompt({
    projectName,
    projectDescription,
    classification,
    flatRequirements: flattened.items,
    scopeAnalysis,
    technologyAnalysis,
    roadmapAnalysis,
  });

  const providerResult = await generateStructuredJson({
    geminiConfig,
    systemInstruction: ARCHITECTURE_SYSTEM_INSTRUCTION,
    input,
    schema: ARCHITECTURE_GEMINI_SCHEMA,
    maxOutputTokens: ARCHITECTURE_MAX_OUTPUT_TOKENS,
    fetchImpl,
    logger,
  });

  const architecture = validateArchitectureOutput(providerResult.data, {
    knownRequirementIds: flattened.idSet,
  });

  return {
    architecture: {
      ...architecture,
      generatedAt: new Date().toISOString(),
    },
    providerMeta: providerResult.meta,
  };
}
