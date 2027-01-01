import { AppError, ErrorCodes } from '../utils/errors.js';
import { flattenRequirements } from './ambiguitySchema.js';
import { validateClassifyRequest } from './classificationSchema.js';

export const DURATION_UNITS = Object.freeze(['hours', 'days', 'weeks']);
export const COMPLEXITY_LEVELS = Object.freeze(['Low', 'Moderate', 'High']);
export const CONFIDENCE_LEVELS = Object.freeze(['High', 'Medium', 'Low']);
export const TASK_SCOPE_CLASSIFICATIONS = Object.freeze([
  'Confirmed',
  'Directly implied',
  'Conditional',
  'Optional recommendation',
]);
export const DEPENDENCY_STATUSES = Object.freeze([
  'Confirmed',
  'Pending decision',
  'External prerequisite',
  'Blocked',
]);
export const SCHEDULE_IMPACT_LEVELS = Object.freeze(['High', 'Medium', 'Low']);

const UNIT_SET = new Set(DURATION_UNITS);
const COMPLEXITY_SET = new Set(COMPLEXITY_LEVELS);
const CONFIDENCE_SET = new Set(CONFIDENCE_LEVELS);
const TASK_SCOPE_SET = new Set(TASK_SCOPE_CLASSIFICATIONS);
const DEP_STATUS_SET = new Set(DEPENDENCY_STATUSES);
const IMPACT_SET = new Set(SCHEDULE_IMPACT_LEVELS);

const SCENARIO_ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['duration', 'unit', 'assumptions', 'keyFactors'],
  properties: {
    duration: { type: 'number', description: 'Positive duration number.' },
    unit: { type: 'string', enum: [...DURATION_UNITS] },
    assumptions: { type: 'array', items: { type: 'string' } },
    keyFactors: { type: 'array', items: { type: 'string' } },
  },
};

