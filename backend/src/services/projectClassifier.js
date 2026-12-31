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
  'Rules:',
  '- Do NOT invent features, requirements, architecture, timelines, budgets, or technology stacks.',
  '- Cite short evidence directly reflecting phrases or intent from the user input.',
  '- If the request is vague, lower confidence appropriately (e.g., 0.25-0.55) and explain missing details in uncertainties.',
  '- If the input does not describe a software project or lacks usable intent, set primaryCategory to "Other", secondaryCategory to null, platform to ["Unspecified"], confidence <= 0.2, and explain the insufficient information in uncertainties.',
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
