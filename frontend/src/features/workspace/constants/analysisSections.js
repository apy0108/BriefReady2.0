/**
 * Central, data-driven registry for BriefReady's unified analysis workspace.
 * Future phases can add sections by appending entries here without redesigning navigation.
 */

export const WORKFLOW_STAGES = Object.freeze([
  'classification',
  'requirements',
  'ambiguities',
  'scope',
  'technology',
  'timeline',
  'roadmap',
  'projectAnalysis',
]);

export const STAGE_LABELS = Object.freeze({
  classification: 'Project Classification',
  requirements: 'Requirement Analysis',
  ambiguities: 'Ambiguity Analysis',
  scope: 'Project Scope & Deliverables',
  technology: 'Technology Recommendations',
  timeline: 'Timeline & Effort Estimation',
  roadmap: 'Development Roadmap',
  projectAnalysis: 'Risk, Feasibility & Budget',
});

export const STAGE_DEPENDENCIES = Object.freeze({
  classification: [],
  requirements: ['classification'],
  ambiguities: ['requirements'],
  scope: ['requirements', 'ambiguities'],
  technology: ['requirements', 'scope'],
  timeline: ['scope', 'technology'],
  roadmap: ['scope', 'timeline'],
  projectAnalysis: ['timeline', 'roadmap'],
});

export const ANALYSIS_SECTIONS = Object.freeze([
  {
    id: 'classification',
    label: 'Project Classification',
    shortLabel: 'Classification',
    route: '/workspace/classification',
    phase: 3,
    stageKey: 'classification',
    dependsOn: [],
    implemented: true,
    viewMode: 'classification',
  },
  {
    id: 'requirements',
    label: 'Project Requirements',
    shortLabel: 'Requirements',
    route: '/workspace/requirements',
    phase: 4,
    stageKey: 'requirements',
    dependsOn: ['classification'],
    implemented: true,
    viewMode: 'requirements',
  },
  {
    id: 'ambiguities',
    label: 'Ambiguities',
    shortLabel: 'Ambiguities',
    route: '/workspace/ambiguities',
    phase: 5,
    stageKey: 'ambiguities',
    dependsOn: ['requirements'],
    implemented: true,
    viewMode: 'ambiguities',
  },
  {
    id: 'scope',
    label: 'Project Scope & Deliverables',
    shortLabel: 'Scope & Deliverables',
    route: '/workspace/scope',
    phase: 6,
    stageKey: 'scope',
    dependsOn: ['requirements', 'ambiguities'],
    implemented: true,
    viewMode: 'scope',
  },
  {
    id: 'questions',
    label: 'Client Questions & Dependencies',
    shortLabel: 'Questions & Dependencies',
    route: '/workspace/questions',
    phase: 6,
    stageKey: 'scope',
    dependsOn: ['requirements', 'ambiguities'],
    implemented: true,
    viewMode: 'questions',
  },
  {
    id: 'technology',
    label: 'Technology Recommendations',
    shortLabel: 'Technology',
    route: '/workspace/technology',
    phase: 7,
    stageKey: 'technology',
    dependsOn: ['requirements', 'scope'],
    implemented: true,
    viewMode: 'technology',
  },
  {
    id: 'timeline',
    label: 'Timeline & Effort Estimation',
    shortLabel: 'Timeline & Effort',
    route: '/workspace/timeline',
    phase: 8,
    stageKey: 'timeline',
    dependsOn: ['scope', 'technology'],
    implemented: true,
    viewMode: 'timeline',
  },
  {
    id: 'roadmap',
    label: 'Development Roadmap',
    shortLabel: 'Roadmap',
    route: '/workspace/roadmap',
    phase: 9,
    stageKey: 'roadmap',
    dependsOn: ['scope', 'timeline'],
    implemented: true,
    viewMode: 'roadmap',
  },
  {
    id: 'project-analysis',
    label: 'Risk, Feasibility & Budget',
    shortLabel: 'Risk & Budget',
    route: '/workspace/project-analysis',
    phase: 10,
    stageKey: 'projectAnalysis',
    dependsOn: ['timeline', 'roadmap'],
    implemented: true,
    viewMode: 'project-analysis',
  },
]);

/**
 * Planned sections reserved for future phases.
 * Kept separate from active navigation so unfinished features are never exposed as functional.
 */
export const FUTURE_ANALYSIS_SECTIONS = Object.freeze([
  {
    id: 'pdf',
    label: 'PDF Document Analysis',
    route: '/workspace/pdf',
    phase: 11,
    stageKey: 'pdf',
    dependsOn: [],
    implemented: false,
  },
  {
    id: 'report',
    label: 'Final Project Report',
    route: '/workspace/report',
    phase: 13,
    stageKey: 'report',
    dependsOn: ['classification', 'requirements', 'ambiguities', 'scope', 'technology'],
    implemented: false,
  },
]);

export function getSectionById(sectionId) {
  return ANALYSIS_SECTIONS.find((section) => section.id === sectionId) || null;
}

export function getSectionByRoute(pathname) {
  const normalized = String(pathname || '').replace(/\/+$/, '');
  return ANALYSIS_SECTIONS.find((section) => section.route === normalized) || null;
}

export function getNextSection(sectionId) {
  const idx = ANALYSIS_SECTIONS.findIndex((section) => section.id === sectionId);
  if (idx === -1 || idx + 1 >= ANALYSIS_SECTIONS.length) {
    return null;
  }
  return ANALYSIS_SECTIONS[idx + 1];
}

/**
 * Returns every downstream stage that depends directly or transitively on `stageKey`.
 */
export function getDownstreamStages(stageKey) {
  const affected = new Set();
  const queue = [stageKey];

  while (queue.length > 0) {
    const current = queue.shift();
    for (const candidate of WORKFLOW_STAGES) {
      if (affected.has(candidate)) continue;
      const deps = STAGE_DEPENDENCIES[candidate] || [];
      if (deps.includes(current)) {
        affected.add(candidate);
        queue.push(candidate);
      }
    }
  }

  return WORKFLOW_STAGES.filter((stage) => affected.has(stage));
}

/**
 * Resolves the UI status badge for a registered navigation section.
 * Supported values: completed | in_progress | pending | failed | stale | not_implemented
 */
export function deriveSectionStatus(section, stageStates = {}, hasResult = false) {
  if (!section || !section.implemented) {
    return 'not_implemented';
  }
  const state = stageStates[section.stageKey];
  if (state?.status === 'in_progress') return 'in_progress';
  if (state?.status === 'failed') return 'failed';
  if (state?.status === 'stale') return 'stale';
  if (state?.status === 'completed' || hasResult) return 'completed';
  return 'pending';
}

export function areDependenciesReady(stageKey, completedMap = {}) {
  const deps = STAGE_DEPENDENCIES[stageKey] || [];
  return deps.every((dep) => Boolean(completedMap[dep]));
}
