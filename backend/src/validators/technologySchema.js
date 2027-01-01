import { AppError, ErrorCodes } from '../utils/errors.js';
import { flattenRequirements } from './ambiguitySchema.js';
import { validateClassifyRequest } from './classificationSchema.js';

export const TECH_CATEGORIES = Object.freeze([
  'Frontend',
  'Backend',
  'Database',
  'Object Storage',
  'Mobile',
  'Cloud & Deployment',
  'Authentication',
  'AI & Retrieval',
  'Caching & Messaging',
  'Other',
]);

/**
 * Single source of truth for complexity labels derived from validated 1-10 scores.
 */
export function getComplexityLabel(score) {
  if (score <= 3) return 'Low';
  if (score <= 6) return 'Moderate';
  if (score <= 8) return 'High';
  return 'Very high';
}

function getComplexityRating(score) {
  if (score <= 3) return 'High';
  if (score <= 6) return 'Moderate';
  return 'Low';
}

export const TECH_NECESSITY_LEVELS = Object.freeze(['required', 'optional']);
export const ADVANCED_COMPARISON_DOMAINS = Object.freeze([
  'Architecture',
  'Performance',
  'Data consistency',
  'Security architecture',
  'Integration complexity',
  'Deployment & operations',
  'Vendor lock-in',
  'Maintainability',
]);

export const SUITABILITY_WEIGHTS = Object.freeze({
  requirementCompatibility: 0.3,
  implementationFeasibility: 0.25,
  performanceAndScalability: 0.15,
  securitySuitability: 0.1,
  maintenanceAndEcosystem: 0.1,
  operationalComplexity: 0.1,
});

const TECH_CATEGORY_SET = new Set(TECH_CATEGORIES);
const NECESSITY_SET = new Set(TECH_NECESSITY_LEVELS);
const ADVANCED_DOMAIN_SET = new Set(ADVANCED_COMPARISON_DOMAINS);

const STACK_VALUE_ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['stackId', 'value', 'rating'],
  properties: {
    stackId: { type: 'string' },
    value: { type: 'string' },
    rating: { type: 'string', enum: ['High', 'Good', 'Moderate', 'Low', 'N/A'] },
  },
};

