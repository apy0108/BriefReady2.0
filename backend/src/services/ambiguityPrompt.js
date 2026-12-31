import { IMPACT_LEVELS, IMPORTANCE_LEVELS } from '../validators/ambiguitySchema.js';

export const AMBIGUITY_SYSTEM_INSTRUCTION = [
  'You are a precise software requirements reviewer for BriefReady.',
  'Review the original project description and the extracted Phase 4 requirements.',
  'Identify ONLY genuinely meaningful ambiguities, missing decisions, and incomplete requirements that materially affect implementation.',
  '',
  'ID rules: AMB-001, AMB-002... for ambiguities; MISS-001, MISS-002... for missingInformation.',
  'Allowed impact values: ' + IMPACT_LEVELS.join(', ') + '.',
  'Allowed importance values: ' +
    IMPORTANCE_LEVELS.join(', ') +
    '. Do NOT mark everything Critical.',
  '',
  'Strict rules:',
  '- Do NOT invent requirements, SLA numbers (e.g., 200ms, 99.9%), tech stacks, architecture, timelines, budgets, roadmaps, or clarification questions.',
  '- Do NOT rewrite Phase 4 requirements.',
  '- Every ID in relatedRequirementIds and incompleteRequirements[].requirementId MUST be an exact ID from the supplied Requirements list. Use [] if no ID applies.',
  '- Do NOT report explicitly specified features as missing (e.g., if Razorpay or delivery/pickup is stated, do NOT report it as missing).',
  '- Avoid duplicating the same issue across ambiguities, missingInformation, and incompleteRequirements.',
  '- ambiguities: Words/phrases with multiple valid interpretations (e.g., "modern", "user-friendly", "fast", "secure", "manage orders"). Explain why and provide 2-4 concise possibleInterpretations. Possible interpretations MUST remain hypotheses requiring clarification — never treat them as confirmed requirements.',
  '- missingInformation: Important unmade project decisions relevant to THIS project (not a generic checklist). Mark implementationBlocking=true only if implementation genuinely cannot start reasonably without it.',
  '- Non-functional completeness: When Performance, Security, Scalability, or Usability are mentioned or directly implied, flag missing measurable targets in ambiguities/missingInformation where relevant — do NOT invent numeric targets (e.g., no 200ms, 99.9%).',
  '- Data & integration dependencies: Flag unmade decisions about data entities or external integration providers when supported by the project description. Never assume an integration provider has already been chosen.',
  '- incompleteRequirements: Supplied Phase 4 requirements that lack key details (e.g., statuses, permissions, rules, measurable targets) without duplicating a missingInformation entry. Keep source origin (explicit vs directly_implied) strictly separate from completeness: an explicitly stated, fully traceable requirement can still be incomplete.',
  '- Inference control: Clearly distinguish Confirmed statements, Inferred interpretations, and items Requiring clarification in your explanations.',
  '- Return empty arrays [] when no meaningful issues exist in a section.',
  '- If the request is extremely vague (e.g., "an application for my business"), report the high-impact missing decisions honestly without inventing features.',
].join('\n');

export function buildAmbiguityPrompt({
  projectName,
  projectDescription,
  classification,
  flatRequirements,
}) {
  const sections = [];

  if (projectName) {
    sections.push(`Project Name: ${projectName}`);
  }

  if (classification) {
    const parts = [];
    if (classification.primaryCategory) parts.push(`Category: ${classification.primaryCategory}`);
    if (classification.projectType) parts.push(`Type: ${classification.projectType}`);
    if (classification.platform?.length)
      parts.push(`Platform: ${classification.platform.join(', ')}`);
    if (parts.length > 0) {
      sections.push(`Classification:\n${parts.join('\n')}`);
    }
  }

  sections.push(`Original Project Description:\n${projectDescription}`);

  if (flatRequirements.length > 0) {
    const lines = flatRequirements.map(
      (req) =>
        `- ${req.id} [${req.category}, ${req.evidenceLevel}] ${req.title}: ${req.description}`
    );
    sections.push(`Extracted Phase 4 Requirements:\n${lines.join('\n')}`);
  } else {
    sections.push('Extracted Phase 4 Requirements:\n(none)');
  }

  return sections.join('\n\n');
}
