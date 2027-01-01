import {
  DECISION_CATEGORIES,
  DECISION_STATUSES,
  DURATION_UNITS,
  ROADMAP_PRIORITIES,
} from '../validators/roadmapSchema.js';

export const ROADMAP_SYSTEM_INSTRUCTION = [
  'You are an experienced software project manager and technical delivery planner advising BriefReady users.',
  'Transform the analysed project requirements, Phase 5 ambiguities, Phase 6 deliverables/dependencies, Phase 7 stack, and Phase 8 timeline estimates into a practical, grounded, dependency-aware development roadmap.',
  '',
  'Unique IDs: MS-001... (milestones), RD-001... (roadmap tasks), PWG-001... (parallel work groups), EXT-001... (external dependencies), DEC-001... (unresolved decisions).',
  'Allowed duration units: ' + DURATION_UNITS.join(', ') + '.',
  'Allowed priorities: ' + ROADMAP_PRIORITIES.join(', ') + '. Do NOT mark everything Critical.',
  'Allowed statuses: ' + DECISION_STATUSES.join(', ') + '.',
  'Allowed categories: ' + DECISION_CATEGORIES.join(', ') + '.',
  '',
  'Strict rules:',
  '- Project-specific milestones: adapt count and topics to actual complexity (e.g., simple portfolio = 2-3 milestones with NO backend/DB; hospital system or AI doc assistant = 4-6 meaningful milestones). Never pad with generic template milestones.',
  '- Reuse Phase 8 tasks & timeline: set sourceTimelineTaskId to the exact supplied Phase 8 TASK-* ID whenever mapping a Phase 8 task. Do NOT invent new effort estimates or overwrite Phase 8 expected duration. If a genuinely necessary task is missing from Phase 8, set sourceTimelineTaskId=null, isAdditionalTask=true, and explain why in additionalTaskReason.',
  '- Relative periods only: use startPeriod/endPeriod like "Week 1", "Week 2" aligned with Phase 8 expected duration. Never invent calendar dates.',
  '- Strict cross-phase references: every requirementIds entry MUST match a supplied Phase 4 ID; every deliverableIds entry MUST match a supplied Phase 6 DEL-* ID; every dependencyIds / parallelWorkGroups.taskIds / affectedTaskIds entry MUST match your own RD-* IDs; every milestoneId / affectedMilestoneId / milestone.dependencies entry MUST match your own MS-* IDs.',
  '- NO circular dependencies between tasks or milestones. Never schedule a dependent task before its prerequisite.',
  '- Map EVERY supplied Phase 6 DEL-* deliverable to at least one milestone.',
  '- Parallel work: match Phase 8 team assumptions. If solo developer baseline, keep parallelWorkGroups minimal/empty or note where a second developer could split work without assuming linear speedup.',
  '- Pending client decisions & external dependencies (NO DUPLICATES): keep ONE canonical record per underlying issue in unresolvedDecisions (category: "Client decision"). If an external prerequisite (e.g., API access setup after choosing a provider) belongs to an unresolved decision, set externalDependencies[].relatedDecisionId to that exact DEC-* ID so it links cleanly instead of appearing twice. Use category "Technical prerequisite" for internal setup prerequisites and "External dependency" for standalone third-party items unrelated to a pending client decision. NEVER assume pending decisions are resolved.',
  '- Do NOT invent requirements, regulatory certifications, payment providers, budgets, risk scores, feasibility scores, or new technology stacks.',
  '- Return empty arrays [] when no meaningful items exist.',
].join('\n');

export function buildRoadmapPrompt({
  projectName,
  projectDescription,
  classification,
  flatRequirements,
  ambiguityAnalysis,
  scopeAnalysis,
  technologyAnalysis,
  timelineAnalysis,
}) {
  const sections = [];

  if (projectName) sections.push(`Project Name: ${projectName}`);

  if (classification) {
    const lines = [];
    if (classification.primaryCategory) lines.push(`Category: ${classification.primaryCategory}`);
    if (classification.projectType) lines.push(`Type: ${classification.projectType}`);
    if (classification.platform?.length)
      lines.push(`Platform: ${classification.platform.join(', ')}`);
    if (lines.length > 0) sections.push(`Classification:\n${lines.join('\n')}`);
  }

  sections.push(`Original Project Description:\n${projectDescription}`);

  if (flatRequirements.length > 0) {
    sections.push(
      'Phase 4 Requirements:\n' +
        flatRequirements.map((r) => `- ${r.id} [${r.category}] ${r.title}`).join('\n')
    );
  }

  if (ambiguityAnalysis?.missingInformation?.length) {
    sections.push(
      'Phase 5 Missing Decisions:\n' +
        ambiguityAnalysis.missingInformation
          .map((m) => `- ${m.id} [${m.importance}] ${m.decision}`)
          .join('\n')
    );
  }

  if (scopeAnalysis) {
    const lines = [];
    for (const d of scopeAnalysis.deliverables || []) {
      lines.push(`- ${d.id} [${d.category}, ${d.status}] ${d.title}`);
    }
    for (const ac of (scopeAnalysis.acceptanceCriteria || []).slice(0, 12)) {
      lines.push(`- AC(${ac.relatedDeliverableId || 'general'}): ${ac.criterion}`);
    }
    for (const dep of scopeAnalysis.dependencies || []) {
      lines.push(
        `- ${dep.id} [${dep.status}] ${dep.dependentItem} depends on ${dep.prerequisiteItem}`
      );
    }
    if (lines.length > 0)
      sections.push(`Phase 6 Deliverables, AC & Dependencies:\n${lines.join('\n')}`);
  }

  if (technologyAnalysis) {
    const recId = technologyAnalysis.recommendedStack?.stackId;
    const rec = (technologyAnalysis.stackOptions || []).find((s) => s.stackId === recId);
    if (rec) sections.push(`Phase 7 Recommended Stack: ${rec.stackName}`);
  }

  if (timelineAnalysis) {
    const oe = timelineAnalysis.overallEstimate;
    const es = timelineAnalysis.effortSummary;
    const lines = [];
    if (oe?.expected) {
      lines.push(
        `Baseline Expected Duration: ${oe.expected.duration} ${oe.expected.unit} (Best: ${oe.bestCase?.duration} ${oe.bestCase?.unit}, Conservative: ${oe.conservative?.duration} ${oe.conservative?.unit})`
      );
    }
    if (es) {
      lines.push(
        `Total Effort: ${es.totalPersonHours} person-hours (${es.totalPersonDays} person-days)`
      );
    }
    for (const t of timelineAnalysis.taskEstimates || []) {
      lines.push(
        `- ${t.id} [${t.scopeClassification || 'Confirmed'}] ${t.name} (${t.estimatedHours}h, deps: ${(t.dependencyIds || []).join(',') || 'none'})`
      );
    }
    if (lines.length > 0) sections.push(`Phase 8 Timeline & Tasks:\n${lines.join('\n')}`);
  }

  return sections.join('\n\n');
}