export const TECHNOLOGY_RESPONSE_SCHEMA = Object.freeze({
  type: 'object',
  additionalProperties: false,
  required: [
    'projectContext',
    'technologyRecommendations',
    'stackOptions',
    'standardComparison',
    'advancedComparison',
    'recommendedStack',
    'optionalTechnologies',
  ],
  properties: {
    projectContext: {
      type: 'object',
      additionalProperties: false,
      required: ['projectCategory', 'projectType', 'platform'],
      properties: {
        projectCategory: { type: 'string' },
        projectType: { type: 'string' },
        platform: { type: 'array', items: { type: 'string' } },
      },
    },
    technologyRecommendations: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'id',
          'name',
          'category',
          'reason',
          'problemSolved',
          'advantage',
          'limitation',
          'necessity',
          'relatedRequirementIds',
        ],
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          category: { type: 'string', enum: [...TECH_CATEGORIES] },
          reason: { type: 'string' },
          problemSolved: { type: 'string' },
          advantage: { type: 'string' },
          limitation: { type: 'string' },
          necessity: { type: 'string', enum: [...TECH_NECESSITY_LEVELS] },
          relatedRequirementIds: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    stackOptions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'stackId',
          'stackName',
          'suitableFor',
          'components',
          'advantages',
          'disadvantages',
          'keyTradeOffs',
          'complexityScore',
          'feasibilityScore',
          'technicalSuitabilityScore',
          'scoreBreakdown',
          'justification',
        ],
        properties: {
          stackId: { type: 'string' },
          stackName: { type: 'string' },
          suitableFor: { type: 'string' },
          components: {
            type: 'object',
            additionalProperties: false,
            required: ['frontend', 'backend', 'database', 'authentication', 'deployment', 'other'],
            properties: {
              frontend: { type: 'array', items: { type: 'string' } },
              backend: { type: 'array', items: { type: 'string' } },
              database: { type: 'array', items: { type: 'string' } },
              authentication: { type: 'array', items: { type: 'string' } },
              deployment: { type: 'array', items: { type: 'string' } },
              other: { type: 'array', items: { type: 'string' } },
            },
          },
          advantages: { type: 'array', items: { type: 'string' } },
          disadvantages: { type: 'array', items: { type: 'string' } },
          keyTradeOffs: { type: 'array', items: { type: 'string' } },
          complexityScore: {
            type: 'number',
            description: 'Overall complexity from 1 (very low) to 10 (very high).',
          },
          feasibilityScore: {
            type: 'number',
            description: 'Overall feasibility from 1 (low) to 10 (very high).',
          },
          technicalSuitabilityScore: {
            type: 'number',
            description: 'Overall weighted suitability score on a 0-100 scale.',
          },
          scoreBreakdown: {
            type: 'object',
            additionalProperties: false,
            required: [
              'requirementCompatibility',
              'implementationFeasibility',
              'performanceAndScalability',
              'securitySuitability',
              'maintenanceAndEcosystem',
              'operationalComplexity',
            ],
            properties: {
              requirementCompatibility: {
                type: 'number',
                description: 'Unweighted score from 0 to 100 (do NOT pre-multiply by weight).',
              },
              implementationFeasibility: {
                type: 'number',
                description: 'Unweighted score from 0 to 100 (do NOT pre-multiply by weight).',
              },
              performanceAndScalability: {
                type: 'number',
                description: 'Unweighted score from 0 to 100 (do NOT pre-multiply by weight).',
              },
              securitySuitability: {
                type: 'number',
                description: 'Unweighted score from 0 to 100 (do NOT pre-multiply by weight).',
              },
              maintenanceAndEcosystem: {
                type: 'number',
                description: 'Unweighted score from 0 to 100 (do NOT pre-multiply by weight).',
              },
              operationalComplexity: {
                type: 'number',
                description:
                  'Unweighted score from 0 to 100 where higher means simpler/lower operational overhead (do NOT pre-multiply by weight).',
              },
            },
          },
          justification: { type: 'string' },
        },
      },
    },
    standardComparison: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['criterion', 'values'],
        properties: {
          criterion: { type: 'string' },
          values: { type: 'array', items: STACK_VALUE_ITEM_SCHEMA },
        },
      },
    },
    advancedComparison: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['domain', 'criterion', 'values'],
        properties: {
          domain: { type: 'string', enum: [...ADVANCED_COMPARISON_DOMAINS] },
          criterion: { type: 'string' },
          values: { type: 'array', items: STACK_VALUE_ITEM_SCHEMA },
        },
      },
    },
    recommendedStack: {
      type: 'object',
      additionalProperties: false,
      required: [
        'stackId',
        'equallySuitableAlternatives',
        'reason',
        'whyOverAlternatives',
        'tradeOffs',
        'assumptions',
        'decisionsRequiringApproval',
      ],
      properties: {
        stackId: { type: 'string' },
        equallySuitableAlternatives: { type: 'boolean' },
        reason: { type: 'string' },
        whyOverAlternatives: { type: 'string' },
        tradeOffs: { type: 'array', items: { type: 'string' } },
        assumptions: { type: 'array', items: { type: 'string' } },
        decisionsRequiringApproval: { type: 'array', items: { type: 'string' } },
      },
    },
    optionalTechnologies: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'provides', 'notNeededReason', 'whenToIntroduce'],
        properties: {
          name: { type: 'string' },
          provides: { type: 'string' },
          notNeededReason: { type: 'string' },
          whenToIntroduce: { type: 'string' },
        },
      },
    },
  },
});

const RATINGS = new Set(['High', 'Good', 'Moderate', 'Low', 'N/A']);

function isNonEmptyString(value, maxLen = 500) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLen;
}

