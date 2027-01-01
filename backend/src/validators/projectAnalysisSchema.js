import { AppError, ErrorCodes } from '../utils/errors.js';
import { flattenRequirements } from './ambiguitySchema.js';
import { validateClassifyRequest } from './classificationSchema.js';

export const COMPLEXITY_FACTOR_KEYS = Object.freeze([
  'functional',
  'nonFunctional',
  'architecture',
  'technology',
  'integration',
  'dataAndDatabase',
  'security',
  'userAndRole',
  'infrastructure',
  'developmentAndTesting',
]);

export const COMPLEXITY_WEIGHTS = Object.freeze({
  functional: 0.16,
  nonFunctional: 0.08,
  architecture: 0.12,
  technology: 0.1,
  integration: 0.12,
  dataAndDatabase: 0.1,
  security: 0.1,
  userAndRole: 0.06,
  infrastructure: 0.06,
  developmentAndTesting: 0.1,
});

export const CORE_FEASIBILITY_DIMENSION_KEYS = Object.freeze([
  'technical',
  'schedule',
  'resource',
  'operational',
]);

export const FEASIBILITY_WEIGHTS = Object.freeze({
  technical: 0.35,
  schedule: 0.25,
  resource: 0.2,
  operational: 0.2,
});

export const ECONOMIC_FEASIBILITY_STATUSES = Object.freeze([
  'requires_further_information',
  'assessed',
]);

export const FEASIBILITY_CLASSIFICATIONS = Object.freeze([
  'Feasible',
  'Feasible with conditions',
  'Needs further validation',
  'Currently not feasible',
]);

export const CONSIDERATION_CATEGORIES = Object.freeze([
  'Third-party integration',
  'Technical uncertainty',
  'External dependency',
  'Offline & sync complexity',
  'Schedule constraint',
  'Requirement clarity',
  'Operational readiness',
]);

const FEAS_CLASS_SET = new Set(FEASIBILITY_CLASSIFICATIONS);
const ECON_STATUS_SET = new Set(ECONOMIC_FEASIBILITY_STATUSES);
const CONSIDERATION_CAT_SET = new Set(CONSIDERATION_CATEGORIES);

const FEAS_DIM_ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['score', 'explanation', 'evidence', 'limitations', 'recommendations'],
  properties: {
    score: { type: 'number', description: 'Unweighted 0-100 score.' },
    explanation: { type: 'string' },
    evidence: { type: 'array', items: { type: 'string' } },
    limitations: { type: 'array', items: { type: 'string' } },
    recommendations: { type: 'array', items: { type: 'string' } },
  },
};

