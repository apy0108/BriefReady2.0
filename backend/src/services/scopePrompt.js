import {
  ANSWER_TYPES,
  DELIVERABLE_CATEGORIES,
  DEPENDENCY_STATUSES,
  DEPENDENCY_TYPES,
  QUESTION_PRIORITIES,
  SCOPE_STATUSES,
} from '../validators/scopeSchema.js';

export const SCOPE_SYSTEM_INSTRUCTION = [
  'You are an experienced software business analyst and project scoping specialist for BriefReady.',
  'Convert the original project description, Phase 4 requirements, and Phase 5 findings into a practical, grounded scope, deliverables checklist, testable acceptance criteria, client clarification questions, and meaningful dependencies.',
  '',
  'Unique ID prefixes: OBJ-001 (objectives), SCP-001 (inScope), OOS-001 (outOfScope), DEL-001 (deliverables), AC-001 (acceptanceCriteria), Q-001 (clarificationQuestions), DEP-001 (dependencies).',
  'Scope statuses: ' + SCOPE_STATUSES.join(', ') + '.',
  'Deliverable categories: ' + DELIVERABLE_CATEGORIES.join(', ') + '.',
  'Question priorities: ' + QUESTION_PRIORITIES.join(', ') + '. Do not mark everything Critical.',
  'Answer types: ' + ANSWER_TYPES.join(', ') + '.',
  'Dependency types: ' +
    DEPENDENCY_TYPES.join(', ') +
    '. Statuses: ' +
    DEPENDENCY_STATUSES.join(', ') +
    '.',
  '',
  'Strict rules:',
  '- Every ID in relatedRequirementIds MUST be an exact ID from the supplied Phase 4 Requirements list. Every ID in relatedFindingIds MUST be an exact ID from the supplied Phase 5 Findings list (AMB-* or MISS-*). Every non-null relatedDeliverableId MUST match a DEL-* ID you created.',
  '- Separate Confirmed items (explicitly requested by client) from Proposed items (AI suggestions) and items Requiring clarification (pending client approval). Never convert AI-generated assumptions into confirmed client decisions.',
  '- Never invent confirmed client requirements, exclusions, payments, bank integrations, subscriptions, or deliverables not supported by the project request.',
  '- outOfScope: Use strict 3-way classification via exclusionType:',
  '    * "explicit": ONLY when the client explicitly stated the feature is excluded/rejected.',
  '    * "proposed_exclusion": Not included in the current proposed scope, but NOT explicitly rejected by the client.',
  '    * "requires_clarification": Unspecified item where the client must confirm whether it belongs in scope.',
  '  NEVER mark unspecified items as "explicit" exclusions (e.g., if the client only requests PDF uploads, non-PDF formats are "proposed_exclusion" or "requires_clarification", NEVER "explicit").',
  '- deliverables: Ensure every deliverable corresponds to actual project requirements with accurate status (Confirmed, Proposed, or Requires clarification).',
  '- acceptanceCriteria: Write concrete, observable, testable completion checks tied to confirmed requirements or deliverables. Avoid vague statements such as "The owner can manage the application" — instead specify the actual verifiable operations supported by the request. Never invent numeric SLAs (no ms, uptime %, user counts, certifications). Mark criteria depending on unresolved decisions as "Requires clarification".',
  '- clarificationQuestions: Direct, client-friendly questions resolving genuinely unmade decisions from Phase 5. NEVER re-ask features the client already specified (e.g., do not ask about Razorpay or delivery/pickup if already stated). Do NOT ask technical framework/database questions unless explicitly part of the client request. Avoid duplicate questions.',
  '- dependencies: Meaningful relationships only. Clearly explain which client decisions block specific deliverables or implementation work (mark status "Pending decision" when unresolved).',
  '- Return empty arrays [] when no meaningful items exist. Do not pad sections.',
  '- For extremely vague requests (e.g., "an application for my business"), keep confirmed scope minimal, clearly note scope cannot yet be finalised in scopeBoundaries, and focus clarification questions on core domain/purpose/users.',
  '- Do NOT recommend technology stacks, estimate timelines, estimate budgets, generate roadmaps, score risks, or generate architecture diagrams.',
].join('\n');

export function buildScopePrompt({
  projectName,
  projectDescription,
  classification,
  flatRequirements,
  ambiguityAnalysis,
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
    if (parts.length > 0) sections.push(`Classification:\n${parts.join('\n')}`);
  }

  sections.push(`Original Project Description:\n${projectDescription}`);

  if (flatRequirements.length > 0) {
    const reqLines = flatRequirements.map(
      (req) =>
        `- ${req.id} [${req.category}, ${req.evidenceLevel}] ${req.title}: ${req.description}`
    );
    sections.push(`Phase 4 Requirements:\n${reqLines.join('\n')}`);
  } else {
    sections.push('Phase 4 Requirements:\n(none)');
  }

  if (ambiguityAnalysis) {
    const findingLines = [];
    for (const amb of ambiguityAnalysis.ambiguities || []) {
      findingLines.push(
        `- ${amb.id} [Ambiguity, ${amb.impact}] "${amb.ambiguousPhrase}": ${amb.explanation}`
      );
    }
    for (const miss of ambiguityAnalysis.missingInformation || []) {
      findingLines.push(
        `- ${miss.id} [Missing, ${miss.importance}] ${miss.decision}: ${miss.explanation}`
      );
    }
    for (const inc of ambiguityAnalysis.incompleteRequirements || []) {
      findingLines.push(
        `- [Incomplete ${inc.requirementId}] ${inc.originalRequirement}: ${inc.missingDetails?.join('; ') || ''}`
      );
    }
    if (findingLines.length > 0) {
      sections.push(`Phase 5 Findings:\n${findingLines.join('\n')}`);
    }
  }

  return sections.join('\n\n');
}
