/**
 * Pure deterministic calculation helpers for Phase 8 timeline and effort estimation.
 * Separates mathematical aggregation from Gemini generation to avoid false precision
 * and guarantee internally consistent ranges, scope totals, stage rollups, and reconciliation.
 */

export const WORKING_HOURS_PER_DAY = 8;
export const WORKING_DAYS_PER_WEEK = 5;

const UNIT_TO_DAYS = Object.freeze({
  hours: 1 / WORKING_HOURS_PER_DAY,
  days: 1,
  weeks: WORKING_DAYS_PER_WEEK,
});

function roundToOne(value) {
  return Math.round(value * 10) / 10;
}

/**
 * Computes PERT expected effort: (optimistic + 4 * mostLikely + pessimistic) / 6.
 * Falls back to clamping within [optimistic, pessimistic].
 */
export function calculatePertHours(optimisticHours, mostLikelyHours, pessimisticHours) {
  const min = Math.max(0, Number(optimisticHours));
  const max = Math.max(min, Number(pessimisticHours));
  const likely = Math.min(max, Math.max(min, Number(mostLikelyHours)));
  return roundToOne((min + 4 * likely + max) / 6);
}

/**
 * Converts a duration value into working days for scenario ordering checks.
 */
export function durationToWorkingDays(duration, unit) {
  const factor = UNIT_TO_DAYS[unit] ?? WORKING_DAYS_PER_WEEK;
  return Number(duration) * factor;
}

/**
 * Ensures every task is allocated to exactly one stage so stage totals reconcile
 * deterministically with task totals (no omitted tasks, no double counting).
 */
function reconcileStageAllocations(tasks, rawStages) {
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const assignedTaskIds = new Set();
  const duplicateTaskIds = [];

  const stages = rawStages.map((stage) => {
    const uniqueIds = [];
    for (const rawId of stage.taskIds) {
      if (!taskById.has(rawId)) continue;
      if (assignedTaskIds.has(rawId)) {
        duplicateTaskIds.push(rawId);
        continue;
      }
      assignedTaskIds.add(rawId);
      uniqueIds.push(rawId);
    }
    const effortHours = roundToOne(
      uniqueIds.reduce((sum, id) => sum + (taskById.get(id)?.estimatedHours || 0), 0)
    );
    return {
      ...stage,
      taskIds: uniqueIds,
      effortHours,
    };
  });

  const unallocatedIds = tasks.filter((t) => !assignedTaskIds.has(t.id)).map((t) => t.id);
  if (unallocatedIds.length > 0) {
    const effortHours = roundToOne(
      unallocatedIds.reduce((sum, id) => sum + (taskById.get(id)?.estimatedHours || 0), 0)
    );
    stages.push({
      stageName: 'Additional Allocated Work',
      duration: roundToOne(Math.max(0.5, effortHours / WORKING_HOURS_PER_DAY)),
      unit: 'days',
      effortHours,
      taskIds: unallocatedIds,
      dependencies: [],
      explanation:
        'Tasks not explicitly grouped by the model were assigned here to ensure totals reconcile without omission.',
    });
  }

  return {
    stages,
    duplicateTaskIds,
    unallocatedTaskIds: unallocatedIds,
  };
}

/**
 * Deterministically derives task PERT effort, confirmed/conditional/optional scope totals,
 * deduplicated stage rollups, effort-vs-duration reconciliation, and scenario ordering.
 */
