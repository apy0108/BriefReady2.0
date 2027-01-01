import { AppError, ErrorCodes } from '../utils/errors.js';

const HOURS_PER_DAY = 8;
const DAYS_PER_WEEK = 5;

function roundToOne(val) {
  return Math.round(val * 10) / 10;
}

function durationToWeeks(duration, unit) {
  if (unit === 'hours') return duration / (HOURS_PER_DAY * DAYS_PER_WEEK);
  if (unit === 'days') return duration / DAYS_PER_WEEK;
  return Number(duration || 0);
}

/**
 * 3-color DFS cycle detection across roadmap task or milestone dependency graphs.
 */
export function detectDependencyCycle(nodes, idKey, depsKey) {
  const byId = new Map(nodes.map((n) => [n[idKey], n]));
  const state = new Map(); // 0/undefined = unvisited, 1 = visiting, 2 = visited

  function dfs(id) {
    state.set(id, 1);
    const node = byId.get(id);
    const deps = Array.isArray(node?.[depsKey]) ? node[depsKey] : [];
    for (const dep of deps) {
      if (!byId.has(dep)) continue;
      const st = state.get(dep);
      if (st === 1) {
        return `${id} -> ${dep}`;
      }
      if (!st) {
        const cycle = dfs(dep);
        if (cycle) return cycle;
      }
    }
    state.set(id, 2);
    return null;
  }

  for (const node of nodes) {
    const id = node[idKey];
    if (!state.get(id)) {
      const cycle = dfs(id);
      if (cycle) return cycle;
    }
  }
  return null;
}

const ISSUE_STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'selection',
  'select',
  'choice',
  'choose',
  'setup',
  'access',
  'api',
  'scope',
  'mechanism',
  'decision',
  'pending',
  'required',
  'confirm',
  'confirmation',
  'provider',
  'integration',
  'service',
  'using',
]);

function significantTokens(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !ISSUE_STOP_WORDS.has(w))
  );
}

function tokenOverlapRatio(aText, bText) {
  const a = significantTokens(aText);
  const b = significantTokens(bText);
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const tok of a) {
    if (b.has(tok)) shared += 1;
  }
  return shared / Math.min(a.size, b.size);
}

function mergeUnique(a = [], b = []) {
  const out = [...a];
  for (const item of b) {
    if (item && !out.includes(item)) out.push(item);
  }
  return out;
}

/**
 * Reconciles unresolved decisions and external dependencies into canonical records:
 * - Explicitly linked external prerequisites (relatedDecisionId) nest under that decision.
 * - Near-duplicate external entries matching a canonical decision (token overlap >= 0.7)
 *   nest as linkedPrerequisites instead of rendering as duplicate top-level rows.
 * - Near-duplicate records within the same list merge while preserving all task/milestone refs.
 */