function isScore(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function cleanStringArray(arr, errors, label, { min = 0, max = 10, maxLen = 260 } = {}) {
  if (!Array.isArray(arr) || arr.length < min || arr.length > max) {
    errors.push(`${label} must be an array with ${min}-${max} items.`);
    return [];
  }
  const out = [];
  for (const item of arr) {
    if (!isNonEmptyString(item, maxLen)) {
      errors.push(`${label}: invalid string item.`);
      continue;
    }
    out.push(item.trim());
  }
  return out;
}

/**
 * Validates incoming POST /api/recommend-technology request payload.
 */
export function validateTechnologyRequest(body) {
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

  return {
    projectName,
    projectDescription,
    classification,
    requirements,
    flatRequirements,
    knownRequirementIds,
    ambiguityAnalysis,
    scopeAnalysis,
  };
}

function validateComparisonRows(rows, stackIds, errors, sectionName, requireDomain = false) {
  if (!Array.isArray(rows) || rows.length > 16) {
    errors.push(`${sectionName} must be an array with at most 16 items.`);
    return [];
  }
  const out = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') {
      errors.push(`${sectionName}: row must be an object.`);
      continue;
    }
    if (requireDomain && !ADVANCED_DOMAIN_SET.has(row.domain)) {
      errors.push(`${sectionName}: invalid domain "${row.domain}".`);
    }
    if (!isNonEmptyString(row.criterion, 120)) {
      errors.push(`${sectionName}: invalid criterion.`);
    }
    if (!Array.isArray(row.values) || row.values.length === 0) {
      errors.push(`${sectionName}: values must be a non-empty array.`);
      continue;
    }
    const cleanedValues = [];
    for (const v of row.values) {
      if (!v || typeof v !== 'object') {
        errors.push(`${sectionName}: value entry must be an object.`);
        continue;
      }
      const sid = typeof v.stackId === 'string' ? v.stackId.trim() : '';
      if (!stackIds.has(sid)) {
        errors.push(`${sectionName}: unknown stackId "${sid}".`);
        continue;
      }
      if (!isNonEmptyString(v.value, 220)) {
        errors.push(`${sectionName}: invalid value string for ${sid}.`);
      }
      if (!RATINGS.has(v.rating)) {
        errors.push(`${sectionName}: invalid rating "${v.rating}".`);
      }
      cleanedValues.push({
        stackId: sid,
        value: String(v.value || '').trim(),
        rating: v.rating,
      });
    }
    out.push({
      ...(requireDomain ? { domain: row.domain } : {}),
      criterion: String(row.criterion || '').trim(),
      values: cleanedValues,
    });
  }
  return out;
}

/**
 * Strictly validates Gemini's technology recommendation and stack comparison payload.
 */