export function calculateTimelineMetrics(validated) {
  const tasks = validated.taskEstimates.map((task) => {
    const pertHours = calculatePertHours(task.minimumHours, task.estimatedHours, task.maximumHours);
    return {
      ...task,
      estimatedHours: pertHours,
      pertApplied: true,
    };
  });

  let confirmedOnlyHours = 0;
  let directlyImpliedHours = 0;
  let conditionalEffortHours = 0;
  let optionalEffortHours = 0;

  for (const task of tasks) {
    if (task.scopeClassification === 'Confirmed') {
      confirmedOnlyHours += task.estimatedHours;
    } else if (task.scopeClassification === 'Directly implied') {
      directlyImpliedHours += task.estimatedHours;
    } else if (task.scopeClassification === 'Conditional') {
      conditionalEffortHours += task.estimatedHours;
    } else if (task.scopeClassification === 'Optional recommendation') {
      optionalEffortHours += task.estimatedHours;
    } else {
      confirmedOnlyHours += task.estimatedHours;
    }
  }

  confirmedOnlyHours = roundToOne(confirmedOnlyHours);
  directlyImpliedHours = roundToOne(directlyImpliedHours);
  const confirmedScopeHours = roundToOne(confirmedOnlyHours + directlyImpliedHours);
  conditionalEffortHours = roundToOne(conditionalEffortHours);
  optionalEffortHours = roundToOne(optionalEffortHours);
  const totalWithConditionalHours = roundToOne(confirmedScopeHours + conditionalEffortHours);
  const totalPersonHours = roundToOne(tasks.reduce((sum, task) => sum + task.estimatedHours, 0));
  const totalMinimumHours = roundToOne(tasks.reduce((sum, task) => sum + task.minimumHours, 0));
  const totalMaximumHours = roundToOne(tasks.reduce((sum, task) => sum + task.maximumHours, 0));

  const hoursPerDay = validated.effortSummary?.workingHoursPerDay || WORKING_HOURS_PER_DAY;
  const daysPerWeek = validated.effortSummary?.workingDaysPerWeek || WORKING_DAYS_PER_WEEK;
  const developerHoursPerWeek = hoursPerDay * daysPerWeek;
  const totalPersonDays = roundToOne(totalPersonHours / hoursPerDay);

  const {
    stages: stageEstimates,
    duplicateTaskIds,
    unallocatedTaskIds,
  } = reconcileStageAllocations(tasks, validated.stageEstimates);

  const stageEffortSum = roundToOne(
    stageEstimates.reduce((sum, stage) => sum + stage.effortHours, 0)
  );
  const roundingDifferenceHours = roundToOne(stageEffortSum - totalPersonHours);

  // Ensure overall scenario durations remain monotonically ordered in working days.
  const bestDays = durationToWorkingDays(
    validated.overallEstimate.bestCase.duration,
    validated.overallEstimate.bestCase.unit
  );
  const expectedDays = durationToWorkingDays(
    validated.overallEstimate.expected.duration,
    validated.overallEstimate.expected.unit
  );
  const conservativeDays = durationToWorkingDays(
    validated.overallEstimate.conservative.duration,
    validated.overallEstimate.conservative.unit
  );

  const overallEstimate = {
    bestCase: { ...validated.overallEstimate.bestCase },
    expected: { ...validated.overallEstimate.expected },
    conservative: { ...validated.overallEstimate.conservative },
  };

  if (bestDays > expectedDays) {
    overallEstimate.bestCase.duration = roundToOne(
      expectedDays / (UNIT_TO_DAYS[overallEstimate.bestCase.unit] || WORKING_DAYS_PER_WEEK)
    );
  }
  if (expectedDays > conservativeDays) {
    overallEstimate.conservative.duration = roundToOne(
      Math.max(expectedDays, bestDays) /
        (UNIT_TO_DAYS[overallEstimate.conservative.unit] || WORKING_DAYS_PER_WEEK)
    );
  }

  const finalExpectedDays = durationToWorkingDays(
    overallEstimate.expected.duration,
    overallEstimate.expected.unit
  );
  const directEffortWeeks = roundToOne(totalPersonHours / developerHoursPerWeek);
  const expectedCalendarWeeks = roundToOne(finalExpectedDays / daysPerWeek);
  const scheduleBufferWeeks = roundToOne(Math.max(0, expectedCalendarWeeks - directEffortWeeks));

  const reconciliationExplanation =
    scheduleBufferWeeks > 0.1
      ? `${totalPersonHours} person-hours at ${developerHoursPerWeek} hrs/week equals ~${directEffortWeeks} weeks of direct hands-on effort. The ${expectedCalendarWeeks}-week calendar estimate includes ~${scheduleBufferWeeks} weeks for sequential task dependencies, client decision/feedback turnaround, external waiting periods, and integration buffer.`
      : `${totalPersonHours} person-hours at ${developerHoursPerWeek} hrs/week equals ~${directEffortWeeks} weeks of direct effort, closely aligned with the ${expectedCalendarWeeks}-week calendar estimate.`;

  return {
    ...validated,
    overallEstimate,
    effortSummary: {
      totalPersonHours,
      totalMinimumHours,
      totalMaximumHours,
      totalPersonDays,
      workingHoursPerDay: hoursPerDay,
      workingDaysPerWeek: daysPerWeek,
      scopeBreakdown: {
        confirmedOnlyHours,
        directlyImpliedHours,
        confirmedScopeHours,
        conditionalEffortHours,
        optionalEffortHours,
        totalWithConditionalHours,
      },
      reconciliation: {
        developerHoursPerWeek,
        directEffortWeeks,
        expectedCalendarWeeks,
        scheduleBufferWeeks,
        taskEffortSum: totalPersonHours,
        stageEffortSum,
        roundingDifferenceHours,
        balanced: Math.abs(roundingDifferenceHours) <= 0.5,
        duplicateTasksDeduplicated: duplicateTaskIds.length,
        unallocatedTasksReassigned: unallocatedTaskIds.length,
        explanation: reconciliationExplanation,
        roundingNote:
          'Task PERT hours and stage subtotals are rounded to 1 decimal place (0.1 hr). Small differences (≤0.5 hr) reflect rounding only.',
      },
    },
    taskEstimates: tasks,
    stageEstimates,
    summary: {
      taskCount: tasks.length,
      conditionalTaskCount: tasks.filter((t) => t.scopeClassification === 'Conditional').length,
      optionalTaskCount: tasks.filter((t) => t.scopeClassification === 'Optional recommendation')
        .length,
      stageCount: stageEstimates.length,
      dependencyCount: validated.dependencies.length,
      pendingDependencyCount: validated.dependencies.filter(
        (d) => d.status === 'Pending decision' || d.status === 'Blocked'
      ).length,
      assumptionCount: validated.assumptions.length,
      scheduleConcernCount: validated.scheduleConcerns.length,
      teamScenarioCount: validated.teamScenarios.length,
      confidenceLevel: validated.confidence.level,
      estimationMethod:
        'PERT task-based range estimation: (Optimistic + 4 × Likely + Pessimistic) / 6',
    },
  };
}
