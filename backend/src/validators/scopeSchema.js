import { AppError, ErrorCodes } from '../utils/errors.js';
import { flattenRequirements } from './ambiguitySchema.js';
import { validateClassifyRequest } from './classificationSchema.js';

export const OBJECTIVE_TYPES = Object.freeze(['explicit', 'proposed']);
export const EVIDENCE_LEVELS = Object.freeze(['explicit', 'directly_implied', 'proposed']);
export const SCOPE_STATUSES = Object.freeze(['Confirmed', 'Proposed', 'Requires clarification']);
export const EXCLUSION_TYPES = Object.freeze([
  'explicit',
  'proposed_exclusion',
  'requires_clarification',
]);
export const DELIVERABLE_CATEGORIES = Object.freeze([
  'UI/UX design',
  'Frontend application',
  'Backend services',
  'Database implementation',
  'API integrations',
  'Authentication',
  'Testing',
  'Deployment',
  'Documentation',
  'Training or handover',
]);
export const QUESTION_PRIORITIES = Object.freeze(['Critical', 'Important', 'Optional']);
export const ANSWER_TYPES = Object.freeze([
  'Single choice',
  'Multiple choice',
  'Yes/No',
  'Short text',
  'Long text',
  'Numeric',
  'Date',
]);
export const DEPENDENCY_TYPES = Object.freeze([
  'Requirement dependency',
  'Technical dependency',
  'Business decision dependency',
  'External service dependency',
]);
export const DEPENDENCY_STATUSES = Object.freeze(['Confirmed', 'Pending decision', 'Proposed']);

const OBJECTIVE_TYPE_SET = new Set(OBJECTIVE_TYPES);
const EVIDENCE_SET = new Set(EVIDENCE_LEVELS);
const SCOPE_STATUS_SET = new Set(SCOPE_STATUSES);
const EXCLUSION_TYPE_SET = new Set(EXCLUSION_TYPES);
const DELIVERABLE_CATEGORY_SET = new Set(DELIVERABLE_CATEGORIES);
const QUESTION_PRIORITY_SET = new Set(QUESTION_PRIORITIES);
const ANSWER_TYPE_SET = new Set(ANSWER_TYPES);
const DEPENDENCY_TYPE_SET = new Set(DEPENDENCY_TYPES);
const DEPENDENCY_STATUS_SET = new Set(DEPENDENCY_STATUSES);

export const SCOPE_RESPONSE_SCHEMA = Object.freeze({
  type: 'object',
  additionalProperties: false,
  required: [
    'projectObjectives',
    'inScope',
    'outOfScope',
    'scopeBoundaries',
    'deliverables',
    'acceptanceCriteria',
    'clarificationQuestions',
    'dependencies',
  ],
  properties: {
    projectObjectives: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'title', 'description', 'type', 'relatedRequirementIds'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          type: { type: 'string', enum: [...OBJECTIVE_TYPES] },
          relatedRequirementIds: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    inScope: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'featureName',
          'description',
          'relatedRequirementIds',
          'evidenceLevel',
          'status',
        ],
        properties: {
          id: { type: 'string' },
          featureName: { type: 'string' },
          description: { type: 'string' },
          relatedRequirementIds: { type: 'array', items: { type: 'string' } },
          evidenceLevel: { type: 'string', enum: [...EVIDENCE_LEVELS] },
          status: { type: 'string', enum: [...SCOPE_STATUSES] },
        },
      },
    },
    outOfScope: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'featureName', 'description', 'exclusionType'],
        properties: {
          id: { type: 'string' },
          featureName: { type: 'string' },
          description: { type: 'string' },
          exclusionType: { type: 'string', enum: [...EXCLUSION_TYPES] },
        },
      },
    },
    scopeBoundaries: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['area', 'description'],
        properties: {
          area: {
            type: 'string',
            enum: ['Included', 'Undecided', 'Requires approval', 'Excluded'],
          },
          description: { type: 'string' },
        },
      },
    },
    deliverables: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'title',
          'description',
          'category',
          'relatedRequirementIds',
          'status',
          'completionDescription',
        ],
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          category: { type: 'string', enum: [...DELIVERABLE_CATEGORIES] },
          relatedRequirementIds: { type: 'array', items: { type: 'string' } },
          status: { type: 'string', enum: [...SCOPE_STATUSES] },
          completionDescription: { type: 'string' },
        },
      },
    },
    acceptanceCriteria: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'criterion', 'relatedDeliverableId', 'relatedRequirementIds', 'status'],
        properties: {
          id: { type: 'string' },
          criterion: { type: 'string' },
          relatedDeliverableId: { type: ['string', 'null'] },
          relatedRequirementIds: { type: 'array', items: { type: 'string' } },
          status: { type: 'string', enum: [...SCOPE_STATUSES] },
        },
      },
    },
    clarificationQuestions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'question',
          'whyItMatters',
          'relatedFindingIds',
          'relatedRequirementIds',
          'priority',
          'answerType',
        ],
        properties: {
          id: { type: 'string' },
          question: { type: 'string' },
          whyItMatters: { type: 'string' },
          relatedFindingIds: { type: 'array', items: { type: 'string' } },
          relatedRequirementIds: { type: 'array', items: { type: 'string' } },
          priority: { type: 'string', enum: [...QUESTION_PRIORITIES] },
          answerType: { type: 'string', enum: [...ANSWER_TYPES] },
        },
      },
    },
    dependencies: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'dependentItem', 'prerequisiteItem', 'explanation', 'type', 'status'],
        properties: {
          id: { type: 'string' },
          dependentItem: { type: 'string' },
          prerequisiteItem: { type: 'string' },
          explanation: { type: 'string' },
          type: { type: 'string', enum: [...DEPENDENCY_TYPES] },
          status: { type: 'string', enum: [...DEPENDENCY_STATUSES] },
        },
      },
    },
  },
});

