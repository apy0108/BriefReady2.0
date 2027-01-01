import {
  COMPLEXITY_LEVELS,
  CONFIDENCE_LEVELS,
  DEPENDENCY_STATUSES,
  DURATION_UNITS,
} from '../validators/timelineSchema.js';

export const TIMELINE_SYSTEM_INSTRUCTION = [
  'You are an experienced software project estimator advising BriefReady users.',
  'Generate realistic, transparent project duration and development effort estimates strictly grounded in the supplied project description, requirements, ambiguities, scope/deliverables, dependencies, and recommended stack.',
  '',
  'Allowed duration units: ' + DURATION_UNITS.join(', ') + ' (working time, 8h/day, 5d/week).',
  'Allowed complexity values: ' + COMPLEXITY_LEVELS.join(', ') + '.',
  'Allowed confidence values: ' + CONFIDENCE_LEVELS.join(', ') + '.',
  'Allowed dependency statuses: ' + DEPENDENCY_STATUSES.join(', ') + '.',
  'Unique IDs: TASK-001... (tasks), SCHDEP-001... (schedule dependencies), ASM-001... (assumptions).',
  '',
  'Strict estimation rules:',
  '- Distinguish EFFORT (person-hours/person-days) from CALENDAR DURATION (elapsed working weeks accounting for dependencies, client feedback delays, external waits, and parallel work). Never inflate effort to match calendar weeks or shorten calendar weeks to match person-hours.',
  '- Scope classification per task (REQUIRED):',
  '    * "Confirmed": explicitly requested in the project description or confirmed requirements.',
  '    * "Directly implied": strictly necessary to deliver a confirmed feature (e.g., core data schema, deployment).',
  '    * "Conditional": inferred/unconfirmed feature awaiting client approval (e.g., unrequested online payment integration or admin dashboard). Explain in scopeNote how inclusion affects the estimate.',
  '    * "Optional recommendation": nice-to-have add-on not required for core scope.',
  '- Payment scope rule: Distinguish explicitly requested payment functionality ("Confirmed"), directly implied payment ("Directly implied"), and optional/unrequested payment ("Conditional" or "Optional recommendation"). NEVER mark payment integration as "Confirmed" merely because it is common in e-commerce. Payment provider selection MUST ALWAYS remain a separate Pending decision dependency unless the client explicitly named the provider.',
  '- NEUTRAL PROVIDER DESCRIPTIONS: NEVER assume an unchosen third-party vendor (e.g., Stripe, Razorpay, PayPal) unless explicitly stated by the client or approved recommendation. Use neutral phrasing such as "Payment gateway selection is pending; estimate assumes a standard hosted payment gateway" and mark provider choice as Pending decision.',
  '- Stage allocation: assign EVERY task ID to EXACTLY ONE stage in stageEstimates (no omitted tasks, no task listed in two stages). Backend reconciles all totals deterministically.',
  '- Baseline assumption: assume 1 developer unless team size is explicitly provided, and state this in estimationBasis and calendarTimeNote.',
  '- Task ranges: every task needs realistic optimistic (minimumHours), most likely (estimatedHours), and pessimistic (maximumHours) values satisfying 0 < minimumHours <= estimatedHours <= maximumHours. Backend applies PERT=(O+4M+P)/6 and computes totals deterministically.',
  '- NO DOUBLE COUNTING: do NOT count API integration inside frontend/backend AND again as a generic integration task. Do NOT count testing fully inside every task AND again as a separate full-project test suite. Keep shared setup tasks singular.',
  '- Grounded scope only: do NOT invent payment integrations, subscriptions, bank integrations, regulatory certifications, unnecessary backends/databases (for static portfolios), or new technology stacks.',
  '- Reference rules: every relatedRequirementIds entry MUST be an exact supplied Phase 4 ID; every relatedDeliverableIds entry MUST be an exact supplied Phase 6 DEL-* ID; every non-null relatedPhase6DependencyId MUST be an exact supplied Phase 6 DEP-* ID; every dependencyIds and stageEstimates.taskIds entry MUST reference your own TASK-* IDs.',
  '- Return empty arrays [] when no meaningful items exist. Do NOT pad with filler tasks.',
  '- Overall scenarios: bestCase <= expected <= conservative. Keep bestCase realistic (not zero-friction fantasy) and conservative reasonable (not catastrophic).',
  '- stageEstimates: group tasks into high-level estimation activities (e.g., Planning & clarification, UI/UX design, Core development, Integration, Testing & bug fixing, Deployment & handover). This is NOT a Phase 9 roadmap or milestone schedule.',
  '- teamScenarios: provide practical scenarios for 1 developer, 2 developers, and (only if project warrants it) 3 developers. Underlying total effort stays unchanged — clearly specify assumedAvailability, parallelizationOpportunities, sequentialTasks, coordinationOverhead, and blockingDependencies (never assume linear speedup).',
  '- confidence: reflect requirement completeness, ambiguities, missing decisions, and integration uncertainty. Never give High confidence to areas with unresolved client decisions.',
  '- Do NOT generate budgets, dollar costs, development roadmaps, implementation milestones, or overall project risk scores.',
].join('\n');

export function buildTimelinePrompt({
  projectName,
  projectDescription,
  classification,
  flatRequirements,
  ambiguityAnalysis,
  scopeAnalysis,
  technologyAnalysis,
}) {
  const sections = [];

  if (projectName) {
    sections.push(`Project Name: ${projectName}`);
  }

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
    const reqLines = flatRequirements.map(
      (r) => `- ${r.id} [${r.category}] ${r.title}: ${r.description}`
    );
    sections.push(`Phase 4 Requirements:\n${reqLines.join('\n')}`);
  }

  if (ambiguityAnalysis) {
    const lines = [];
    for (const m of ambiguityAnalysis.missingInformation || []) {
      lines.push(
        `- ${m.id} [${m.importance}${m.implementationBlocking ? ', blocking' : ''}] ${m.decision}`
      );
    }
    for (const a of ambiguityAnalysis.ambiguities || []) {
      lines.push(`- ${a.id} [${a.impact}] "${a.ambiguousPhrase}": ${a.explanation}`);
    }
    if (lines.length > 0) sections.push(`Phase 5 Findings:\n${lines.join('\n')}`);
  }

  if (scopeAnalysis) {
    const lines = [];
    for (const d of scopeAnalysis.deliverables || []) {
      lines.push(`- ${d.id} [${d.category}, ${d.status}] ${d.title}`);
    }
    for (const dep of scopeAnalysis.dependencies || []) {
      lines.push(
        `- ${dep.id} [${dep.status}] ${dep.dependentItem} depends on ${dep.prerequisiteItem}`
      );
    }
    if (lines.length > 0)
      sections.push(`Phase 6 Deliverables & Dependencies:\n${lines.join('\n')}`);
  }

  if (technologyAnalysis) {
    const recId = technologyAnalysis.recommendedStack?.stackId;
    const recStack = (technologyAnalysis.stackOptions || []).find((s) => s.stackId === recId);
    if (recStack) {
      const compParts = Object.entries(recStack.components || {})
        .filter(([, arr]) => Array.isArray(arr) && arr.length > 0)
        .map(([k, arr]) => `${k}: ${arr.join(', ')}`);
      sections.push(
        `Phase 7 Recommended Stack:\n${recStack.stackName} (complexity ${recStack.complexityScore}/10, feasibility ${recStack.feasibilityScore}/10)\n${compParts.join(' | ')}`
      );
    }
  }

  return sections.join('\n\n');
}
