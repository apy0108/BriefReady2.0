import { AppError, ErrorCodes } from '../utils/errors.js';
import { flattenRequirements } from './ambiguitySchema.js';
import { validateClassifyRequest } from './classificationSchema.js';

export const DURATION_UNITS = Object.freeze(['hours', 'days', 'weeks']);
export const ROADMAP_PRIORITIES = Object.freeze(['Critical', 'High', 'Medium', 'Low']);
export const DECISION_STATUSES = Object.freeze([
  'Pending decision',
  'External prerequisite',
  'Blocked',
  'Resolved',
]);

export const DECISION_CATEGORIES = Object.freeze([
  'Client decision',
  'External dependency',
  'Technical prerequisite',
]);

const UNIT_SET = new Set(DURATION_UNITS);
const PRIORITY_SET = new Set(ROADMAP_PRIORITIES);
const DECISION_STATUS_SET = new Set(DECISION_STATUSES);
const DECISION_CATEGORY_SET = new Set(DECISION_CATEGORIES);

export const ROADMAP_RESPONSE_SCHEMA = Object.freeze({
  type: 'object',
  additionalProperties: false,
  required: [
    'projectSummary',
    'milestones',
    'tasks',
    'parallelWorkGroups',
    'externalDependencies',
    'unresolvedDecisions',
    'scheduleNotes',
  ],
  properties: {
    projectSummary: {
      type: 'object',
      additionalProperties: false,
      required: ['projectName', 'recommendedStack', 'overview', 'sequencingRationale'],
      properties: {
        projectName: { type: 'string' },
        recommendedStack: { type: 'string' },
        overview: { type: 'string' },
        sequencingRationale: { type: 'string' },
      },
    },
    milestones: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'milestoneId',
          'name',
          'objective',
          'description',
          'sequence',
          'startPeriod',
          'endPeriod',
          'duration',
          'durationUnit',
          'taskIds',
          'deliverableIds',
          'acceptanceCriteria',
          'completionDefinition',
          'dependencies',
          'notes',
        ],
        properties: {
          milestoneId: { type: 'string' },
          name: { type: 'string' },
          objective: { type: 'string' },
          description: { type: 'string' },
          sequence: { type: 'number' },
          startPeriod: { type: 'string', description: 'Relative period e.g. "Week 1".' },
          endPeriod: { type: 'string', description: 'Relative period e.g. "Week 2".' },
          duration: { type: 'number' },
          durationUnit: { type: 'string', enum: [...DURATION_UNITS] },
          taskIds: { type: 'array', items: { type: 'string' } },
          deliverableIds: { type: 'array', items: { type: 'string' } },
          acceptanceCriteria: { type: 'array', items: { type: 'string' } },
          completionDefinition: { type: 'string' },
          dependencies: { type: 'array', items: { type: 'string' } },
          notes: { type: 'string' },
        },
      },
    },
    tasks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'taskId',
          'name',
          'description',
          'milestoneId',
          'sourceTimelineTaskId',
          'isAdditionalTask',
          'additionalTaskReason',
          'requirementIds',
          'deliverableIds',
          'dependencyIds',
          'priority',
          'sequence',
          'expectedOutput',
          'completionCriteria',
        ],
        properties: {
          taskId: { type: 'string' },
          name: { type: 'string' },
          description: { type: 'string' },
          milestoneId: { type: 'string' },
          sourceTimelineTaskId: { type: ['string', 'null'] },
          isAdditionalTask: { type: 'boolean' },
          additionalTaskReason: { type: 'string' },
          requirementIds: { type: 'array', items: { type: 'string' } },
          deliverableIds: { type: 'array', items: { type: 'string' } },
          dependencyIds: { type: 'array', items: { type: 'string' } },
          priority: { type: 'string', enum: [...ROADMAP_PRIORITIES] },
          sequence: { type: 'number' },
          expectedOutput: { type: 'string' },
          completionCriteria: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    parallelWorkGroups: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'groupId',
          'name',
          'taskIds',
          'startingConditions',
          'integrationDependencies',
          'coordinationNotes',
        ],
        properties: {
          groupId: { type: 'string' },
          name: { type: 'string' },
          taskIds: { type: 'array', items: { type: 'string' } },
          startingConditions: { type: 'string' },
          integrationDependencies: { type: 'string' },
          coordinationNotes: { type: 'string' },
        },
      },
    },
    externalDependencies: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'description',
          'category',
          'relatedDecisionId',
          'affectedMilestoneId',
          'affectedTaskIds',
          'status',
          'requiredAction',
          'scheduleImpact',
        ],
        properties: {
          id: { type: 'string' },
          description: { type: 'string' },
          category: { type: 'string', enum: [...DECISION_CATEGORIES] },
          relatedDecisionId: { type: ['string', 'null'] },
          affectedMilestoneId: { type: ['string', 'null'] },
          affectedTaskIds: { type: 'array', items: { type: 'string' } },
          status: { type: 'string', enum: [...DECISION_STATUSES] },
          requiredAction: { type: 'string' },
          scheduleImpact: { type: 'string' },
        },
      },
    },
    unresolvedDecisions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'description',
          'category',
          'affectedMilestoneId',
          'affectedTaskIds',
          'status',
          'requiredAction',
          'scheduleImpact',
        ],
        properties: {
          id: { type: 'string' },
          description: { type: 'string' },
          category: { type: 'string', enum: [...DECISION_CATEGORIES] },
          affectedMilestoneId: { type: ['string', 'null'] },
          affectedTaskIds: { type: 'array', items: { type: 'string' } },
          status: { type: 'string', enum: [...DECISION_STATUSES] },
          requiredAction: { type: 'string' },
          scheduleImpact: { type: 'string' },
        },
      },
    },
    scheduleNotes: {
      type: 'array',
      items: { type: 'string' },
    },
  },
});

