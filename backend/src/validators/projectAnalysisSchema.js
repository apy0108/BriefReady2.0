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

export const FEASIBILITY_DIMENSION_KEYS = Object.freeze([
  'technical',
  'schedule',
  'resource',
  'operational',
  'economic',
]);

export const FEASIBILITY_WEIGHTS = Object.freeze({
  technical: 0.3,
  schedule: 0.25,
  resource: 0.2,
  operational: 0.15,
  economic: 0.1,
});

export const FEASIBILITY_CLASSIFICATIONS = Object.freeze([
  'Feasible',
  'Feasible with conditions',
  'Needs further validation',
  'Currently not feasible',
]);

export const RISK_CATEGORIES = Object.freeze([
  'Technical',
  'Schedule',
  'Budget',
  'Resource',
  'Integration',
  'Security',
  'Data',
  'Infrastructure',
  'Third-party service',
  'Requirement uncertainty',
  'Scope creep',
  'Deployment',
  'Operational',
]);

export const RISK_STATUSES = Object.freeze(['Open', 'Requires client decision', 'Monitoring']);
export const COST_TYPES = Object.freeze(['One-time', 'Recurring']);
export const BILLING_PERIODS = Object.freeze(['One-time', 'Monthly', 'Annual', 'Usage-based']);
export const CONFIDENCE_LEVELS = Object.freeze(['High', 'Medium', 'Low']);
export const SUPPORTED_CURRENCIES = Object.freeze(['INR', 'USD', 'EUR', 'GBP']);

const FEAS_CLASS_SET = new Set(FEASIBILITY_CLASSIFICATIONS);
const RISK_CAT_SET = new Set(RISK_CATEGORIES);
const RISK_STATUS_SET = new Set(RISK_STATUSES);
const COST_TYPE_SET = new Set(COST_TYPES);
const BILLING_SET = new Set(BILLING_PERIODS);
const CONF_SET = new Set(CONFIDENCE_LEVELS);
const CURRENCY_SET = new Set(SUPPORTED_CURRENCIES);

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
  required: ['complexity', 'feasibility', 'risks', 'budget'],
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
              score: { type: 'number', description: '0-100 score.' },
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
      required: ['dimensions', 'classification', 'classificationReason'],
      properties: {
        dimensions: {
          type: 'object',
          additionalProperties: false,
          required: [...FEASIBILITY_DIMENSION_KEYS],
          properties: Object.fromEntries(
            FEASIBILITY_DIMENSION_KEYS.map((k) => [k, FEAS_DIM_ITEM_SCHEMA])
          ),
        },
        classification: { type: 'string', enum: [...FEASIBILITY_CLASSIFICATIONS] },
        classificationReason: { type: 'string' },
      },
    },
    risks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'title',
          'description',
          'category',
          'likelihood',
          'impact',
          'scoreExplanation',
          'requirementIds',
          'deliverableIds',
          'taskIds',
          'affectedMilestoneIds',
          'evidence',
          'mitigation',
          'contingencyPlan',
          'ownerRole',
          'status',
        ],
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          category: { type: 'string', enum: [...RISK_CATEGORIES] },
          likelihood: { type: 'number', description: 'Integer 1-5.' },
          impact: { type: 'number', description: 'Integer 1-5.' },
          scoreExplanation: { type: 'string' },
          requirementIds: { type: 'array', items: { type: 'string' } },
          deliverableIds: { type: 'array', items: { type: 'string' } },
          taskIds: { type: 'array', items: { type: 'string' } },
          affectedMilestoneIds: { type: 'array', items: { type: 'string' } },
          evidence: { type: 'string' },
          mitigation: { type: 'string' },
          contingencyPlan: { type: 'string' },
          ownerRole: { type: 'string' },
          status: { type: 'string', enum: [...RISK_STATUSES] },
        },
      },
    },
    budget: {
      type: 'object',
      additionalProperties: false,
      required: [
        'currency',
        'rateBasis',
        'roleAllocations',
        'infrastructureCosts',
        'contingencyPercent',
        'contingencyRationale',
        'confidence',
        'confidenceExplanation',
        'assumptions',
        'costDrivers',
      ],
      properties: {
        currency: { type: 'string', enum: [...SUPPORTED_CURRENCIES] },
        rateBasis: { type: 'string' },
        roleAllocations: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['role', 'hours', 'hourlyRate', 'isAssumedRate', 'notes'],
            properties: {
              role: { type: 'string' },
              hours: { type: 'number' },
              hourlyRate: { type: 'number', description: 'Assumed hourly rate in currency units.' },
              isAssumedRate: { type: 'boolean' },
              notes: { type: 'string' },
            },
          },
        },
        infrastructureCosts: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: [
              'service',
              'purpose',
              'costType',
              'billingPeriod',
              'minAmount',
              'expectedAmount',
              'maxAmount',
              'isIndicative',
              'assumptions',
            ],
            properties: {
              service: { type: 'string' },
              purpose: { type: 'string' },
              costType: { type: 'string', enum: [...COST_TYPES] },
              billingPeriod: { type: 'string', enum: [...BILLING_PERIODS] },
              minAmount: { type: 'number' },
              expectedAmount: { type: 'number' },
              maxAmount: { type: 'number' },
              isIndicative: { type: 'boolean' },
              assumptions: { type: 'string' },
            },
          },
        },
        contingencyPercent: { type: 'number', description: 'Percentage between 0 and 30.' },
        contingencyRationale: { type: 'string' },
        confidence: { type: 'string', enum: [...CONFIDENCE_LEVELS] },
        confidenceExplanation: { type: 'string' },
        assumptions: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['description', 'classification'],
            properties: {
              description: { type: 'string' },
              classification: {
                type: 'string',
                enum: [
                  'Confirmed',
                  'User-provided',
                  'Assumption',
                  'Recommendation',
                  'Requires confirmation',
                ],
              },
            },
          },
        },
        costDrivers: { type: 'array', items: { type: 'string' } },
      },
    },
  },
});