export function reconcileDecisionsAndDependencies(rawDecisions = [], rawExternalDeps = []) {
  const canonicalDecisions = [];
  for (const raw of rawDecisions) {
    const match = canonicalDecisions.find(
      (d) => tokenOverlapRatio(d.description, raw.description) >= 0.8
    );
    if (match) {
      match.affectedTaskIds = mergeUnique(match.affectedTaskIds, raw.affectedTaskIds);
      if (raw.affectedMilestoneId) {
        match.affectedMilestoneIds = mergeUnique(match.affectedMilestoneIds, [
          raw.affectedMilestoneId,
        ]);
      }
      if (
        !match.description.includes(raw.description) &&
        raw.description.length > match.description.length
      ) {
        match.description = raw.description;
      }
      continue;
    }
    canonicalDecisions.push({
      ...raw,
      category: raw.category || 'Client decision',
      affectedMilestoneIds: raw.affectedMilestoneId ? [raw.affectedMilestoneId] : [],
      affectedTaskIds: mergeUnique([], raw.affectedTaskIds),
      linkedPrerequisites: [],
    });
  }

  const byDecisionId = new Map(canonicalDecisions.map((d) => [d.id, d]));
  const standaloneExternal = [];
  let linkedPrerequisiteCount = 0;

  for (const ext of rawExternalDeps) {
    let target = ext.relatedDecisionId ? byDecisionId.get(ext.relatedDecisionId) : null;
    if (!target) {
      target =
        canonicalDecisions.find((d) => tokenOverlapRatio(d.description, ext.description) >= 0.7) ||
        null;
    }

    if (target) {
      target.affectedTaskIds = mergeUnique(target.affectedTaskIds, ext.affectedTaskIds);
      if (ext.affectedMilestoneId) {
        target.affectedMilestoneIds = mergeUnique(target.affectedMilestoneIds, [
          ext.affectedMilestoneId,
        ]);
      }
      const alreadyLinked = target.linkedPrerequisites.some(
        (p) => p.id === ext.id || tokenOverlapRatio(p.description, ext.description) >= 0.85
      );
      if (!alreadyLinked) {
        target.linkedPrerequisites.push({
          id: ext.id,
          description: ext.description,
          category: ext.category || 'External dependency',
          status: ext.status,
          requiredAction: ext.requiredAction,
          scheduleImpact: ext.scheduleImpact,
          affectedMilestoneId: ext.affectedMilestoneId || null,
          affectedTaskIds: mergeUnique([], ext.affectedTaskIds),
        });
        linkedPrerequisiteCount += 1;
      }
      continue;
    }

    const dupExt = standaloneExternal.find(
      (e) => tokenOverlapRatio(e.description, ext.description) >= 0.8
    );
    if (dupExt) {
      dupExt.affectedTaskIds = mergeUnique(dupExt.affectedTaskIds, ext.affectedTaskIds);
      if (ext.affectedMilestoneId) {
        dupExt.affectedMilestoneIds = mergeUnique(dupExt.affectedMilestoneIds, [
          ext.affectedMilestoneId,
        ]);
      }
      continue;
    }

    standaloneExternal.push({
      ...ext,
      category: ext.category || 'External dependency',
      affectedMilestoneIds: ext.affectedMilestoneId ? [ext.affectedMilestoneId] : [],
      affectedTaskIds: mergeUnique([], ext.affectedTaskIds),
    });
  }

  const allCanonical = [...canonicalDecisions, ...standaloneExternal];
  const technicalPrerequisiteCount = allCanonical.filter(
    (item) => item.category === 'Technical prerequisite'
  ).length;

  return {
    unresolvedDecisions: canonicalDecisions,
    externalDependencies: standaloneExternal,
    counts: {
      unresolvedDecisionCount: canonicalDecisions.length,
      externalDependencyCount: standaloneExternal.length,
      technicalPrerequisiteCount,
      linkedPrerequisiteCount,
      totalCanonicalItems: allCanonical.length,
    },
  };
}

/**
 * Extracts a numeric week value from a relative period label like "Week 1" or "Week 2.5".
 */
function parseWeekNumber(label) {
  if (typeof label !== 'string') return null;
  const m = label.match(/week\s*(\d+(?:\.\d+)?)/i);
  return m ? Number(m[1]) : null;
}

/**
 * Finalizes the roadmap deterministically:
 * - Rejects circular dependencies (tasks & milestones).
 * - Preserves Phase 8 baseline duration & effort totals unchanged.
 * - Maps deliverable & requirement coverage and flags any unmapped items.
 * - Computes relative Gantt week coordinates for frontend display.
 */
