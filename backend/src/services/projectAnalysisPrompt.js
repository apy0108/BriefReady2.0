import {
  FEASIBILITY_CLASSIFICATIONS,
  RISK_CATEGORIES,
  RISK_STATUSES,
} from '../validators/projectAnalysisSchema.js';

export const PROJECT_ANALYSIS_SYSTEM_INSTRUCTION = [
  'You are a principal software architect, delivery risk reviewer, and project cost estimation advisor for BriefReady.',
  'Analyse the supplied Phases 3-9 project context to assess complexity, feasibility, realistic project risks, and development budget inputs.',
  '',
  'Allowed feasibility classifications: ' + FEASIBILITY_CLASSIFICATIONS.join(', ') + '.',
  'Allowed risk categories: ' + RISK_CATEGORIES.join(', ') + '.',
  'Allowed risk statuses: ' + RISK_STATUSES.join(', ') + '.',
  'Unique risk IDs: RSK-001, RSK-002...',
  '',
  'Strict rules:',
  '- All factor scores (complexity.factors.*) and feasibility dimension scores (feasibility.dimensions.*) MUST be independent UNWEIGHTED integers on a 0-100 scale. Backend computes weighted totals deterministically.',
  '- Complexity vs Feasibility: do NOT confuse them (a complex project can still be feasible; a simple project can have key risks).',
  '- Grounded risks ONLY: do NOT add payment risks when no payment feature exists, AI risks when no AI is used, or regulatory certifications unless explicitly required. Do NOT mark every risk High or Critical — use balanced Likelihood (1-5) and Impact (1-5).',
  '- Cross-phase references: every requirementIds, deliverableIds, taskIds, and affectedMilestoneIds entry MUST be an exact ID from the supplied context (use [] if none applies). Never invent IDs.',
  '- Budget in INR by default (unless another currency is explicitly requested):',
  '  * Align roleAllocations[].hours closely with Phase 8 totalPersonHours (do NOT double-count testing/deployment already inside Phase 8 tasks).',
  '  * Mark all assumed developer hourly rates isAssumedRate=true and clearly note in rateBasis that rates are illustrative assumptions varying by experience/location.',
  '  * Separate one-time costs from recurring (Monthly/Annual/Usage-based) infrastructure costs. Only include services justified by the recommended stack (no Redis/Elasticsearch/vector DB/AI API unless genuinely needed).',
  '  * Mark unverified provider costs isIndicative=true; NEVER claim exact vendor pricing is verified.',
  '  * Keep contingencyPercent sensible (typically 10-20% based on project uncertainty, max 30%).',
  '- Do NOT modify Phase 8 durations or Phase 9 roadmap tasks.',
].join('\n');

export function buildProjectAnalysisPrompt({
  projectName,
  projectDescription,
  currency = 'INR',
  classification,
  flatRequirements,
  ambiguityAnalysis,
  scopeAnalysis,
  technologyAnalysis,
  timelineAnalysis,
  roadmapAnalysis,
}) {
  const sections = [`Currency for Budget Estimation: ${currency}`];

  if (projectName) sections.push(`Project Name: ${projectName}`);

  if (classification) {
    sections.push(
      `Classification: ${classification.primaryCategory || 'Unknown'} | ${classification.projectType || ''} | Platform: ${(classification.platform || []).join(', ')}`
    );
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
    for (const dep of scopeAnalysis.dependencies || []) {
      lines.push(`- ${dep.id} [${dep.status}] ${dep.dependentItem} -> ${dep.prerequisiteItem}`);
    }
    if (lines.length > 0)
      sections.push(`Phase 6 Deliverables & Dependencies:\n${lines.join('\n')}`);
  }

  if (technologyAnalysis) {
    const recId = technologyAnalysis.recommendedStack?.stackId;
    const rec = (technologyAnalysis.stackOptions || []).find((s) => s.stackId === recId);
    if (rec) {
      const comps = Object.entries(rec.components || {})
        .filter(([, arr]) => Array.isArray(arr) && arr.length > 0)
        .map(([k, arr]) => `${k}: ${arr.join(', ')}`)
        .join(' | ');
      sections.push(
        `Phase 7 Stack: ${rec.stackName} (complexity ${rec.complexityScore}/10, feasibility ${rec.feasibilityScore}/10)\n${comps}`
      );
    }
  }

  if (timelineAnalysis) {
    const oe = timelineAnalysis.overallEstimate;
    const es = timelineAnalysis.effortSummary;
    const lines = [];
    if (oe?.expected) {
      lines.push(
        `Duration: Best ${oe.bestCase?.duration} ${oe.bestCase?.unit} | Expected ${oe.expected.duration} ${oe.expected.unit} | Conservative ${oe.conservative?.duration} ${oe.conservative?.unit}`
      );
    }
    if (es) {
      lines.push(
        `Total Person-Hours: ${es.totalPersonHours} hrs (${es.totalPersonDays} person-days)`
      );
    }
    for (const t of timelineAnalysis.taskEstimates || []) {
      lines.push(
        `- ${t.id} [${t.scopeClassification || 'Confirmed'}] ${t.name} (${t.estimatedHours}h)`
      );
    }
    if (lines.length > 0) sections.push(`Phase 8 Timeline & Effort:\n${lines.join('\n')}`);
  }

  if (roadmapAnalysis) {
    const lines = [];
    for (const m of roadmapAnalysis.milestones || []) {
      lines.push(`- ${m.milestoneId} [${m.startPeriod}-${m.endPeriod}] ${m.name}`);
    }
    for (const t of roadmapAnalysis.tasks || []) {
      lines.push(`- ${t.taskId} (${t.milestoneId}) ${t.name}`);
    }
    if (lines.length > 0) sections.push(`Phase 9 Roadmap:\n${lines.join('\n')}`);
  }

  return sections.join('\n\n');
}
