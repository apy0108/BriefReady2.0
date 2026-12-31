import { AppError, ErrorCodes } from '../utils/errors.js';
import { PROJECT_CATEGORIES, validateClassifyRequest } from './classificationSchema.js';

export const REQUIREMENT_PRIORITIES = Object.freeze(['High', 'Medium', 'Low', 'Not specified']);
export const EVIDENCE_LEVELS = Object.freeze(['explicit', 'directly_implied']);
export const NON_FUNCTIONAL_CATEGORIES = Object.freeze([
  'Performance',
  'Security',
  'Scalability',
  'Usability',
  'Accessibility',
  'Reliability',
  'Availability',
  'Maintainability',
  'Compatibility',
  'Privacy',
]);

const CATEGORY_SET = new Set(PROJECT_CATEGORIES);
const PRIORITY_SET = new Set(REQUIREMENT_PRIORITIES);
const EVIDENCE_SET = new Set(EVIDENCE_LEVELS);
const NFR_CATEGORY_SET = new Set(NON_FUNCTIONAL_CATEGORIES);

const FUNCTIONAL_ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'title', 'description', 'priority', 'evidenceLevel', 'sourceText'],
  properties: {
    id: { type: 'string' },
    title: { type: 'string' },
    description: { type: 'string' },
    priority: { type: 'string', enum: [...REQUIREMENT_PRIORITIES] },
    evidenceLevel: { type: 'string', enum: [...EVIDENCE_LEVELS] },
    sourceText: { type: 'string' },
  },
};

const NON_FUNCTIONAL_ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'title', 'description', 'category', 'priority', 'evidenceLevel', 'sourceText'],
  properties: {
    id: { type: 'string' },
    title: { type: 'string' },
    description: { type: 'string' },
    category: { type: 'string', enum: [...NON_FUNCTIONAL_CATEGORIES] },
    priority: { type: 'string', enum: [...REQUIREMENT_PRIORITIES] },
    evidenceLevel: { type: 'string', enum: [...EVIDENCE_LEVELS] },
    sourceText: { type: 'string' },
  },
};

const SIMPLE_ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'title', 'description', 'evidenceLevel', 'sourceText'],
  properties: {
    id: { type: 'string' },
    title: { type: 'string' },
    description: { type: 'string' },
    evidenceLevel: { type: 'string', enum: [...EVIDENCE_LEVELS] },
    sourceText: { type: 'string' },
  },
};

/**
 * JSON Schema passed directly to Gemini's structured output `response_format.schema`.
 */
export const REQUIREMENTS_RESPONSE_SCHEMA = Object.freeze({
  type: 'object',
  additionalProperties: false,
  required: ['projectOverview', 'requirements'],
  properties: {
    projectOverview: {
      type: 'object',
      additionalProperties: false,
      required: ['projectName', 'projectCategory', 'projectType', 'summary'],
      properties: {
        projectName: { type: 'string' },
        projectCategory: { type: 'string', enum: [...PROJECT_CATEGORIES] },
        projectType: { type: 'string' },
        summary: { type: 'string' },
      },
    },
    requirements: {
      type: 'object',
      additionalProperties: false,
      required: [
        'functional',
        'nonFunctional',
        'userRoles',
        'businessObjectives',
        'platformRequirements',
        'dataRequirements',
        'integrationRequirements',
      ],
      properties: {
        functional: { type: 'array', items: FUNCTIONAL_ITEM_SCHEMA },
        nonFunctional: { type: 'array', items: NON_FUNCTIONAL_ITEM_SCHEMA },
        userRoles: { type: 'array', items: SIMPLE_ITEM_SCHEMA },
        businessObjectives: { type: 'array', items: SIMPLE_ITEM_SCHEMA },
        platformRequirements: { type: 'array', items: SIMPLE_ITEM_SCHEMA },
        dataRequirements: { type: 'array', items: SIMPLE_ITEM_SCHEMA },
        integrationRequirements: { type: 'array', items: SIMPLE_ITEM_SCHEMA },
      },
    },
  },
});

const MAX_ITEMS_PER_SECTION = 25;

function isNonEmptyString(value, maxLen = 400) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLen;
}

function isOptionalString(value, maxLen = 300) {
  return typeof value === 'string' && value.trim().length <= maxLen;
}

/**
 * Validates incoming POST /api/analyze-requirements payload.
 * Requires the original complete projectDescription; classification context is optional.
 */
export function validateRequirementsRequest(body) {
  const { projectName, projectDescription } = validateClassifyRequest(body);

  let classification = null;
  if (body.classification !== undefined && body.classification !== null) {
    if (typeof body.classification !== 'object' || Array.isArray(body.classification)) {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        'classification context must be an object when provided.',
        400
      );
    }

    const raw = body.classification;
    const primaryCategory =
      typeof raw.primaryCategory === 'string' && CATEGORY_SET.has(raw.primaryCategory)
        ? raw.primaryCategory
        : null;
    const projectType = isNonEmptyString(raw.projectType, 120) ? raw.projectType.trim() : null;
    const summary = isNonEmptyString(raw.summary, 500) ? raw.summary.trim() : null;
    const platform = Array.isArray(raw.platform)
      ? raw.platform
          .filter((item) => isNonEmptyString(item, 60))
          .map((item) => item.trim())
          .slice(0, 6)
      : [];

    if (primaryCategory || projectType || summary || platform.length > 0) {
      classification = {
        primaryCategory,
        projectType,
        summary,
        platform,
      };
    }
  }

  return { projectName, projectDescription, classification };
}