const BOUNDARY_AREAS = new Set(['Included', 'Undecided', 'Requires approval', 'Excluded']);
const MAX_ITEMS = 25;

function isNonEmptyString(value, maxLen = 450) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLen;
}

function collectFindingIds(ambiguityAnalysis) {
  const idSet = new Set();
  if (!ambiguityAnalysis || typeof ambiguityAnalysis !== 'object') return idSet;
  for (const key of ['ambiguities', 'missingInformation']) {
    const list = ambiguityAnalysis[key];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (item && typeof item.id === 'string' && item.id.trim()) {
        idSet.add(item.id.trim());
      }
    }
  }
  return idSet;
}

/**
 * Validates incoming POST /api/analyze-scope request payload.
 */
export function validateScopeRequest(body) {
  const { projectName, projectDescription } = validateClassifyRequest(body);

  if (
    !body.requirements ||
    typeof body.requirements !== 'object' ||
    Array.isArray(body.requirements)
  ) {
    throw new AppError(
      ErrorCodes.VALIDATION_ERROR,
      'requirements object from Phase 4 analysis is required.',
      400
    );
  }

  const { items: flatRequirements, idSet: knownRequirementIds } = flattenRequirements(
    body.requirements
  );

  let ambiguityAnalysis = null;
  if (body.ambiguityAnalysis !== undefined && body.ambiguityAnalysis !== null) {
    if (typeof body.ambiguityAnalysis !== 'object' || Array.isArray(body.ambiguityAnalysis)) {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        'ambiguityAnalysis must be an object when provided.',
        400
      );
    }
    ambiguityAnalysis = body.ambiguityAnalysis;
  }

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

  return {
    projectName,
    projectDescription,
    classification,
    requirements: body.requirements,
    flatRequirements,
    knownRequirementIds,
    ambiguityAnalysis,
    knownFindingIds: collectFindingIds(ambiguityAnalysis),
  };
}

function validateId(rawId, seenIds, errors, sectionName) {
  if (!isNonEmptyString(rawId, 30)) {
    errors.push(`${sectionName}: missing or invalid id.`);
    return '';
  }
  const id = rawId.trim();
  if (seenIds.has(id)) {
    errors.push(`${sectionName}: duplicate id "${id}".`);
  } else {
    seenIds.add(id);
  }
  return id;
}