export function validateTechnologyOutput(raw, { knownRequirementIds = new Set() } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI technology analysis response must be a JSON object.',
      502
    );
  }

  const errors = [];

  const ctx = raw.projectContext;
  if (!ctx || typeof ctx !== 'object') {
    errors.push('projectContext must be an object.');
  } else {
    if (!isNonEmptyString(ctx.projectCategory, 100))
      errors.push('Invalid projectContext.projectCategory.');
    if (!isNonEmptyString(ctx.projectType, 120)) errors.push('Invalid projectContext.projectType.');
    cleanStringArray(ctx.platform, errors, 'projectContext.platform', {
      min: 1,
      max: 6,
      maxLen: 60,
    });
  }

  const seenTechIds = new Set();
  const technologyRecommendations = (
    Array.isArray(raw.technologyRecommendations) ? raw.technologyRecommendations : []
  )
    .map((item) => {
      if (!item || typeof item !== 'object') {
        errors.push('technologyRecommendations: item must be an object.');
        return null;
      }
      const id = isNonEmptyString(item.id, 30) ? item.id.trim() : '';
      if (!id) errors.push('technologyRecommendations: missing id.');
      else if (seenTechIds.has(id)) errors.push(`technologyRecommendations: duplicate id "${id}".`);
      else seenTechIds.add(id);

      if (!isNonEmptyString(item.name, 100))
        errors.push('technologyRecommendations: invalid name.');
      if (!TECH_CATEGORY_SET.has(item.category))
        errors.push('technologyRecommendations: invalid category.');
      if (!isNonEmptyString(item.reason, 400))
        errors.push('technologyRecommendations: invalid reason.');
      if (!isNonEmptyString(item.problemSolved, 350))
        errors.push('technologyRecommendations: invalid problemSolved.');
      if (!isNonEmptyString(item.advantage, 260))
        errors.push('technologyRecommendations: invalid advantage.');
      if (!isNonEmptyString(item.limitation, 260))
        errors.push('technologyRecommendations: invalid limitation.');
      if (!NECESSITY_SET.has(item.necessity))
        errors.push('technologyRecommendations: invalid necessity.');

      const refs = [];
      if (!Array.isArray(item.relatedRequirementIds)) {
        errors.push('technologyRecommendations: relatedRequirementIds must be an array.');
      } else if (knownRequirementIds.size > 0) {
        for (const r of item.relatedRequirementIds) {
          const rid = typeof r === 'string' ? r.trim() : '';
          if (!rid || !knownRequirementIds.has(rid)) {
            errors.push(`technologyRecommendations: unknown requirement ID "${rid}".`);
          } else if (!refs.includes(rid)) {
            refs.push(rid);
          }
        }
      }

      return {
        id,
        name: String(item.name || '').trim(),
        category: item.category,
        reason: String(item.reason || '').trim(),
        problemSolved: String(item.problemSolved || '').trim(),
        advantage: String(item.advantage || '').trim(),
        limitation: String(item.limitation || '').trim(),
        necessity: item.necessity,
        relatedRequirementIds: refs,
      };
    })
    .filter(Boolean);

  if (
    !Array.isArray(raw.stackOptions) ||
    raw.stackOptions.length < 1 ||
    raw.stackOptions.length > 3
  ) {
    errors.push('stackOptions must contain 1 to 3 coherent stack options.');
  }

  const stackIds = new Set();
  const stackOptions = (Array.isArray(raw.stackOptions) ? raw.stackOptions : [])
    .map((stack) => {
      if (!stack || typeof stack !== 'object') {
        errors.push('stackOptions: stack must be an object.');
        return null;
      }
      const stackId = isNonEmptyString(stack.stackId, 24) ? stack.stackId.trim() : '';
      if (!stackId) errors.push('stackOptions: missing stackId.');
      else if (stackIds.has(stackId)) errors.push(`stackOptions: duplicate stackId "${stackId}".`);
      else stackIds.add(stackId);

      if (!isNonEmptyString(stack.stackName, 120)) errors.push('stackOptions: invalid stackName.');
      if (!isNonEmptyString(stack.suitableFor, 260))
        errors.push('stackOptions: invalid suitableFor.');
      if (!isNonEmptyString(stack.justification, 500))
        errors.push('stackOptions: invalid justification.');

      const comp = stack.components;
      const components = {
        frontend: [],
        backend: [],
        database: [],
        authentication: [],
        deployment: [],
        other: [],
      };
      if (!comp || typeof comp !== 'object') {
        errors.push('stackOptions: components must be an object.');
      } else {
        for (const k of Object.keys(components)) {
          components[k] = cleanStringArray(comp[k], errors, `stackOptions.${k}`, {
            min: 0,
            max: 6,
            maxLen: 80,
          });
        }
      }

      if (!isScore(stack.complexityScore, 1, 10))
        errors.push('stackOptions: complexityScore must be 1-10.');
      if (!isScore(stack.feasibilityScore, 1, 10))
        errors.push('stackOptions: feasibilityScore must be 1-10.');
      if (!isScore(stack.technicalSuitabilityScore, 0, 100))
        errors.push('stackOptions: technicalSuitabilityScore must be 0-100.');

      const sb = stack.scoreBreakdown || {};
      const breakdownKeys = Object.keys(SUITABILITY_WEIGHTS);
      const cleanedBreakdown = {};
      let weightedSum = 0;
      let breakdownValid = true;
      for (const k of breakdownKeys) {
        if (!isScore(sb[k], 0, 100)) {
          errors.push(`stackOptions.scoreBreakdown.${k} must be 0-100.`);
          breakdownValid = false;
        } else {
          cleanedBreakdown[k] = Math.round(sb[k]);
          weightedSum += cleanedBreakdown[k] * SUITABILITY_WEIGHTS[k];
        }
      }

      // Recompute technicalSuitabilityScore deterministically from the weighted breakdown so scores are consistent.
      const computedSuitability = breakdownValid
        ? Math.round(weightedSum)
        : Math.round(Number(stack.technicalSuitabilityScore || 0));

      return {
        stackId,
        stackName: String(stack.stackName || '').trim(),
        suitableFor: String(stack.suitableFor || '').trim(),
        components,
        advantages: cleanStringArray(stack.advantages, errors, 'stackOptions.advantages', {
          min: 1,
          max: 6,
          maxLen: 220,
        }),
        disadvantages: cleanStringArray(stack.disadvantages, errors, 'stackOptions.disadvantages', {
          min: 1,
          max: 6,
          maxLen: 220,
        }),
        keyTradeOffs: cleanStringArray(stack.keyTradeOffs, errors, 'stackOptions.keyTradeOffs', {
          min: 0,
          max: 6,
          maxLen: 220,
        }),
        complexityScore: Math.round(Number(stack.complexityScore) * 10) / 10,
        feasibilityScore: Math.round(Number(stack.feasibilityScore) * 10) / 10,
        technicalSuitabilityScore: computedSuitability,
        scoreBreakdown: cleanedBreakdown,
        justification: String(stack.justification || '').trim(),
      };
    })
    .filter(Boolean);

  const standardComparisonRaw = validateComparisonRows(
    raw.standardComparison,
    stackIds,
    errors,
    'standardComparison',
    false
  );

  // Enforce single source of truth: complexity labels in standardComparison always match stackOptions[].complexityScore.
  const standardComparison = standardComparisonRaw.map((row) => {
    if (!/^(development\s+)?complexity$/i.test(row.criterion)) {
      return row;
    }
    return {
      ...row,
      values: stackOptions.map((stack) => ({
        stackId: stack.stackId,
        value: `${getComplexityLabel(stack.complexityScore)} (${stack.complexityScore}/10)`,
        rating: getComplexityRating(stack.complexityScore),
      })),
    };
  });

  const advancedComparison = validateComparisonRows(
    raw.advancedComparison,
    stackIds,
    errors,
    'advancedComparison',
    true
  );

  const rec = raw.recommendedStack;
  let recommendedStack = null;
  if (!rec || typeof rec !== 'object') {
    errors.push('recommendedStack must be an object.');
  } else {
    const recId = isNonEmptyString(rec.stackId, 24) ? rec.stackId.trim() : '';
    if (!recId || !stackIds.has(recId)) {
      errors.push(`recommendedStack: unknown stackId "${recId}".`);
    }
    if (typeof rec.equallySuitableAlternatives !== 'boolean') {
      errors.push('recommendedStack.equallySuitableAlternatives must be a boolean.');
    }
    if (!isNonEmptyString(rec.reason, 550)) errors.push('recommendedStack: invalid reason.');
    if (!isNonEmptyString(rec.whyOverAlternatives, 500))
      errors.push('recommendedStack: invalid whyOverAlternatives.');

    recommendedStack = {
      stackId: recId,
      equallySuitableAlternatives: Boolean(rec.equallySuitableAlternatives),
      reason: String(rec.reason || '').trim(),
      whyOverAlternatives: String(rec.whyOverAlternatives || '').trim(),
      tradeOffs: cleanStringArray(rec.tradeOffs, errors, 'recommendedStack.tradeOffs', {
        min: 0,
        max: 6,
        maxLen: 240,
      }),
      assumptions: cleanStringArray(rec.assumptions, errors, 'recommendedStack.assumptions', {
        min: 0,
        max: 6,
        maxLen: 240,
      }),
      decisionsRequiringApproval: cleanStringArray(
        rec.decisionsRequiringApproval,
        errors,
        'recommendedStack.decisionsRequiringApproval',
        { min: 0, max: 6, maxLen: 240 }
      ),
    };
  }

  const optionalTechnologies = (
    Array.isArray(raw.optionalTechnologies) ? raw.optionalTechnologies : []
  )
    .map((opt) => {
      if (!opt || typeof opt !== 'object') {
        errors.push('optionalTechnologies: item must be an object.');
        return null;
      }
      if (!isNonEmptyString(opt.name, 100)) errors.push('optionalTechnologies: invalid name.');
      if (!isNonEmptyString(opt.provides, 260))
        errors.push('optionalTechnologies: invalid provides.');
      if (!isNonEmptyString(opt.notNeededReason, 320))
        errors.push('optionalTechnologies: invalid notNeededReason.');
      if (!isNonEmptyString(opt.whenToIntroduce, 320))
        errors.push('optionalTechnologies: invalid whenToIntroduce.');
      return {
        name: String(opt.name || '').trim(),
        provides: String(opt.provides || '').trim(),
        notNeededReason: String(opt.notNeededReason || '').trim(),
        whenToIntroduce: String(opt.whenToIntroduce || '').trim(),
      };
    })
    .filter(Boolean);

  if (errors.length > 0) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI provider returned an incomplete or invalid technology analysis payload.',
      502,
      errors.slice(0, 12)
    );
  }

  return {
    projectContext: {
      projectCategory: ctx.projectCategory.trim(),
      projectType: ctx.projectType.trim(),
      platform: ctx.platform.map((p) => p.trim()),
    },
    technologyRecommendations,
    stackOptions,
    standardComparison,
    advancedComparison,
    recommendedStack,
    optionalTechnologies,
  };
}
