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
    externalDependencies: validated.externalDependencies,
    unresolvedDecisions: validated.unresolvedDecisions,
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
      unresolvedDecisionCount: validated.unresolvedDecisions.length,
      externalDependencyCount: validated.externalDependencies.length,
      additionalTaskCount: additionalTasks.length,
    },
  };
}