function validateRefIds(ids, allowedSet, errors, sectionName, fieldName) {
  if (!Array.isArray(ids)) {
    errors.push(`${sectionName}: ${fieldName} must be an array.`);
    return [];
  }
  const out = [];
  for (const raw of ids) {
    if (!isNonEmptyString(raw, 30)) {
      errors.push(`${sectionName}: invalid ID in ${fieldName}.`);
      continue;
    }
    const id = raw.trim();
    if (!allowedSet.has(id)) {
      errors.push(`${sectionName}: unknown reference "${id}" in ${fieldName}.`);
      continue;
    }
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

/**
 * Strictly validates Gemini's scope, deliverables, acceptance criteria, questions, and dependencies.
 */
export function validateScopeOutput(
  raw,
  { knownRequirementIds = new Set(), knownFindingIds = new Set() } = {}
) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI scope analysis response must be a JSON object.',
      502
    );
  }

  const errors = [];
  const seenIds = new Set();

  const arrayKeys = [
    'projectObjectives',
    'inScope',
    'outOfScope',
    'scopeBoundaries',
    'deliverables',
    'acceptanceCriteria',
    'clarificationQuestions',
    'dependencies',
  ];
  for (const key of arrayKeys) {
    if (!Array.isArray(raw[key]) || raw[key].length > MAX_ITEMS) {
      errors.push(`${key} must be an array within item limits.`);
    }
  }

  const projectObjectives = (Array.isArray(raw.projectObjectives) ? raw.projectObjectives : [])
    .map((item) => {
      if (!item || typeof item !== 'object') {
        errors.push('projectObjectives: item must be an object.');
        return null;
      }
      const id = validateId(item.id, seenIds, errors, 'projectObjectives');
      if (!isNonEmptyString(item.title, 140)) errors.push('projectObjectives: invalid title.');
      if (!isNonEmptyString(item.description, 400))
        errors.push('projectObjectives: invalid description.');
      if (!OBJECTIVE_TYPE_SET.has(item.type)) errors.push('projectObjectives: invalid type.');
      const relatedRequirementIds = validateRefIds(
        item.relatedRequirementIds,
        knownRequirementIds,
        errors,
        'projectObjectives',
        'relatedRequirementIds'
      );
      return {
        id,
        title: String(item.title || '').trim(),
        description: String(item.description || '').trim(),
        type: item.type,
        relatedRequirementIds,
      };
    })
    .filter(Boolean);

  const inScope = (Array.isArray(raw.inScope) ? raw.inScope : [])
    .map((item) => {
      if (!item || typeof item !== 'object') {
        errors.push('inScope: item must be an object.');
        return null;
      }
      const id = validateId(item.id, seenIds, errors, 'inScope');
      if (!isNonEmptyString(item.featureName, 140)) errors.push('inScope: invalid featureName.');
      if (!isNonEmptyString(item.description, 400)) errors.push('inScope: invalid description.');
      if (!EVIDENCE_SET.has(item.evidenceLevel)) errors.push('inScope: invalid evidenceLevel.');
      if (!SCOPE_STATUS_SET.has(item.status)) errors.push('inScope: invalid status.');
      const relatedRequirementIds = validateRefIds(
        item.relatedRequirementIds,
        knownRequirementIds,
        errors,
        'inScope',
        'relatedRequirementIds'
      );
      return {
        id,
        featureName: String(item.featureName || '').trim(),
        description: String(item.description || '').trim(),
        relatedRequirementIds,
        evidenceLevel: item.evidenceLevel,
        status: item.status,
      };
    })
    .filter(Boolean);

  const outOfScope = (Array.isArray(raw.outOfScope) ? raw.outOfScope : [])
    .map((item) => {
      if (!item || typeof item !== 'object') {
        errors.push('outOfScope: item must be an object.');
        return null;
      }
      const id = validateId(item.id, seenIds, errors, 'outOfScope');
      if (!isNonEmptyString(item.featureName, 140)) errors.push('outOfScope: invalid featureName.');
      if (!isNonEmptyString(item.description, 400)) errors.push('outOfScope: invalid description.');
      if (!EXCLUSION_TYPE_SET.has(item.exclusionType))
        errors.push('outOfScope: invalid exclusionType.');
      return {
        id,
        featureName: String(item.featureName || '').trim(),
        description: String(item.description || '').trim(),
        exclusionType: item.exclusionType,
      };
    })
    .filter(Boolean);

  const scopeBoundaries = (Array.isArray(raw.scopeBoundaries) ? raw.scopeBoundaries : [])
    .map((item) => {
      if (!item || typeof item !== 'object') {
        errors.push('scopeBoundaries: item must be an object.');
        return null;
      }
      if (!BOUNDARY_AREAS.has(item.area)) errors.push('scopeBoundaries: invalid area.');
      if (!isNonEmptyString(item.description, 450))
        errors.push('scopeBoundaries: invalid description.');
      return {
        area: item.area,
        description: String(item.description || '').trim(),
      };
    })
    .filter(Boolean);

  const deliverableIds = new Set();
  const deliverables = (Array.isArray(raw.deliverables) ? raw.deliverables : [])
    .map((item) => {
      if (!item || typeof item !== 'object') {
        errors.push('deliverables: item must be an object.');
        return null;
      }
      const id = validateId(item.id, seenIds, errors, 'deliverables');
      if (id) deliverableIds.add(id);
      if (!isNonEmptyString(item.title, 140)) errors.push('deliverables: invalid title.');
      if (!isNonEmptyString(item.description, 400))
        errors.push('deliverables: invalid description.');
      if (!DELIVERABLE_CATEGORY_SET.has(item.category))
        errors.push('deliverables: invalid category.');
      if (!SCOPE_STATUS_SET.has(item.status)) errors.push('deliverables: invalid status.');
      if (!isNonEmptyString(item.completionDescription, 350))
        errors.push('deliverables: invalid completionDescription.');
      const relatedRequirementIds = validateRefIds(
        item.relatedRequirementIds,
        knownRequirementIds,
        errors,
        'deliverables',
        'relatedRequirementIds'
      );
      return {
        id,
        title: String(item.title || '').trim(),
        description: String(item.description || '').trim(),
        category: item.category,
        relatedRequirementIds,
        status: item.status,
        completionDescription: String(item.completionDescription || '').trim(),
      };
    })
    .filter(Boolean);

  const acceptanceCriteria = (Array.isArray(raw.acceptanceCriteria) ? raw.acceptanceCriteria : [])
    .map((item) => {
      if (!item || typeof item !== 'object') {
        errors.push('acceptanceCriteria: item must be an object.');
        return null;
      }
      const id = validateId(item.id, seenIds, errors, 'acceptanceCriteria');
      if (!isNonEmptyString(item.criterion, 350))
        errors.push('acceptanceCriteria: invalid criterion.');
      if (item.relatedDeliverableId !== null) {
        if (
          !isNonEmptyString(item.relatedDeliverableId, 30) ||
          !deliverableIds.has(item.relatedDeliverableId.trim())
        ) {
          errors.push(
            `acceptanceCriteria: unknown relatedDeliverableId "${item.relatedDeliverableId}".`
          );
        }
      }
      if (!SCOPE_STATUS_SET.has(item.status)) errors.push('acceptanceCriteria: invalid status.');
      const relatedRequirementIds = validateRefIds(
        item.relatedRequirementIds,
        knownRequirementIds,
        errors,
        'acceptanceCriteria',
        'relatedRequirementIds'
      );
      return {
        id,
        criterion: String(item.criterion || '').trim(),
        relatedDeliverableId:
          item.relatedDeliverableId === null ? null : String(item.relatedDeliverableId).trim(),
        relatedRequirementIds,
        status: item.status,
      };
    })
    .filter(Boolean);

  const clarificationQuestions = (
    Array.isArray(raw.clarificationQuestions) ? raw.clarificationQuestions : []
  )
    .map((item) => {
      if (!item || typeof item !== 'object') {
        errors.push('clarificationQuestions: item must be an object.');
        return null;
      }
      const id = validateId(item.id, seenIds, errors, 'clarificationQuestions');
      if (!isNonEmptyString(item.question, 300))
        errors.push('clarificationQuestions: invalid question.');
      if (!isNonEmptyString(item.whyItMatters, 350))
        errors.push('clarificationQuestions: invalid whyItMatters.');
      if (!QUESTION_PRIORITY_SET.has(item.priority))
        errors.push('clarificationQuestions: invalid priority.');
      if (!ANSWER_TYPE_SET.has(item.answerType))
        errors.push('clarificationQuestions: invalid answerType.');
      const relatedFindingIds = validateRefIds(
        item.relatedFindingIds,
        knownFindingIds,
        errors,
        'clarificationQuestions',
        'relatedFindingIds'
      );
      const relatedRequirementIds = validateRefIds(
        item.relatedRequirementIds,
        knownRequirementIds,
        errors,
        'clarificationQuestions',
        'relatedRequirementIds'
      );
      return {
        id,
        question: String(item.question || '').trim(),
        whyItMatters: String(item.whyItMatters || '').trim(),
        relatedFindingIds,
        relatedRequirementIds,
        priority: item.priority,
        answerType: item.answerType,
      };
    })
    .filter(Boolean);

  const dependencies = (Array.isArray(raw.dependencies) ? raw.dependencies : [])
    .map((item) => {
      if (!item || typeof item !== 'object') {
        errors.push('dependencies: item must be an object.');
        return null;
      }
      const id = validateId(item.id, seenIds, errors, 'dependencies');
      if (!isNonEmptyString(item.dependentItem, 160))
        errors.push('dependencies: invalid dependentItem.');
      if (!isNonEmptyString(item.prerequisiteItem, 160))
        errors.push('dependencies: invalid prerequisiteItem.');
      if (!isNonEmptyString(item.explanation, 350))
        errors.push('dependencies: invalid explanation.');
      if (!DEPENDENCY_TYPE_SET.has(item.type)) errors.push('dependencies: invalid type.');
      if (!DEPENDENCY_STATUS_SET.has(item.status)) errors.push('dependencies: invalid status.');
      return {
        id,
        dependentItem: String(item.dependentItem || '').trim(),
        prerequisiteItem: String(item.prerequisiteItem || '').trim(),
        explanation: String(item.explanation || '').trim(),
        type: item.type,
        status: item.status,
      };
    })
    .filter(Boolean);

  if (errors.length > 0) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI provider returned an incomplete or invalid scope analysis payload.',
      502,
      errors.slice(0, 12)
    );
  }

  return {
    projectObjectives,
    inScope,
    outOfScope,
    scopeBoundaries,
    deliverables,
    acceptanceCriteria,
    clarificationQuestions,
    dependencies,
  };
}
