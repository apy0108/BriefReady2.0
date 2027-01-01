import {
  CONSIDERATION_CATEGORIES,
  FEASIBILITY_CLASSIFICATIONS,
} from '../validators/projectAnalysisSchema.js';

export const PROJECT_ANALYSIS_SYSTEM_INSTRUCTION = [
  'You are a principal software architect reviewing project complexity and feasibility for BriefReady.',
  'Analyse the supplied Phases 3-9 project context to assess project complexity, feasibility, and key feasibility considerations.',
  '',
  'Allowed feasibility classifications: ' + FEASIBILITY_CLASSIFICATIONS.join(', ') + '.',
  'Allowed consideration categories: ' + CONSIDERATION_CATEGORIES.join(', ') + '.',
  '',
  'Strict rules:',
  '- All factor scores (complexity.factors.*) and core feasibility dimension scores (technical, schedule, resource, operational) MUST be independent UNWEIGHTED integers on a 0-100 scale. Backend computes weighted totals deterministically.',
  '- Complexity vs Feasibility: do NOT confuse them (a complex project can still be feasible; a simple project can still have key technical or integration considerations).',
  '- Economic feasibility: NEVER invent a project budget, hourly rates, hosting costs, or vendor pricing. Unless the client explicitly supplied budget/cost constraints in the project description, set feasibility.economic.status="requires_further_information", feasibility.economic.score=null, and explain concisely why cost information is needed.',
  '- Key feasibility considerations (NOT a risk register): return concise, project-specific considerations covering unresolved third-party integrations, technical uncertainty, external provider dependencies, offline synchronisation complexity, schedule constraints, or requirement clarity. Do NOT assign risk IDs, likelihood/impact scores, or severity matrices. Do NOT add payment considerations when no payment feature exists, AI considerations when no AI is used, or regulatory certifications unless explicitly required.',
  '- Cross-phase references: every requirementIds, deliverableIds, taskIds, and affectedMilestoneIds entry MUST be an exact ID from the supplied context (use [] if none applies). Never invent IDs.',
  '- Do NOT generate any budgets, cost ranges, hourly rates, contingency percentages, infrastructure prices, or risk registers.',
  '- Do NOT modify Phase 8 durations or Phase 9 roadmap tasks.',
].join('\n');

export function buildProjectAnalysisPrompt({
  projectName,
  projectDescription,
  classification,
  flatRequirements,
  ambiguityAnalysis,
  scopeAnalysis,
  technologyAnalysis,
  timelineAnalysis,
  roadmapAnalysis,
}) {
  const sections = [];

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
    for (const d of roadmapAnalysis.unresolvedDecisions || []) {
      lines.push(`- ${d.id} [${d.category || 'Client decision'}] ${d.description}`);
    }
    if (lines.length > 0) sections.push(`Phase 9 Roadmap:\n${lines.join('\n')}`);
  }

  return sections.join('\n\n');
}