export const TIMELINE_RESPONSE_SCHEMA = Object.freeze({
  type: 'object',
  additionalProperties: false,
  required: [
    'projectSummary',
    'overallEstimate',
    'effortSummary',
    'taskEstimates',
    'stageEstimates',
    'dependencies',
    'teamScenarios',
    'assumptions',
    'scheduleConcerns',
    'confidence',
  ],
  properties: {
    projectSummary: {
      type: 'object',
      additionalProperties: false,
      required: ['projectName', 'recommendedStack', 'estimationBasis', 'calendarTimeNote'],
      properties: {
        projectName: { type: 'string' },
        recommendedStack: { type: 'string' },
        estimationBasis: { type: 'string' },
        calendarTimeNote: { type: 'string' },
      },
    },
    overallEstimate: {
      type: 'object',
      additionalProperties: false,
      required: ['bestCase', 'expected', 'conservative'],
      properties: {
        bestCase: SCENARIO_ITEM_SCHEMA,
        expected: SCENARIO_ITEM_SCHEMA,
        conservative: SCENARIO_ITEM_SCHEMA,
      },
    },
    effortSummary: {
      type: 'object',
      additionalProperties: false,
      required: ['totalPersonHours', 'totalPersonDays', 'workingHoursPerDay', 'workingDaysPerWeek'],
      properties: {
        totalPersonHours: { type: 'number' },
        totalPersonDays: { type: 'number' },
        workingHoursPerDay: { type: 'number' },
        workingDaysPerWeek: { type: 'number' },
      },
    },
    taskEstimates: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'name',
          'category',
          'description',
          'minimumHours',
          'estimatedHours',
          'maximumHours',
          'relatedRequirementIds',
          'relatedDeliverableIds',
          'dependencyIds',
          'complexity',
          'confidence',
          'scopeClassification',
          'scopeNote',
        ],
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          category: { type: 'string' },
          description: { type: 'string' },
          minimumHours: { type: 'number', description: 'Optimistic effort in person-hours (> 0).' },
          estimatedHours: {
            type: 'number',
            description: 'Most likely effort in person-hours (min <= est <= max).',
          },
          maximumHours: {
            type: 'number',
            description: 'Pessimistic effort in person-hours (>= est).',
          },
          relatedRequirementIds: { type: 'array', items: { type: 'string' } },
          relatedDeliverableIds: { type: 'array', items: { type: 'string' } },
          dependencyIds: { type: 'array', items: { type: 'string' } },
          complexity: { type: 'string', enum: [...COMPLEXITY_LEVELS] },
          confidence: { type: 'string', enum: [...CONFIDENCE_LEVELS] },
          scopeClassification: {
            type: 'string',
            enum: [...TASK_SCOPE_CLASSIFICATIONS],
            description:
              'Confirmed = explicitly requested; Directly implied = strictly needed to deliver confirmed request; Conditional = awaiting client approval; Optional recommendation = suggested add-on.',
          },
          scopeNote: {
            type: 'string',
            description:
              'Brief supporting requirement/assumption basis or how inclusion affects the estimate (empty string if obvious).',
          },
        },
      },
    },
    stageEstimates: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'stageName',
          'duration',
          'unit',
          'effortHours',
          'taskIds',
          'dependencies',
          'explanation',
        ],
        properties: {
          stageName: { type: 'string' },
          duration: { type: 'number' },
          unit: { type: 'string', enum: [...DURATION_UNITS] },
          effortHours: { type: 'number' },
          taskIds: { type: 'array', items: { type: 'string' } },
          dependencies: { type: 'array', items: { type: 'string' } },
          explanation: { type: 'string' },
        },
      },
    },
    dependencies: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'relatedPhase6DependencyId',
          'description',
          'affectedTaskIds',
          'timelineImpact',
          'status',
          'requiredAction',
        ],
        properties: {
          id: { type: 'string' },
          relatedPhase6DependencyId: { type: ['string', 'null'] },
          description: { type: 'string' },
          affectedTaskIds: { type: 'array', items: { type: 'string' } },
          timelineImpact: { type: 'string' },
          status: { type: 'string', enum: [...DEP_STATUS_SET] },
          requiredAction: { type: 'string' },
        },
      },
    },
    teamScenarios: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'teamSize',
          'label',
          'duration',
          'unit',
          'assumedAvailability',
          'parallelizationOpportunities',
          'sequentialTasks',
          'coordinationOverhead',
          'blockingDependencies',
        ],
        properties: {
          teamSize: { type: 'number' },
          label: { type: 'string' },
          duration: { type: 'number' },
          unit: { type: 'string', enum: [...DURATION_UNITS] },
          assumedAvailability: { type: 'string' },
          parallelizationOpportunities: { type: 'string' },
          sequentialTasks: { type: 'string' },
          coordinationOverhead: { type: 'string' },
          blockingDependencies: { type: 'string' },
        },
      },
    },
    assumptions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'description', 'impactIfIncorrect', 'relatedItems', 'confirmed'],
        properties: {
          id: { type: 'string' },
          description: { type: 'string' },
          impactIfIncorrect: { type: 'string' },
          relatedItems: { type: 'array', items: { type: 'string' } },
          confirmed: { type: 'boolean' },
        },
      },
    },
    scheduleConcerns: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['description', 'affectedTarget', 'impactLevel', 'scheduleImpact', 'mitigation'],
        properties: {
          description: { type: 'string' },
          affectedTarget: { type: 'string' },
          impactLevel: { type: 'string', enum: [...SCHEDULE_IMPACT_LEVELS] },
          scheduleImpact: { type: 'string' },
          mitigation: { type: 'string' },
        },
      },
    },
    confidence: {
      type: 'object',
      additionalProperties: false,
      required: ['level', 'explanation'],
      properties: {
        level: { type: 'string', enum: [...CONFIDENCE_LEVELS] },
        explanation: { type: 'string' },
      },
    },
  },
});

function isNonEmptyString(value, maxLen = 500) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLen;
}

function isPositiveNumber(value, max = 100000) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= max;
}

function cleanStringArray(arr, errors, label, { min = 0, max = 10, maxLen = 260 } = {}) {
  if (!Array.isArray(arr) || arr.length < min || arr.length > max) {
    errors.push(`${label} must be an array with ${min}-${max} items.`);
    return [];
  }
  const out = [];
  for (const item of arr) {
    if (!isNonEmptyString(item, maxLen)) {
      errors.push(`${label}: invalid string entry.`);
      continue;
    }
    out.push(item.trim());
  }
  return out;
}