export const PROJECT_ANALYSIS_RESPONSE_SCHEMA = Object.freeze({
  type: 'object',
  additionalProperties: false,
  required: ['complexity', 'feasibility', 'considerations'],
  properties: {
    complexity: {
      type: 'object',
      additionalProperties: false,
      required: [
        'factors',
        'components',
        'mainDrivers',
        'couldIncreaseComplexity',
        'couldReduceComplexity',
      ],
      properties: {
        factors: {
          type: 'object',
          additionalProperties: false,
          required: [...COMPLEXITY_FACTOR_KEYS],
          properties: Object.fromEntries(
            COMPLEXITY_FACTOR_KEYS.map((k) => [
              k,
              {
                type: 'object',
                additionalProperties: false,
                required: ['score', 'explanation'],
                properties: {
                  score: { type: 'number', description: 'Unweighted 0-100 score.' },
                  explanation: { type: 'string' },
                },
              },
            ])
          ),
        },
        components: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: [
              'name',
              'relatedRequirementIds',
              'score',
              'explanation',
              'challenges',
              'dependencies',
            ],
            properties: {
              name: { type: 'string' },
              relatedRequirementIds: { type: 'array', items: { type: 'string' } },
              score: { type: 'number' },
              explanation: { type: 'string' },
              challenges: { type: 'array', items: { type: 'string' } },
              dependencies: { type: 'array', items: { type: 'string' } },
            },
          },
        },
        mainDrivers: { type: 'array', items: { type: 'string' } },
        couldIncreaseComplexity: { type: 'array', items: { type: 'string' } },
        couldReduceComplexity: { type: 'array', items: { type: 'string' } },
      },
    },
    feasibility: {
      type: 'object',
      additionalProperties: false,
      required: ['dimensions', 'economic', 'classification', 'classificationReason'],
      properties: {
        dimensions: {
          type: 'object',
          additionalProperties: false,
          required: [...CORE_FEASIBILITY_DIMENSION_KEYS],
          properties: Object.fromEntries(
            CORE_FEASIBILITY_DIMENSION_KEYS.map((k) => [k, FEAS_DIM_ITEM_SCHEMA])
          ),
        },
        economic: {
          type: 'object',
          additionalProperties: false,
          required: [
            'status',
            'score',
            'explanation',
            'evidence',
            'limitations',
            'recommendations',
          ],
          properties: {
            status: { type: 'string', enum: [...ECONOMIC_FEASIBILITY_STATUSES] },
            score: { type: ['number', 'null'] },
            explanation: { type: 'string' },
            evidence: { type: 'array', items: { type: 'string' } },
            limitations: { type: 'array', items: { type: 'string' } },
            recommendations: { type: 'array', items: { type: 'string' } },
          },
        },
        classification: { type: 'string', enum: [...FEASIBILITY_CLASSIFICATIONS] },
        classificationReason: { type: 'string' },
      },
    },
    considerations: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'topic',
          'category',
          'detail',
          'recommendation',
          'requirementIds',
          'deliverableIds',
          'taskIds',
          'affectedMilestoneIds',
        ],
        properties: {
          topic: { type: 'string' },
          category: { type: 'string', enum: [...CONSIDERATION_CATEGORIES] },
          detail: { type: 'string' },
          recommendation: { type: 'string' },
          requirementIds: { type: 'array', items: { type: 'string' } },
          deliverableIds: { type: 'array', items: { type: 'string' } },
          taskIds: { type: 'array', items: { type: 'string' } },
          affectedMilestoneIds: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
});

function isNonEmptyString(value, maxLen = 500) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLen;
}