function isNonEmptyString(value, maxLen = 500) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLen;
}

function isPositiveNumber(value, max = 500) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= max;
}

function cleanStringArray(arr, errors, label, { min = 0, max = 12, maxLen = 280 } = {}) {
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

function collectIds(list, key = 'id') {
  const set = new Set();
  if (!Array.isArray(list)) return set;
  for (const item of list) {
    if (item && typeof item[key] === 'string' && item[key].trim()) {
      set.add(item[key].trim());
    }
  }
  return set;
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

/**
 * Validates incoming POST /api/generate-roadmap request payload.
 */
export function validateRoadmapRequest(body) {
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

  const timelineAnalysis =
    body.timelineAnalysis &&
    typeof body.timelineAnalysis === 'object' &&
    !Array.isArray(body.timelineAnalysis)
      ? body.timelineAnalysis
      : null;

  return {
    projectName,
    projectDescription,
    classification,
    requirements,
    flatRequirements,
    knownRequirementIds,
    ambiguityAnalysis,
    scopeAnalysis,
    knownDeliverableIds: collectIds(scopeAnalysis?.deliverables),
    technologyAnalysis,
    timelineAnalysis,
    knownTimelineTaskIds: collectIds(timelineAnalysis?.taskEstimates),
  };
}

/**
 * Strictly validates Gemini's roadmap JSON before deterministic scheduling & cycle checks.
 */
export function validateRoadmapOutput(
  raw,
  {
    knownRequirementIds = new Set(),
    knownDeliverableIds = new Set(),
    knownTimelineTaskIds = new Set(),
  } = {}
) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI roadmap response must be a JSON object.',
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
    if (!isNonEmptyString(ps.overview, 500)) errors.push('Invalid projectSummary.overview.');
    if (!isNonEmptyString(ps.sequencingRationale, 450))
      errors.push('Invalid projectSummary.sequencingRationale.');
  }

  const seenMilestoneIds = new Set();
  const rawMilestones = Array.isArray(raw.milestones) ? raw.milestones : [];
  if (!Array.isArray(raw.milestones) || rawMilestones.length > 15) {
    errors.push('milestones must be an array with at most 15 milestones.');
  }

  const milestones = rawMilestones
    .map((m) => {
      if (!m || typeof m !== 'object') {
        errors.push('milestones: item must be an object.');
        return null;
      }
      const id = isNonEmptyString(m.milestoneId, 30) ? m.milestoneId.trim() : '';
      if (!id) errors.push('milestones: missing milestoneId.');
      else if (seenMilestoneIds.has(id)) errors.push(`milestones: duplicate milestoneId "${id}".`);
      else seenMilestoneIds.add(id);

      if (!isNonEmptyString(m.name, 140)) errors.push(`milestones.${id}: invalid name.`);
      if (!isNonEmptyString(m.objective, 320)) errors.push(`milestones.${id}: invalid objective.`);
      if (!isNonEmptyString(m.description, 450))
        errors.push(`milestones.${id}: invalid description.`);
      if (!isPositiveNumber(m.sequence, 50)) errors.push(`milestones.${id}: invalid sequence.`);
      if (!isNonEmptyString(m.startPeriod, 60))
        errors.push(`milestones.${id}: invalid startPeriod.`);
      if (!isNonEmptyString(m.endPeriod, 60)) errors.push(`milestones.${id}: invalid endPeriod.`);
      if (!isPositiveNumber(m.duration, 200)) errors.push(`milestones.${id}: invalid duration.`);
      if (!UNIT_SET.has(m.durationUnit))
        errors.push(`milestones.${id}: invalid durationUnit "${m.durationUnit}".`);
      if (!isNonEmptyString(m.completionDefinition, 350))
        errors.push(`milestones.${id}: invalid completionDefinition.`);
      if (typeof m.notes !== 'string' || m.notes.length > 350)
        errors.push(`milestones.${id}: invalid notes.`);

      return {
        milestoneId: id,
        name: String(m.name || '').trim(),
        objective: String(m.objective || '').trim(),
        description: String(m.description || '').trim(),
        sequence: Math.round(Number(m.sequence)),
        startPeriod: String(m.startPeriod || '').trim(),
        endPeriod: String(m.endPeriod || '').trim(),
        duration: Number(m.duration),
        durationUnit: m.durationUnit,
        taskIds: Array.isArray(m.taskIds) ? m.taskIds : [],
        deliverableIds: validateRefs(
          m.deliverableIds,
          knownDeliverableIds,
          errors,
          `milestones.${id}`,
          'deliverableIds'
        ),
        acceptanceCriteria: cleanStringArray(
          m.acceptanceCriteria,
          errors,
          `milestones.${id}.acceptanceCriteria`,
          { min: 0, max: 8, maxLen: 260 }
        ),
        completionDefinition: String(m.completionDefinition || '').trim(),
        dependencies: Array.isArray(m.dependencies) ? m.dependencies : [],
        notes: String(m.notes || '').trim(),
      };
    })
    .filter(Boolean);

  const seenTaskIds = new Set();
  const rawTasks = Array.isArray(raw.tasks) ? raw.tasks : [];
  if (!Array.isArray(raw.tasks) || rawTasks.length > 40) {
    errors.push('tasks must be an array with at most 40 tasks.');
  }

  const tasks = rawTasks
    .map((t) => {
      if (!t || typeof t !== 'object') {
        errors.push('tasks: item must be an object.');
        return null;
      }
      const id = isNonEmptyString(t.taskId, 30) ? t.taskId.trim() : '';
      if (!id) errors.push('tasks: missing taskId.');
      else if (seenTaskIds.has(id)) errors.push(`tasks: duplicate taskId "${id}".`);
      else seenTaskIds.add(id);

      if (!isNonEmptyString(t.name, 140)) errors.push(`tasks.${id}: invalid name.`);
      if (!isNonEmptyString(t.description, 400)) errors.push(`tasks.${id}: invalid description.`);

      const msId = isNonEmptyString(t.milestoneId, 30) ? t.milestoneId.trim() : '';
      if (!msId || !seenMilestoneIds.has(msId)) {
        errors.push(`tasks.${id}: unknown milestoneId "${msId}".`);
      }

      let sourceTimelineTaskId = null;
      if (t.sourceTimelineTaskId !== null && t.sourceTimelineTaskId !== undefined) {
        if (!isNonEmptyString(t.sourceTimelineTaskId, 30)) {
          errors.push(`tasks.${id}: invalid sourceTimelineTaskId.`);
        } else {
          const ref = t.sourceTimelineTaskId.trim();
          if (knownTimelineTaskIds.size > 0 && !knownTimelineTaskIds.has(ref)) {
            errors.push(`tasks.${id}: unknown Phase 8 task reference "${ref}".`);
          } else {
            sourceTimelineTaskId = ref;
          }
        }
      }

      if (typeof t.isAdditionalTask !== 'boolean') {
        errors.push(`tasks.${id}: isAdditionalTask must be boolean.`);
      }
      if (typeof t.additionalTaskReason !== 'string' || t.additionalTaskReason.length > 260) {
        errors.push(`tasks.${id}: invalid additionalTaskReason.`);
      }
      if (!PRIORITY_SET.has(t.priority))
        errors.push(`tasks.${id}: invalid priority "${t.priority}".`);
      if (!isPositiveNumber(t.sequence, 100)) errors.push(`tasks.${id}: invalid sequence.`);
      if (!isNonEmptyString(t.expectedOutput, 260))
        errors.push(`tasks.${id}: invalid expectedOutput.`);

      return {
        taskId: id,
        name: String(t.name || '').trim(),
        description: String(t.description || '').trim(),
        milestoneId: msId,
        sourceTimelineTaskId,
        isAdditionalTask: Boolean(t.isAdditionalTask),
        additionalTaskReason: String(t.additionalTaskReason || '').trim(),
        requirementIds: validateRefs(
          t.requirementIds,
          knownRequirementIds,
          errors,
          `tasks.${id}`,
          'requirementIds'
        ),
        deliverableIds: validateRefs(
          t.deliverableIds,
          knownDeliverableIds,
          errors,
          `tasks.${id}`,
          'deliverableIds'
        ),
        dependencyIds: Array.isArray(t.dependencyIds) ? t.dependencyIds : [],
        priority: t.priority,
        sequence: Math.round(Number(t.sequence)),
        expectedOutput: String(t.expectedOutput || '').trim(),
        completionCriteria: cleanStringArray(
          t.completionCriteria,
          errors,
          `tasks.${id}.completionCriteria`,
          { min: 0, max: 6, maxLen: 220 }
        ),
      };
    })
    .filter(Boolean);

  // Validate taskIds and milestone dependencies after all IDs are collected.
  for (const ms of milestones) {
    ms.taskIds = validateRefs(
      ms.taskIds,
      seenTaskIds,
      errors,
      `milestones.${ms.milestoneId}`,
      'taskIds'
    );
    ms.dependencies = validateRefs(
      ms.dependencies,
      seenMilestoneIds,
      errors,
      `milestones.${ms.milestoneId}`,
      'dependencies'
    ).filter((d) => d !== ms.milestoneId);
  }

  for (const task of tasks) {
    task.dependencyIds = validateRefs(
      task.dependencyIds,
      seenTaskIds,
      errors,
      `tasks.${task.taskId}`,
      'dependencyIds'
    );
    if (task.dependencyIds.includes(task.taskId)) {
      errors.push(`tasks.${task.taskId}: task cannot depend on itself.`);
    }
  }

  const seenGroupIds = new Set();
  const parallelWorkGroups = (Array.isArray(raw.parallelWorkGroups) ? raw.parallelWorkGroups : [])
    .map((g) => {
      if (!g || typeof g !== 'object') {
        errors.push('parallelWorkGroups: item must be an object.');
        return null;
      }
      const id = isNonEmptyString(g.groupId, 30) ? g.groupId.trim() : '';
      if (!id) errors.push('parallelWorkGroups: missing groupId.');
      else if (seenGroupIds.has(id)) errors.push(`parallelWorkGroups: duplicate groupId "${id}".`);
      else seenGroupIds.add(id);

      if (!isNonEmptyString(g.name, 140)) errors.push(`parallelWorkGroups.${id}: invalid name.`);
      if (!isNonEmptyString(g.startingConditions, 280))
        errors.push(`parallelWorkGroups.${id}: invalid startingConditions.`);
      if (!isNonEmptyString(g.integrationDependencies, 280))
        errors.push(`parallelWorkGroups.${id}: invalid integrationDependencies.`);
      if (!isNonEmptyString(g.coordinationNotes, 280))
        errors.push(`parallelWorkGroups.${id}: invalid coordinationNotes.`);

      return {
        groupId: id,
        name: String(g.name || '').trim(),
        taskIds: validateRefs(
          g.taskIds,
          seenTaskIds,
          errors,
          `parallelWorkGroups.${id}`,
          'taskIds'
        ),
        startingConditions: String(g.startingConditions || '').trim(),
        integrationDependencies: String(g.integrationDependencies || '').trim(),
        coordinationNotes: String(g.coordinationNotes || '').trim(),
      };
    })
    .filter(Boolean);

  function validateIssueList(list, sectionName, defaultCategory) {
    const seen = new Set();
    return (Array.isArray(list) ? list : [])
      .map((item) => {
        if (!item || typeof item !== 'object') {
          errors.push(`${sectionName}: item must be an object.`);
          return null;
        }
        const id = isNonEmptyString(item.id, 30) ? item.id.trim() : '';
        if (!id) errors.push(`${sectionName}: missing id.`);
        else if (seen.has(id)) errors.push(`${sectionName}: duplicate id "${id}".`);
        else seen.add(id);

        let affectedMs = null;
        if (item.affectedMilestoneId !== null && item.affectedMilestoneId !== undefined) {
          if (!isNonEmptyString(item.affectedMilestoneId, 30)) {
            errors.push(`${sectionName}.${id}: invalid affectedMilestoneId.`);
          } else {
            const ref = item.affectedMilestoneId.trim();
            if (!seenMilestoneIds.has(ref)) {
              errors.push(`${sectionName}.${id}: unknown affectedMilestoneId "${ref}".`);
            } else {
              affectedMs = ref;
            }
          }
        }

        const rawCategory = item.category ?? defaultCategory;
        if (!DECISION_CATEGORY_SET.has(rawCategory)) {
          errors.push(`${sectionName}.${id}: invalid category "${rawCategory}".`);
        }

        const relatedDecisionId =
          sectionName === 'externalDependencies' &&
          typeof item.relatedDecisionId === 'string' &&
          item.relatedDecisionId.trim()
            ? item.relatedDecisionId.trim()
            : null;

        if (!isNonEmptyString(item.description, 320))
          errors.push(`${sectionName}.${id}: invalid description.`);
        if (!DECISION_STATUS_SET.has(item.status))
          errors.push(`${sectionName}.${id}: invalid status "${item.status}".`);
        if (!isNonEmptyString(item.requiredAction, 300))
          errors.push(`${sectionName}.${id}: invalid requiredAction.`);
        if (!isNonEmptyString(item.scheduleImpact, 280))
          errors.push(`${sectionName}.${id}: invalid scheduleImpact.`);

        return {
          id,
          description: String(item.description || '').trim(),
          category: DECISION_CATEGORY_SET.has(rawCategory) ? rawCategory : defaultCategory,
          ...(sectionName === 'externalDependencies' ? { relatedDecisionId } : {}),
          affectedMilestoneId: affectedMs,
          affectedTaskIds: validateRefs(
            item.affectedTaskIds,
            seenTaskIds,
            errors,
            `${sectionName}.${id}`,
            'affectedTaskIds'
          ),
          status: item.status,
          requiredAction: String(item.requiredAction || '').trim(),
          scheduleImpact: String(item.scheduleImpact || '').trim(),
        };
      })
      .filter(Boolean);
  }

  const externalDependencies = validateIssueList(
    raw.externalDependencies,
    'externalDependencies',
    'External dependency'
  );
  const unresolvedDecisions = validateIssueList(
    raw.unresolvedDecisions,
    'unresolvedDecisions',
    'Client decision'
  );
  const scheduleNotes = cleanStringArray(raw.scheduleNotes, errors, 'scheduleNotes', {
    min: 0,
    max: 10,
    maxLen: 280,
  });

  if (errors.length > 0) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI provider returned an incomplete or invalid roadmap payload.',
      502,
      errors.slice(0, 12)
    );
  }

  return {
    projectSummary: {
      projectName: ps.projectName.trim(),
      recommendedStack: ps.recommendedStack.trim(),
      overview: ps.overview.trim(),
      sequencingRationale: ps.sequencingRationale.trim(),
    },
    milestones,
    tasks,
    parallelWorkGroups,
    externalDependencies,
    unresolvedDecisions,
    scheduleNotes,
  };
}
