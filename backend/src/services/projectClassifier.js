import { getGeminiConfig } from '../config/env.js';
import {
  CLASSIFICATION_RESPONSE_SCHEMA,
  PROJECT_CATEGORIES,
  validateClassificationOutput,
} from '../validators/classificationSchema.js';
import { generateStructuredJson } from './geminiProvider.js';

const SYSTEM_INSTRUCTION = [
  'You are a precise software project classifier for BriefReady.',
  'Classify strictly from the user-supplied project name and description.',
  'Allowed categories: ' + PROJECT_CATEGORIES.join(', ') + '.',
  'Scope — classification only (NOT requirement analysis):',
  '- Distinguish between what the user explicitly stated, what can reasonably be classified, and what genuinely prevents classification.',
  '- Do NOT invent features, requirements, architecture, timelines, budgets, or technology stacks.',
  '- Do NOT put missing implementation or requirement details (such as payment gateway choice, delivery logistics, authentication, database, admin panels, backend sync, or hosting) into uncertainties.',
  '- Only include an item in uncertainties when it genuinely affects classifying the primary category, project type, or platform. Return [] when the classification is clear.',
  '- Cite short evidence directly grounded in phrases from the user input.',
  '- Calibrate confidence honestly (do not default to 0.95):',
  '  * 0.80-0.92: Clear software type, purpose, and platform are explicit.',
  '  * 0.55-0.79: Category is reasonable but platform or secondary focus is implied or partially ambiguous.',
  '  * 0.25-0.54: Vague request where category or purpose cannot be determined confidently.',
  '  * 0.00-0.20: Insufficient or non-software input (set primaryCategory to "Other", secondaryCategory to null, platform to ["Unspecified"]).',
  '- Set secondaryCategory to null when no second category clearly applies.',
  '- Keep summary and mainPurpose concise (1-2 short sentences max).',
].join('\n');

export function buildClassificationPrompt({ projectName, projectDescription }) {
  const parts = [];
  if (projectName) {
    parts.push(`Project Name: ${projectName}`);
  }
  parts.push(`Project Description:\n${projectDescription}`);
  return parts.join('\n\n');
}

/**
 * Classifies a project request via the configured Gemini provider and strictly validates output.
 */
export async function classifyProject({
  projectName,
  projectDescription,
  env,
  logger = null,
  fetchImpl = fetch,
}) {
  const geminiConfig = getGeminiConfig(env);
  const input = buildClassificationPrompt({ projectName, projectDescription });

  const providerResult = await generateStructuredJson({
    geminiConfig,
    systemInstruction: SYSTEM_INSTRUCTION,
    input,
    schema: CLASSIFICATION_RESPONSE_SCHEMA,
    maxOutputTokens: 700,
    fetchImpl,
    logger,
  });

  const classification = validateClassificationOutput(providerResult.data);

  return {
    classification,
    providerMeta: providerResult.meta,
  };
}