function isRangeNumber(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function cleanStringArray(arr, errors, label, { min = 0, max = 10, maxLen = 280 } = {}) {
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
 * Validates incoming POST /api/analyze-project request payload.
 */
export function validateProjectAnalysisRequest(body) {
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

  const roadmapAnalysis =
    body.roadmapAnalysis &&
    typeof body.roadmapAnalysis === 'object' &&
    !Array.isArray(body.roadmapAnalysis)
      ? body.roadmapAnalysis
      : null;

  const knownTaskIds = new Set([
    ...collectIds(timelineAnalysis?.taskEstimates, 'id'),
    ...collectIds(roadmapAnalysis?.tasks, 'taskId'),
  ]);

  return {
    projectName,
    projectDescription,
    classification,
    requirements,
    flatRequirements,
    knownRequirementIds,
    ambiguityAnalysis,
    scopeAnalysis,
    knownDeliverableIds: collectIds(scopeAnalysis?.deliverables, 'id'),
    technologyAnalysis,
    timelineAnalysis,
    roadmapAnalysis,
    knownMilestoneIds: collectIds(roadmapAnalysis?.milestones, 'milestoneId'),
    knownTaskIds,
  };
}

/**
 * Strictly validates Gemini's Phase 10 complexity & feasibility payload.
 */
export function validateProjectAnalysisOutput(
  raw,
  {
    knownRequirementIds = new Set(),
    knownDeliverableIds = new Set(),
    knownMilestoneIds = new Set(),
    knownTaskIds = new Set(),
  } = {}
) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI project analysis response must be a JSON object.',
      502
    );
  }

  const errors = [];

  // Complexity
  const comp = raw.complexity || {};
  const factors = {};
  if (!comp.factors || typeof comp.factors !== 'object') {
    errors.push('complexity.factors must be an object.');
  } else {
    for (const key of COMPLEXITY_FACTOR_KEYS) {
      const f = comp.factors[key];
      if (!f || typeof f !== 'object') {
        errors.push(`complexity.factors.${key} is required.`);
        continue;
      }
      if (!isRangeNumber(f.score, 0, 100)) {
        errors.push(`complexity.factors.${key}.score must be 0-100.`);
      }
      if (!isNonEmptyString(f.explanation, 320)) {
        errors.push(`complexity.factors.${key}.explanation is invalid.`);
      }
      factors[key] = {
        score: Math.round(Number(f.score || 0)),
        explanation: String(f.explanation || '').trim(),
      };
    }
  }

  const components = (Array.isArray(comp.components) ? comp.components : [])
    .map((c) => {
      if (!c || typeof c !== 'object') {
        errors.push('complexity.components: item must be an object.');
        return null;
      }
      if (!isNonEmptyString(c.name, 120)) errors.push('complexity.components: invalid name.');
      if (!isRangeNumber(c.score, 0, 100))
        errors.push('complexity.components: score must be 0-100.');
      if (!isNonEmptyString(c.explanation, 320))
        errors.push('complexity.components: invalid explanation.');
      return {
        name: String(c.name || '').trim(),
        relatedRequirementIds: validateRefs(
          c.relatedRequirementIds,
          knownRequirementIds,
          errors,
          'complexity.components',
          'relatedRequirementIds'
        ),
        score: Math.round(Number(c.score || 0)),
        explanation: String(c.explanation || '').trim(),
        challenges: cleanStringArray(c.challenges, errors, 'complexity.components.challenges', {
          min: 0,
          max: 6,
          maxLen: 200,
        }),
        dependencies: cleanStringArray(
          c.dependencies,
          errors,
          'complexity.components.dependencies',
          {
            min: 0,
            max: 6,
            maxLen: 160,
          }
        ),
      };
    })
    .filter(Boolean);

  const mainDrivers = cleanStringArray(comp.mainDrivers, errors, 'complexity.mainDrivers', {
    min: 0,
    max: 8,
    maxLen: 220,
  });
  const couldIncreaseComplexity = cleanStringArray(
    comp.couldIncreaseComplexity,
    errors,
    'complexity.couldIncreaseComplexity',
    { min: 0, max: 6, maxLen: 220 }
  );
  const couldReduceComplexity = cleanStringArray(
    comp.couldReduceComplexity,
    errors,
    'complexity.couldReduceComplexity',
    { min: 0, max: 6, maxLen: 220 }
  );

  // Feasibility (4 core scored dimensions + economic status)
  const feas = raw.feasibility || {};
  const dimensions = {};
  if (!feas.dimensions || typeof feas.dimensions !== 'object') {
    errors.push('feasibility.dimensions must be an object.');
  } else {
    for (const key of CORE_FEASIBILITY_DIMENSION_KEYS) {
      const d = feas.dimensions[key];
      if (!d || typeof d !== 'object') {
        errors.push(`feasibility.dimensions.${key} is required.`);
        continue;
      }
      if (!isRangeNumber(d.score, 0, 100)) {
        errors.push(`feasibility.dimensions.${key}.score must be 0-100.`);
      }
      if (!isNonEmptyString(d.explanation, 380)) {
        errors.push(`feasibility.dimensions.${key}.explanation is invalid.`);
      }
      dimensions[key] = {
        score: Math.round(Number(d.score || 0)),
        explanation: String(d.explanation || '').trim(),
        evidence: cleanStringArray(d.evidence, errors, `feasibility.${key}.evidence`, {
          min: 0,
          max: 6,
          maxLen: 220,
        }),
        limitations: cleanStringArray(d.limitations, errors, `feasibility.${key}.limitations`, {
          min: 0,
          max: 6,
          maxLen: 220,
        }),
        recommendations: cleanStringArray(
          d.recommendations,
          errors,
          `feasibility.${key}.recommendations`,
          { min: 0, max: 6, maxLen: 220 }
        ),
      };
    }
  }

  const econ = feas.economic || {};
  if (!ECON_STATUS_SET.has(econ.status)) {
    errors.push(`feasibility.economic.status "${econ.status}" is invalid.`);
  }
  if (!isNonEmptyString(econ.explanation, 380)) {
    errors.push('feasibility.economic.explanation is invalid.');
  }
  let econScore = null;
  if (econ.status === 'assessed') {
    if (!isRangeNumber(econ.score, 0, 100)) {
      errors.push('feasibility.economic.score must be 0-100 when status is "assessed".');
    } else {
      econScore = Math.round(Number(econ.score));
    }
  } else if (econ.score !== null && econ.score !== undefined) {
    // Force unassessed economic feasibility to remain scoreless rather than inventing a number.
    econScore = null;
  }

  const economic = {
    status: econ.status,
    score: econScore,
    explanation: String(econ.explanation || '').trim(),
    evidence: cleanStringArray(econ.evidence, errors, 'feasibility.economic.evidence', {
      min: 0,
      max: 6,
      maxLen: 220,
    }),
    limitations: cleanStringArray(econ.limitations, errors, 'feasibility.economic.limitations', {
      min: 0,
      max: 6,
      maxLen: 220,
    }),
    recommendations: cleanStringArray(
      econ.recommendations,
      errors,
      'feasibility.economic.recommendations',
      { min: 0, max: 6, maxLen: 220 }
    ),
  };

  if (!FEAS_CLASS_SET.has(feas.classification)) {
    errors.push(`feasibility.classification "${feas.classification}" is invalid.`);
  }
  if (!isNonEmptyString(feas.classificationReason, 450)) {
    errors.push('feasibility.classificationReason is invalid.');
  }

  // Feasibility considerations (concise insights, not a separate risk register)
  const considerations = (Array.isArray(raw.considerations) ? raw.considerations : [])
    .map((item, idx) => {
      if (!item || typeof item !== 'object') {
        errors.push(`considerations[${idx}]: item must be an object.`);
        return null;
      }
      if (!isNonEmptyString(item.topic, 140)) errors.push(`considerations[${idx}]: invalid topic.`);
      if (!CONSIDERATION_CAT_SET.has(item.category))
        errors.push(`considerations[${idx}]: invalid category "${item.category}".`);
      if (!isNonEmptyString(item.detail, 420))
        errors.push(`considerations[${idx}]: invalid detail.`);
      if (!isNonEmptyString(item.recommendation, 360))
        errors.push(`considerations[${idx}]: invalid recommendation.`);

      return {
        topic: String(item.topic || '').trim(),
        category: item.category,
        detail: String(item.detail || '').trim(),
        recommendation: String(item.recommendation || '').trim(),
        requirementIds: validateRefs(
          item.requirementIds,
          knownRequirementIds,
          errors,
          `considerations[${idx}]`,
          'requirementIds'
        ),
        deliverableIds: validateRefs(
          item.deliverableIds,
          knownDeliverableIds,
          errors,
          `considerations[${idx}]`,
          'deliverableIds'
        ),
        taskIds: validateRefs(
          item.taskIds,
          knownTaskIds,
          errors,
          `considerations[${idx}]`,
          'taskIds'
        ),
        affectedMilestoneIds: validateRefs(
          item.affectedMilestoneIds,
          knownMilestoneIds,
          errors,
          `considerations[${idx}]`,
          'affectedMilestoneIds'
        ),
      };
    })
    .filter(Boolean);

  if (errors.length > 0) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI provider returned an incomplete or invalid project analysis payload.',
      502,
      errors.slice(0, 12)
    );
  }

  return {
    complexity: {
      factors,
      components,
      mainDrivers,
      couldIncreaseComplexity,
      couldReduceComplexity,
    },
    feasibility: {
      dimensions,
      economic,
      classification: feas.classification,
      classificationReason: feas.classificationReason.trim(),
    },
    considerations,
  };
}