function collectIds(list) {
  const set = new Set();
  if (!Array.isArray(list)) return set;
  for (const item of list) {
    if (item && typeof item.id === 'string' && item.id.trim()) {
      set.add(item.id.trim());
    }
  }
  return set;
}

/**
 * Validates incoming POST /api/estimate-timeline payload.
 */
export function validateTimelineRequest(body) {
  const { projectName, projectDescription } = validateClassifyRequest(body);

  let classification = null;
  if (
    body.classification &&
    typeof body.classification === 'object' &&
    !Array.isArray(body.classification)
  ) {
    const raw = body.classification;
    classification = {
      primaryCategory: typeof raw.primaryCategory === 'string' ? raw.primaryCategory.trim() : null,
      projectType: typeof raw.projectType === 'string' ? raw.projectType.trim() : null,
      platform: Array.isArray(raw.platform)
        ? raw.platform
            .filter((p) => isNonEmptyString(p, 60))
            .map((p) => p.trim())
            .slice(0, 6)
        : [],
    };
  }

  let requirements = null;
  let flatRequirements = [];
  let knownRequirementIds = new Set();
  if (body.requirements !== undefined && body.requirements !== null) {
    if (typeof body.requirements !== 'object' || Array.isArray(body.requirements)) {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        'requirements must be an object when provided.',
        400
      );
    }
    requirements = body.requirements;
    const flattened = flattenRequirements(requirements);
    flatRequirements = flattened.items;
    knownRequirementIds = flattened.idSet;
  }

  const ambiguityAnalysis =
    body.ambiguityAnalysis &&
    typeof body.ambiguityAnalysis === 'object' &&
    !Array.isArray(body.ambiguityAnalysis)
      ? body.ambiguityAnalysis
      : null;

  const scopeAnalysis =
    body.scopeAnalysis &&
    typeof body.scopeAnalysis === 'object' &&
    !Array.isArray(body.scopeAnalysis)
      ? body.scopeAnalysis
      : null;

  const technologyAnalysis =
    body.technologyAnalysis &&
    typeof body.technologyAnalysis === 'object' &&
    !Array.isArray(body.technologyAnalysis)
      ? body.technologyAnalysis
      : null;

  const knownDeliverableIds = collectIds(scopeAnalysis?.deliverables);
  const knownPhase6DepIds = collectIds(scopeAnalysis?.dependencies);

  return {
    projectName,
    projectDescription,
    classification,
    requirements,
    flatRequirements,
    knownRequirementIds,
    ambiguityAnalysis,
    scopeAnalysis,
    knownDeliverableIds,
    knownPhase6DepIds,
    technologyAnalysis,
  };
}