export function finalizeRoadmapSchedule(
  validated,
  { knownRequirementIds = new Set(), knownDeliverableIds = new Set(), timelineAnalysis = null } = {}
) {
  const taskCycle = detectDependencyCycle(validated.tasks, 'taskId', 'dependencyIds');
  if (taskCycle) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      `Circular task dependency detected in roadmap (${taskCycle}).`,
      502
    );
  }

  const msCycle = detectDependencyCycle(validated.milestones, 'milestoneId', 'dependencies');
  if (msCycle) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      `Circular milestone dependency detected in roadmap (${msCycle}).`,
      502
    );
  }

  // Sort milestones and tasks deterministically by sequence.
  const milestones = [...validated.milestones].sort((a, b) => a.sequence - b.sequence);
  const tasks = [...validated.tasks].sort((a, b) => a.sequence - b.sequence);

  // Sync Phase 8 task metadata by reference without mutating Phase 8 totals.
  const p8TaskById = new Map((timelineAnalysis?.taskEstimates || []).map((t) => [t.id, t]));
  const enrichedTasks = tasks.map((task) => {
    const p8 = task.sourceTimelineTaskId ? p8TaskById.get(task.sourceTimelineTaskId) : null;
    return {
      ...task,
      estimatedHours: p8 ? p8.estimatedHours : null,
      scopeClassification: p8 ? p8.scopeClassification || null : null,
    };
  });

  // Compute deterministic relative Gantt coordinates for each milestone.
  let cursorWeek = 1;
  const scheduledMilestones = milestones.map((ms) => {
    const weeks = Math.max(0.25, roundToOne(durationToWeeks(ms.duration, ms.durationUnit)));
    const parsedStart = parseWeekNumber(ms.startPeriod);
    const parsedEnd = parseWeekNumber(ms.endPeriod);
    const startWeek = parsedStart !== null && parsedStart >= 1 ? parsedStart : cursorWeek;
    const endWeek =
      parsedEnd !== null && parsedEnd >= startWeek
        ? roundToOne(parsedEnd)
        : roundToOne(startWeek + weeks);
    cursorWeek = Math.max(cursorWeek, endWeek);

    return {
      ...ms,
      startWeek,
      endWeek,
      durationWeeks: weeks,
    };
  });

  // Coverage validation against Phase 6 deliverables & Phase 4 requirements.
  const mappedDeliverables = new Set();
  for (const ms of scheduledMilestones) {
    for (const id of ms.deliverableIds) mappedDeliverables.add(id);
  }
  for (const t of enrichedTasks) {
    for (const id of t.deliverableIds) mappedDeliverables.add(id);
  }
  const unmappedDeliverables = [...knownDeliverableIds].filter((id) => !mappedDeliverables.has(id));

  const mappedRequirements = new Set();
  for (const t of enrichedTasks) {
    for (const id of t.requirementIds) mappedRequirements.add(id);
  }
  const unmappedRequirements = [...knownRequirementIds].filter((id) => !mappedRequirements.has(id));

  const warnings = [];
  if (unmappedDeliverables.length > 0) {
    warnings.push(
      `Unmapped Phase 6 deliverables: ${unmappedDeliverables.join(', ')}. Review milestone mapping.`
    );
  }
  const additionalTasks = enrichedTasks.filter((t) => t.isAdditionalTask);
  if (additionalTasks.length > 0) {
    warnings.push(
      `${additionalTasks.length} additional roadmap task(s) not present in Phase 8 estimates are flagged for estimation review without altering Phase 8 totals.`
    );
  }

  const reconciledIssues = reconcileDecisionsAndDependencies(
    validated.unresolvedDecisions,
    validated.externalDependencies
  );

  // Preserve Phase 8 baseline estimates explicitly.
  const p8Expected = timelineAnalysis?.overallEstimate?.expected;
  const p8Effort = timelineAnalysis?.effortSummary;
  const totalWeeks = Math.max(
    1,
    p8Expected
      ? roundToOne(durationToWeeks(p8Expected.duration, p8Expected.unit))
      : roundToOne(Math.max(...scheduledMilestones.map((m) => m.endWeek - 1), 1))
  );

  return {
    projectSummary: {
      ...validated.projectSummary,
      expectedDuration: p8Expected ? p8Expected.duration : totalWeeks,
      durationUnit: p8Expected ? p8Expected.unit : 'weeks',
      totalEffortHours: p8Effort ? p8Effort.totalPersonHours : 0,
      totalEffortDays: p8Effort ? p8Effort.totalPersonDays : 0,
      estimationSource: timelineAnalysis
        ? 'Reused from Phase 8 Timeline & Effort Estimation'
        : 'Phase 8 estimates unavailable',
    },
    milestones: scheduledMilestones,
    tasks: enrichedTasks,
    parallelWorkGroups: validated.parallelWorkGroups,
    externalDependencies: reconciledIssues.externalDependencies,
    unresolvedDecisions: reconciledIssues.unresolvedDecisions,
    scheduleNotes: validated.scheduleNotes,
    gantt: {
      totalWeeks,
      bars: scheduledMilestones.map((m) => ({
        milestoneId: m.milestoneId,
        name: m.name,
        startWeek: m.startWeek,
        endWeek: m.endWeek,
        durationLabel: `${m.duration} ${m.durationUnit}`,
        taskCount: m.taskIds.length,
        dependencies: m.dependencies,
      })),
    },
    validation: {
      unmappedDeliverables,
      unmappedRequirements,
      warnings,
      hasCircularDependencies: false,
    },
    summary: {
      milestoneCount: scheduledMilestones.length,
      taskCount: enrichedTasks.length,
      deliverableCount: mappedDeliverables.size,
      parallelGroupCount: validated.parallelWorkGroups.length,
      unresolvedDecisionCount: reconciledIssues.counts.unresolvedDecisionCount,
      externalDependencyCount: reconciledIssues.counts.externalDependencyCount,
      technicalPrerequisiteCount: reconciledIssues.counts.technicalPrerequisiteCount,
      linkedPrerequisiteCount: reconciledIssues.counts.linkedPrerequisiteCount,
      totalDecisionAndDependencyItems: reconciledIssues.counts.totalCanonicalItems,
      additionalTaskCount: additionalTasks.length,
    },
  };
}