function isNonEmptyString(val, maxLen = 500) {
  return typeof val === 'string' && val.trim().length > 0 && val.trim().length <= maxLen;
}

function isRangeNumber(val, min, max) {
  return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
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
 * Validates incoming POST /api/analyze-project payload.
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

  const currency =
    typeof body.currency === 'string' && CURRENCY_SET.has(body.currency.trim().toUpperCase())
      ? body.currency.trim().toUpperCase()
      : 'INR';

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
    currency,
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
 * Strictly validates Gemini's Phase 10 payload prior to deterministic score/cost calculations.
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

  // Feasibility
  const feas = raw.feasibility || {};
  const dimensions = {};
  if (!feas.dimensions || typeof feas.dimensions !== 'object') {
    errors.push('feasibility.dimensions must be an object.');
  } else {
    for (const key of FEASIBILITY_DIMENSION_KEYS) {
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

  if (!FEAS_CLASS_SET.has(feas.classification)) {
    errors.push(`feasibility.classification "${feas.classification}" is invalid.`);
  }
  if (!isNonEmptyString(feas.classificationReason, 450)) {
    errors.push('feasibility.classificationReason is invalid.');
  }

  // Risks
  const seenRiskIds = new Set();
  const risks = (Array.isArray(raw.risks) ? raw.risks : [])
    .map((r) => {
      if (!r || typeof r !== 'object') {
        errors.push('risks: item must be an object.');
        return null;
      }
      const id = isNonEmptyString(r.id, 30) ? r.id.trim() : '';
      if (!id) errors.push('risks: missing id.');
      else if (seenRiskIds.has(id)) errors.push(`risks: duplicate id "${id}".`);
      else seenRiskIds.add(id);

      if (!isNonEmptyString(r.title, 140)) errors.push(`risks.${id}: invalid title.`);
      if (!isNonEmptyString(r.description, 420)) errors.push(`risks.${id}: invalid description.`);
      if (!RISK_CAT_SET.has(r.category))
        errors.push(`risks.${id}: invalid category "${r.category}".`);
      if (!isRangeNumber(r.likelihood, 1, 5)) errors.push(`risks.${id}: likelihood must be 1-5.`);
      if (!isRangeNumber(r.impact, 1, 5)) errors.push(`risks.${id}: impact must be 1-5.`);
      if (!isNonEmptyString(r.scoreExplanation, 300))
        errors.push(`risks.${id}: invalid scoreExplanation.`);
      if (!isNonEmptyString(r.evidence, 300)) errors.push(`risks.${id}: invalid evidence.`);
      if (!isNonEmptyString(r.mitigation, 360)) errors.push(`risks.${id}: invalid mitigation.`);
      if (!isNonEmptyString(r.contingencyPlan, 320))
        errors.push(`risks.${id}: invalid contingencyPlan.`);
      if (!isNonEmptyString(r.ownerRole, 100)) errors.push(`risks.${id}: invalid ownerRole.`);
      if (!RISK_STATUS_SET.has(r.status)) errors.push(`risks.${id}: invalid status "${r.status}".`);

      return {
        id,
        title: String(r.title || '').trim(),
        description: String(r.description || '').trim(),
        category: r.category,
        likelihood: Math.round(Number(r.likelihood)),
        impact: Math.round(Number(r.impact)),
        scoreExplanation: String(r.scoreExplanation || '').trim(),
        requirementIds: validateRefs(
          r.requirementIds,
          knownRequirementIds,
          errors,
          `risks.${id}`,
          'requirementIds'
        ),
        deliverableIds: validateRefs(
          r.deliverableIds,
          knownDeliverableIds,
          errors,
          `risks.${id}`,
          'deliverableIds'
        ),
        taskIds: validateRefs(r.taskIds, knownTaskIds, errors, `risks.${id}`, 'taskIds'),
        affectedMilestoneIds: validateRefs(
          r.affectedMilestoneIds,
          knownMilestoneIds,
          errors,
          `risks.${id}`,
          'affectedMilestoneIds'
        ),
        evidence: String(r.evidence || '').trim(),
        mitigation: String(r.mitigation || '').trim(),
        contingencyPlan: String(r.contingencyPlan || '').trim(),
        ownerRole: String(r.ownerRole || '').trim(),
        status: r.status,
      };
    })
    .filter(Boolean);

  // Budget
  const bud = raw.budget || {};
  if (!CURRENCY_SET.has(bud.currency)) errors.push(`budget.currency "${bud.currency}" is invalid.`);
  if (!isNonEmptyString(bud.rateBasis, 360)) errors.push('budget.rateBasis is invalid.');
  if (!isRangeNumber(bud.contingencyPercent, 0, 30))
    errors.push('budget.contingencyPercent must be 0-30.');
  if (!isNonEmptyString(bud.contingencyRationale, 320))
    errors.push('budget.contingencyRationale is invalid.');
  if (!CONF_SET.has(bud.confidence))
    errors.push(`budget.confidence "${bud.confidence}" is invalid.`);
  if (!isNonEmptyString(bud.confidenceExplanation, 360))
    errors.push('budget.confidenceExplanation is invalid.');

  const roleAllocations = (Array.isArray(bud.roleAllocations) ? bud.roleAllocations : [])
    .map((role) => {
      if (!role || typeof role !== 'object') {
        errors.push('budget.roleAllocations: item must be an object.');
        return null;
      }
      if (!isNonEmptyString(role.role, 100)) errors.push('budget.roleAllocations: invalid role.');
      if (!isRangeNumber(role.hours, 0, 10000))
        errors.push('budget.roleAllocations: invalid hours.');
      if (!isRangeNumber(role.hourlyRate, 0, 100000))
        errors.push('budget.roleAllocations: invalid hourlyRate.');
      if (typeof role.isAssumedRate !== 'boolean')
        errors.push('budget.roleAllocations: isAssumedRate must be boolean.');
      return {
        role: String(role.role || '').trim(),
        hours: Math.round(Number(role.hours || 0) * 10) / 10,
        hourlyRate: Math.round(Number(role.hourlyRate || 0)),
        isAssumedRate: role.isAssumedRate,
        notes: typeof role.notes === 'string' ? role.notes.trim().slice(0, 260) : '',
      };
    })
    .filter(Boolean);

  const infrastructureCosts = (
    Array.isArray(bud.infrastructureCosts) ? bud.infrastructureCosts : []
  )
    .map((item) => {
      if (!item || typeof item !== 'object') {
        errors.push('budget.infrastructureCosts: item must be an object.');
        return null;
      }
      if (!isNonEmptyString(item.service, 120))
        errors.push('budget.infrastructureCosts: invalid service.');
      if (!isNonEmptyString(item.purpose, 260))
        errors.push('budget.infrastructureCosts: invalid purpose.');
      if (!COST_TYPE_SET.has(item.costType))
        errors.push(`budget.infrastructureCosts: invalid costType "${item.costType}".`);
      if (!BILLING_SET.has(item.billingPeriod))
        errors.push(`budget.infrastructureCosts: invalid billingPeriod "${item.billingPeriod}".`);
      if (
        !isRangeNumber(item.minAmount, 0, 100000000) ||
        !isRangeNumber(item.expectedAmount, 0, 100000000) ||
        !isRangeNumber(item.maxAmount, 0, 100000000)
      ) {
        errors.push('budget.infrastructureCosts: amounts must be non-negative numbers.');
      } else if (!(
        item.minAmount <= item.expectedAmount && item.expectedAmount <= item.maxAmount
      )) {
        errors.push('budget.infrastructureCosts: expectedAmount must be between min and max.');
      }
      if (typeof item.isIndicative !== 'boolean')
        errors.push('budget.infrastructureCosts: isIndicative must be boolean.');
      return {
        service: String(item.service || '').trim(),
        purpose: String(item.purpose || '').trim(),
        costType: item.costType,
        billingPeriod: item.billingPeriod,
        minAmount: Math.round(Number(item.minAmount || 0)),
        expectedAmount: Math.round(Number(item.expectedAmount || 0)),
        maxAmount: Math.round(Number(item.maxAmount || 0)),
        isIndicative: item.isIndicative,
        assumptions:
          typeof item.assumptions === 'string' ? item.assumptions.trim().slice(0, 260) : '',
      };
    })
    .filter(Boolean);

  const ASS_CLASS_SET = new Set([
    'Confirmed',
    'User-provided',
    'Assumption',
    'Recommendation',
    'Requires confirmation',
  ]);
  const assumptions = (Array.isArray(bud.assumptions) ? bud.assumptions : [])
    .map((a) => {
      if (!a || typeof a !== 'object') {
        errors.push('budget.assumptions: item must be an object.');
        return null;
      }
      if (!isNonEmptyString(a.description, 280))
        errors.push('budget.assumptions: invalid description.');
      if (!ASS_CLASS_SET.has(a.classification))
        errors.push(`budget.assumptions: invalid classification "${a.classification}".`);
      return {
        description: String(a.description || '').trim(),
        classification: a.classification,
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
  const costDrivers = cleanStringArray(bud.costDrivers, errors, 'budget.costDrivers', {
    min: 0,
    max: 8,
    maxLen: 220,
  });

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
      classification: feas.classification,
      classificationReason: feas.classificationReason.trim(),
    },
    risks,
    budget: {
      currency: bud.currency,
      rateBasis: bud.rateBasis.trim(),
      roleAllocations,
      infrastructureCosts,
      contingencyPercent: Math.round(Number(bud.contingencyPercent) * 10) / 10,
      contingencyRationale: bud.contingencyRationale.trim(),
      confidence: bud.confidence,
      confidenceExplanation: bud.confidenceExplanation.trim(),
      assumptions,
      costDrivers,
    },
  };
}
