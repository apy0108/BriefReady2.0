/**
 * Pure deterministic calculation helpers for Phase 8 timeline and effort estimation.
 * Separates mathematical aggregation from Gemini generation to avoid false precision
 * and guarantee internally consistent ranges and totals.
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
 * Deterministically derives task PERT effort, aggregate person-hours/days,
 * stage rollups, and validated scenario ordering without mutating input objects.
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

  const taskById = new Map(tasks.map((t) => [t.id, t]));

  const totalPersonHours = roundToOne(tasks.reduce((sum, task) => sum + task.estimatedHours, 0));
  const totalMinimumHours = roundToOne(tasks.reduce((sum, task) => sum + task.minimumHours, 0));
  const totalMaximumHours = roundToOne(tasks.reduce((sum, task) => sum + task.maximumHours, 0));
  const hoursPerDay = validated.effortSummary?.workingHoursPerDay || WORKING_HOURS_PER_DAY;
  const daysPerWeek = validated.effortSummary?.workingDaysPerWeek || WORKING_DAYS_PER_WEEK;
  const totalPersonDays = roundToOne(totalPersonHours / hoursPerDay);

  // Compute deterministic effort rollup for each stage from its linked taskIds.
  const stageEstimates = validated.stageEstimates.map((stage) => {
    const linkedHours = stage.taskIds.reduce((sum, id) => {
      const task = taskById.get(id);
      return sum + (task ? task.estimatedHours : 0);
    }, 0);
    const effortHours = stage.taskIds.length > 0 ? roundToOne(linkedHours) : stage.effortHours;
    return {
      ...stage,
      effortHours,
    };
  });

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
    },
    taskEstimates: tasks,
    stageEstimates,
    summary: {
      taskCount: tasks.length,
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