function validateRefs(ids, allowedSet, errors, section, field) {
  if (!Array.isArray(ids)) {
    errors.push(`${section}.${field} must be an array.`);
    return [];
  }
  const out = [];
  for (const raw of ids) {
    if (!isNonEmptyString(raw, 40)) {
      errors.push(`${section}.${field}: invalid ID.`);
      continue;
    }
    const id = raw.trim();
    if (allowedSet.size > 0 && !allowedSet.has(id)) {
      errors.push(`${section}.${field}: unknown reference "${id}".`);
      continue;
    }
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

function validateScenario(raw, errors, label) {
  if (!raw || typeof raw !== 'object') {
    errors.push(`${label} must be an object.`);
    return { duration: 1, unit: 'weeks', assumptions: [], keyFactors: [] };
  }
  if (!isPositiveNumber(raw.duration, 1000)) {
    errors.push(`${label}.duration must be a positive number.`);
  }
  if (!UNIT_SET.has(raw.unit)) {
    errors.push(`${label}.unit must be one of: ${DURATION_UNITS.join(', ')}.`);
  }
  return {
    duration: Number(raw.duration),
    unit: raw.unit,
    assumptions: cleanStringArray(raw.assumptions, errors, `${label}.assumptions`, {
      min: 0,
      max: 8,
      maxLen: 240,
    }),
    keyFactors: cleanStringArray(raw.keyFactors, errors, `${label}.keyFactors`, {
      min: 0,
      max: 8,
      maxLen: 240,
    }),
  };
}

/**
 * Strictly validates Gemini's timeline & effort response before deterministic aggregation.
 */
export function validateTimelineOutput(
  raw,
  {
    knownRequirementIds = new Set(),
    knownDeliverableIds = new Set(),
    knownPhase6DepIds = new Set(),
  } = {}
) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI timeline analysis response must be a JSON object.',
      502
    );
  }

  const errors = [];

  const ps = raw.projectSummary;
  if (!ps || typeof ps !== 'object') {
    errors.push('projectSummary must be an object.');
  } else {
    if (!isNonEmptyString(ps.projectName, 140)) errors.push('Invalid projectSummary.projectName.');
    if (!isNonEmptyString(ps.recommendedStack, 200))
      errors.push('Invalid projectSummary.recommendedStack.');
    if (!isNonEmptyString(ps.estimationBasis, 400))
      errors.push('Invalid projectSummary.estimationBasis.');
    if (!isNonEmptyString(ps.calendarTimeNote, 300))
      errors.push('Invalid projectSummary.calendarTimeNote.');
  }

  const oe = raw.overallEstimate || {};
  const overallEstimate = {
    bestCase: validateScenario(oe.bestCase, errors, 'overallEstimate.bestCase'),
    expected: validateScenario(oe.expected, errors, 'overallEstimate.expected'),
    conservative: validateScenario(oe.conservative, errors, 'overallEstimate.conservative'),
  };

  const es = raw.effortSummary;
  let effortSummary = {
    totalPersonHours: 0,
    totalPersonDays: 0,
    workingHoursPerDay: 8,
    workingDaysPerWeek: 5,
  };
  if (!es || typeof es !== 'object') {
    errors.push('effortSummary must be an object.');
  } else {
    if (
      typeof es.workingHoursPerDay !== 'number' ||
      es.workingHoursPerDay < 1 ||
      es.workingHoursPerDay > 16
    ) {
      errors.push('effortSummary.workingHoursPerDay must be 1-16.');
    }
    if (
      typeof es.workingDaysPerWeek !== 'number' ||
      es.workingDaysPerWeek < 1 ||
      es.workingDaysPerWeek > 7
    ) {
      errors.push('effortSummary.workingDaysPerWeek must be 1-7.');
    }
    effortSummary = {
      totalPersonHours: Number(es.totalPersonHours || 0),
      totalPersonDays: Number(es.totalPersonDays || 0),
      workingHoursPerDay: Number(es.workingHoursPerDay || 8),
      workingDaysPerWeek: Number(es.workingDaysPerWeek || 5),
    };
  }

  const seenTaskIds = new Set();
  const rawTasks = Array.isArray(raw.taskEstimates) ? raw.taskEstimates : [];
  if (!Array.isArray(raw.taskEstimates) || rawTasks.length > 30) {
    errors.push('taskEstimates must be an array with at most 30 tasks.');
  }

  const taskEstimates = rawTasks
    .map((task) => {
      if (!task || typeof task !== 'object') {
        errors.push('taskEstimates: item must be an object.');
        return null;
      }
      const id = isNonEmptyString(task.id, 30) ? task.id.trim() : '';
      if (!id) errors.push('taskEstimates: missing id.');
      else if (seenTaskIds.has(id)) errors.push(`taskEstimates: duplicate id "${id}".`);
      else seenTaskIds.add(id);

      if (!isNonEmptyString(task.name, 140)) errors.push(`taskEstimates.${id}: invalid name.`);
      if (!isNonEmptyString(task.category, 80))
        errors.push(`taskEstimates.${id}: invalid category.`);
      if (!isNonEmptyString(task.description, 400))
        errors.push(`taskEstimates.${id}: invalid description.`);

      if (
        !isPositiveNumber(task.minimumHours, 2000) ||
        !isPositiveNumber(task.estimatedHours, 2000) ||
        !isPositiveNumber(task.maximumHours, 4000)
      ) {
        errors.push(`taskEstimates.${id}: effort values must be positive numbers.`);
      } else if (!(
        task.minimumHours <= task.estimatedHours && task.estimatedHours <= task.maximumHours
      )) {
        errors.push(
          `taskEstimates.${id}: expected effort must satisfy minimum <= estimated <= maximum.`
        );
      }

      if (!COMPLEXITY_SET.has(task.complexity))
        errors.push(`taskEstimates.${id}: invalid complexity "${task.complexity}".`);
      if (!CONFIDENCE_SET.has(task.confidence))
        errors.push(`taskEstimates.${id}: invalid confidence "${task.confidence}".`);
      if (!TASK_SCOPE_SET.has(task.scopeClassification)) {
        errors.push(
          `taskEstimates.${id}: invalid scopeClassification "${task.scopeClassification}".`
        );
      }
      if (typeof task.scopeNote !== 'string' || task.scopeNote.trim().length > 260) {
        errors.push(`taskEstimates.${id}: invalid scopeNote.`);
      }

      return {
        id,
        name: String(task.name || '').trim(),
        category: String(task.category || '').trim(),
        description: String(task.description || '').trim(),
        minimumHours: Number(task.minimumHours),
        estimatedHours: Number(task.estimatedHours),
        maximumHours: Number(task.maximumHours),
        relatedRequirementIds: validateRefs(
          task.relatedRequirementIds,
          knownRequirementIds,
          errors,
          `taskEstimates.${id}`,
          'relatedRequirementIds'
        ),
        relatedDeliverableIds: validateRefs(
          task.relatedDeliverableIds,
          knownDeliverableIds,
          errors,
          `taskEstimates.${id}`,
          'relatedDeliverableIds'
        ),
        dependencyIds: Array.isArray(task.dependencyIds) ? task.dependencyIds : [],
        complexity: task.complexity,
        confidence: task.confidence,
        scopeClassification: task.scopeClassification,
        scopeNote: String(task.scopeNote || '').trim(),
      };
    })
    .filter(Boolean);

  // Verify task dependency references point to declared tasks (and reject self-cycles).
  for (const task of taskEstimates) {
    const cleanedDeps = [];
    for (const dep of task.dependencyIds) {
      if (!isNonEmptyString(dep, 30)) {
        errors.push(`taskEstimates.${task.id}.dependencyIds: invalid ID.`);
        continue;
      }
      const depId = dep.trim();
      if (depId === task.id || !seenTaskIds.has(depId)) {
        errors.push(`taskEstimates.${task.id}.dependencyIds: invalid dependency "${depId}".`);
        continue;
      }
      if (!cleanedDeps.includes(depId)) cleanedDeps.push(depId);
    }
    task.dependencyIds = cleanedDeps;
  }

  const stageEstimates = (Array.isArray(raw.stageEstimates) ? raw.stageEstimates : [])
    .map((stage) => {
      if (!stage || typeof stage !== 'object') {
        errors.push('stageEstimates: item must be an object.');
        return null;
      }
      if (!isNonEmptyString(stage.stageName, 120))
        errors.push('stageEstimates: invalid stageName.');
      if (!isPositiveNumber(stage.duration, 1000)) errors.push('stageEstimates: invalid duration.');
      if (!UNIT_SET.has(stage.unit)) errors.push('stageEstimates: invalid unit.');
      if (typeof stage.effortHours !== 'number' || stage.effortHours < 0)
        errors.push('stageEstimates: invalid effortHours.');
      if (!isNonEmptyString(stage.explanation, 380))
        errors.push('stageEstimates: invalid explanation.');

      const taskIds = validateRefs(stage.taskIds, seenTaskIds, errors, 'stageEstimates', 'taskIds');

      return {
        stageName: String(stage.stageName || '').trim(),
        duration: Number(stage.duration),
        unit: stage.unit,
        effortHours: Number(stage.effortHours || 0),
        taskIds,
        dependencies: cleanStringArray(stage.dependencies, errors, 'stageEstimates.dependencies', {
          min: 0,
          max: 8,
          maxLen: 160,
        }),
        explanation: String(stage.explanation || '').trim(),
      };
    })
    .filter(Boolean);

  const seenDepIds = new Set();
  const dependencies = (Array.isArray(raw.dependencies) ? raw.dependencies : [])
    .map((dep) => {
      if (!dep || typeof dep !== 'object') {
        errors.push('dependencies: item must be an object.');
        return null;
      }
      const id = isNonEmptyString(dep.id, 30) ? dep.id.trim() : '';
      if (!id) errors.push('dependencies: missing id.');
      else if (seenDepIds.has(id)) errors.push(`dependencies: duplicate id "${id}".`);
      else seenDepIds.add(id);

      let relatedP6 = null;
      if (dep.relatedPhase6DependencyId !== null && dep.relatedPhase6DependencyId !== undefined) {
        if (!isNonEmptyString(dep.relatedPhase6DependencyId, 30)) {
          errors.push(`dependencies.${id}: invalid relatedPhase6DependencyId.`);
        } else {
          const ref = dep.relatedPhase6DependencyId.trim();
          if (knownPhase6DepIds.size > 0 && !knownPhase6DepIds.has(ref)) {
            errors.push(`dependencies.${id}: unknown Phase 6 dependency "${ref}".`);
          } else {
            relatedP6 = ref;
          }
        }
      }

      if (!isNonEmptyString(dep.description, 320))
        errors.push(`dependencies.${id}: invalid description.`);
      if (!isNonEmptyString(dep.timelineImpact, 320))
        errors.push(`dependencies.${id}: invalid timelineImpact.`);
      if (!DEP_STATUS_SET.has(dep.status))
        errors.push(`dependencies.${id}: invalid status "${dep.status}".`);
      if (!isNonEmptyString(dep.requiredAction, 300))
        errors.push(`dependencies.${id}: invalid requiredAction.`);

      return {
        id,
        relatedPhase6DependencyId: relatedP6,
        description: String(dep.description || '').trim(),
        affectedTaskIds: validateRefs(
          dep.affectedTaskIds,
          seenTaskIds,
          errors,
          `dependencies.${id}`,
          'affectedTaskIds'
        ),
        timelineImpact: String(dep.timelineImpact || '').trim(),
        status: dep.status,
        requiredAction: String(dep.requiredAction || '').trim(),
      };
    })
    .filter(Boolean);

  const teamScenarios = (Array.isArray(raw.teamScenarios) ? raw.teamScenarios : [])
    .map((sc) => {
      if (!sc || typeof sc !== 'object') {
        errors.push('teamScenarios: item must be an object.');
        return null;
      }
      if (!isPositiveNumber(sc.teamSize, 50)) errors.push('teamScenarios: invalid teamSize.');
      if (!isNonEmptyString(sc.label, 80)) errors.push('teamScenarios: invalid label.');
      if (!isPositiveNumber(sc.duration, 1000)) errors.push('teamScenarios: invalid duration.');
      if (!UNIT_SET.has(sc.unit)) errors.push('teamScenarios: invalid unit.');
      if (!isNonEmptyString(sc.assumedAvailability, 140))
        errors.push('teamScenarios: invalid assumedAvailability.');
      if (!isNonEmptyString(sc.parallelizationOpportunities, 300))
        errors.push('teamScenarios: invalid parallelizationOpportunities.');
      if (!isNonEmptyString(sc.sequentialTasks, 280))
        errors.push('teamScenarios: invalid sequentialTasks.');
      if (!isNonEmptyString(sc.coordinationOverhead, 260))
        errors.push('teamScenarios: invalid coordinationOverhead.');
      if (!isNonEmptyString(sc.blockingDependencies, 260))
        errors.push('teamScenarios: invalid blockingDependencies.');

      return {
        teamSize: Math.round(Number(sc.teamSize)),
        label: String(sc.label || '').trim(),
        duration: Number(sc.duration),
        unit: sc.unit,
        assumedAvailability: String(sc.assumedAvailability || '').trim(),
        parallelizationOpportunities: String(sc.parallelizationOpportunities || '').trim(),
        sequentialTasks: String(sc.sequentialTasks || '').trim(),
        coordinationOverhead: String(sc.coordinationOverhead || '').trim(),
        blockingDependencies: String(sc.blockingDependencies || '').trim(),
      };
    })
    .filter(Boolean);

  const seenAssIds = new Set();
  const assumptions = (Array.isArray(raw.assumptions) ? raw.assumptions : [])
    .map((ass) => {
      if (!ass || typeof ass !== 'object') {
        errors.push('assumptions: item must be an object.');
        return null;
      }
      const id = isNonEmptyString(ass.id, 30) ? ass.id.trim() : '';
      if (!id) errors.push('assumptions: missing id.');
      else if (seenAssIds.has(id)) errors.push(`assumptions: duplicate id "${id}".`);
      else seenAssIds.add(id);

      if (!isNonEmptyString(ass.description, 320)) errors.push('assumptions: invalid description.');
      if (!isNonEmptyString(ass.impactIfIncorrect, 280))
        errors.push('assumptions: invalid impactIfIncorrect.');
      if (typeof ass.confirmed !== 'boolean')
        errors.push('assumptions: confirmed must be boolean.');

      return {
        id,
        description: String(ass.description || '').trim(),
        impactIfIncorrect: String(ass.impactIfIncorrect || '').trim(),
        relatedItems: cleanStringArray(ass.relatedItems, errors, 'assumptions.relatedItems', {
          min: 0,
          max: 8,
          maxLen: 60,
        }),
        confirmed: ass.confirmed,
      };
    })
    .filter(Boolean);

  const scheduleConcerns = (Array.isArray(raw.scheduleConcerns) ? raw.scheduleConcerns : [])
    .map((concern) => {
      if (!concern || typeof concern !== 'object') {
        errors.push('scheduleConcerns: item must be an object.');
        return null;
      }
      if (!isNonEmptyString(concern.description, 320))
        errors.push('scheduleConcerns: invalid description.');
      if (!isNonEmptyString(concern.affectedTarget, 160))
        errors.push('scheduleConcerns: invalid affectedTarget.');
      if (!IMPACT_SET.has(concern.impactLevel))
        errors.push('scheduleConcerns: invalid impactLevel.');
      if (!isNonEmptyString(concern.scheduleImpact, 260))
        errors.push('scheduleConcerns: invalid scheduleImpact.');
      if (!isNonEmptyString(concern.mitigation, 280))
        errors.push('scheduleConcerns: invalid mitigation.');

      return {
        description: String(concern.description || '').trim(),
        affectedTarget: String(concern.affectedTarget || '').trim(),
        impactLevel: concern.impactLevel,
        scheduleImpact: String(concern.scheduleImpact || '').trim(),
        mitigation: String(concern.mitigation || '').trim(),
      };
    })
    .filter(Boolean);

  const conf = raw.confidence;
  let confidence = { level: 'Medium', explanation: '' };
  if (!conf || typeof conf !== 'object') {
    errors.push('confidence must be an object.');
  } else {
    if (!CONFIDENCE_SET.has(conf.level)) errors.push('confidence.level is invalid.');
    if (!isNonEmptyString(conf.explanation, 400)) errors.push('confidence.explanation is invalid.');
    confidence = {
      level: conf.level,
      explanation: String(conf.explanation || '').trim(),
    };
  }

  if (errors.length > 0) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI provider returned an incomplete or invalid timeline estimation payload.',
      502,
      errors.slice(0, 12)
    );
  }

  return {
    projectSummary: {
      projectName: ps.projectName.trim(),
      recommendedStack: ps.recommendedStack.trim(),
      estimationBasis: ps.estimationBasis.trim(),
      calendarTimeNote: ps.calendarTimeNote.trim(),
    },
    overallEstimate,
    effortSummary,
    taskEstimates,
    stageEstimates,
    dependencies,
    teamScenarios,
    assumptions,
    scheduleConcerns,
    confidence,
  };
}