function validateSimpleItem(item, seenIds, errors, sectionName) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    errors.push(`${sectionName}: item must be an object.`);
    return null;
  }
  if (!isNonEmptyString(item.id, 30)) {
    errors.push(`${sectionName}: missing or invalid id.`);
  } else if (seenIds.has(item.id.trim())) {
    errors.push(`${sectionName}: duplicate id "${item.id.trim()}".`);
  } else {
    seenIds.add(item.id.trim());
  }
  if (!isNonEmptyString(item.title, 120)) {
    errors.push(`${sectionName}: invalid title.`);
  }
  if (!isNonEmptyString(item.description, 450)) {
    errors.push(`${sectionName}: invalid description.`);
  }
  if (!EVIDENCE_SET.has(item.evidenceLevel)) {
    errors.push(`${sectionName}: invalid evidenceLevel.`);
  }
  if (!isOptionalString(item.sourceText, 400)) {
    errors.push(`${sectionName}: invalid sourceText.`);
  }

  return {
    id: String(item.id || '').trim(),
    title: String(item.title || '').trim(),
    description: String(item.description || '').trim(),
    evidenceLevel: item.evidenceLevel,
    sourceText: String(item.sourceText || '').trim(),
  };
}

function validateRequirementList(list, seenIds, errors, sectionName, extraValidator = null) {
  if (!Array.isArray(list)) {
    errors.push(`${sectionName} must be an array.`);
    return [];
  }
  if (list.length > MAX_ITEMS_PER_SECTION) {
    errors.push(`${sectionName} exceeds ${MAX_ITEMS_PER_SECTION} items.`);
    return [];
  }
  const normalized = [];
  for (const rawItem of list) {
    const base = validateSimpleItem(rawItem, seenIds, errors, sectionName);
    if (!base) continue;
    if (extraValidator) {
      const extra = extraValidator(rawItem, errors, sectionName);
      normalized.push({ ...base, ...extra });
    } else {
      normalized.push(base);
    }
  }
  return normalized;
}

/**
 * Strictly validates Gemini's structured requirement analysis payload.
 * Allows empty arrays when the input lacks supported requirements for a category.
 */
export function validateRequirementsOutput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI requirement analysis response must be a JSON object.',
      502
    );
  }

  const errors = [];
  const overview = raw.projectOverview;
  if (!overview || typeof overview !== 'object' || Array.isArray(overview)) {
    errors.push('projectOverview must be an object.');
  } else {
    if (!isOptionalString(overview.projectName, 120)) {
      errors.push('projectOverview.projectName must be a string.');
    }
    if (!CATEGORY_SET.has(overview.projectCategory)) {
      errors.push('Invalid projectOverview.projectCategory.');
    }
    if (!isNonEmptyString(overview.projectType, 120)) {
      errors.push('projectOverview.projectType must be a non-empty string.');
    }
    if (!isNonEmptyString(overview.summary, 500)) {
      errors.push('projectOverview.summary must be a non-empty string.');
    }
  }

  const reqs = raw.requirements;
  if (!reqs || typeof reqs !== 'object' || Array.isArray(reqs)) {
    errors.push('requirements must be an object.');
  }

  const seenIds = new Set();
  const functional = reqs
    ? validateRequirementList(reqs.functional, seenIds, errors, 'functional', (item, errs) => {
        if (!PRIORITY_SET.has(item.priority)) {
          errs.push('functional: invalid priority.');
        }
        return { priority: item.priority };
      })
    : [];

  const nonFunctional = reqs
    ? validateRequirementList(
        reqs.nonFunctional,
        seenIds,
        errors,
        'nonFunctional',
        (item, errs) => {
          if (!NFR_CATEGORY_SET.has(item.category)) {
            errs.push('nonFunctional: invalid category.');
          }
          if (!PRIORITY_SET.has(item.priority)) {
            errs.push('nonFunctional: invalid priority.');
          }
          return { category: item.category, priority: item.priority };
        }
      )
    : [];

  const userRoles = reqs
    ? validateRequirementList(reqs.userRoles, seenIds, errors, 'userRoles')
    : [];
  const businessObjectives = reqs
    ? validateRequirementList(reqs.businessObjectives, seenIds, errors, 'businessObjectives')
    : [];
  const platformRequirements = reqs
    ? validateRequirementList(reqs.platformRequirements, seenIds, errors, 'platformRequirements')
    : [];
  const dataRequirements = reqs
    ? validateRequirementList(reqs.dataRequirements, seenIds, errors, 'dataRequirements')
    : [];
  const integrationRequirements = reqs
    ? validateRequirementList(
        reqs.integrationRequirements,
        seenIds,
        errors,
        'integrationRequirements'
      )
    : [];

  if (errors.length > 0) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI provider returned an incomplete or invalid requirements payload.',
      502,
      errors.slice(0, 12)
    );
  }

  return {
    projectOverview: {
      projectName: String(overview.projectName || '').trim(),
      projectCategory: overview.projectCategory,
      projectType: overview.projectType.trim(),
      summary: overview.summary.trim(),
    },
    requirements: {
      functional,
      nonFunctional,
      userRoles,
      businessObjectives,
      platformRequirements,
      dataRequirements,
      integrationRequirements,
    },
  };
}
