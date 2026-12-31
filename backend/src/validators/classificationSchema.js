import { AppError, ErrorCodes } from '../utils/errors.js';

export const CLASSIFICATION_LIMITS = Object.freeze({
  maxProjectNameChars: 100,
  minDescriptionChars: 10,
  maxDescriptionChars: 12000,
});

export const PROJECT_CATEGORIES = Object.freeze([
  'E-commerce',
  'Business Website',
  'Portfolio Website',
  'Web Application',
  'Mobile Application',
  'Desktop Application',
  'SaaS Platform',
  'API / Backend System',
  'AI / Machine Learning',
  'Data Analytics',
  'Automation System',
  'Management System',
  'Educational Platform',
  'Social Platform',
  'Marketplace',
  'Other',
]);

const CATEGORY_SET = new Set(PROJECT_CATEGORIES);

/**
 * JSON Schema passed directly to Gemini's structured output `response_format.schema`.
 */
export const CLASSIFICATION_RESPONSE_SCHEMA = Object.freeze({
  type: 'object',
  additionalProperties: false,
  required: [
    'primaryCategory',
    'secondaryCategory',
    'projectType',
    'summary',
    'mainPurpose',
    'platform',
    'confidence',
    'evidence',
    'uncertainties',
  ],
  properties: {
    primaryCategory: {
      type: 'string',
      enum: [...PROJECT_CATEGORIES],
    },
    secondaryCategory: {
      type: ['string', 'null'],
      enum: [...PROJECT_CATEGORIES, null],
    },
    projectType: {
      type: 'string',
    },
    summary: {
      type: 'string',
    },
    mainPurpose: {
      type: 'string',
    },
    platform: {
      type: 'array',
      items: { type: 'string' },
    },
    confidence: {
      type: 'number',
    },
    evidence: {
      type: 'array',
      items: { type: 'string' },
    },
    uncertainties: {
      type: 'array',
      items: { type: 'string' },
    },
  },
});

function isNonEmptyString(value, maxLen = 600) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLen;
}

function isStringArray(value, { minItems = 0, maxItems = 12, maxItemLen = 300 } = {}) {
  if (!Array.isArray(value)) return false;
  if (value.length < minItems || value.length > maxItems) return false;
  return value.every((item) => isNonEmptyString(item, maxItemLen));
}

/**
 * Validates incoming POST /api/classify request payload.
 */
export function validateClassifyRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(
      ErrorCodes.VALIDATION_ERROR,
      'Request body must be a JSON object with projectDescription.',
      400
    );
  }

  const rawName = body.projectName;
  let projectName = '';
  if (rawName !== undefined && rawName !== null) {
    if (typeof rawName !== 'string') {
      throw new AppError(ErrorCodes.VALIDATION_ERROR, 'projectName must be a string.', 400);
    }
    projectName = rawName.trim();
    if (projectName.length > CLASSIFICATION_LIMITS.maxProjectNameChars) {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        `projectName must be ${CLASSIFICATION_LIMITS.maxProjectNameChars} characters or fewer.`,
        400
      );
    }
  }

  if (typeof body.projectDescription !== 'string') {
    throw new AppError(
      ErrorCodes.VALIDATION_ERROR,
      'projectDescription is required and must be a string.',
      400
    );
  }

  const projectDescription = body.projectDescription.trim();
  if (!projectDescription) {
    throw new AppError(ErrorCodes.VALIDATION_ERROR, 'projectDescription cannot be empty.', 400);
  }

  if (projectDescription.length < CLASSIFICATION_LIMITS.minDescriptionChars) {
    throw new AppError(
      ErrorCodes.VALIDATION_ERROR,
      `projectDescription must be at least ${CLASSIFICATION_LIMITS.minDescriptionChars} characters.`,
      400
    );
  }

  if (projectDescription.length > CLASSIFICATION_LIMITS.maxDescriptionChars) {
    throw new AppError(
      ErrorCodes.VALIDATION_ERROR,
      `projectDescription exceeds the ${CLASSIFICATION_LIMITS.maxDescriptionChars}-character limit.`,
      400
    );
  }

  return { projectName, projectDescription };
}

/**
 * Strictly validates Gemini's structured classification response.
 * Rejects malformed or incomplete output instead of silently fabricating defaults.
 */
export function validateClassificationOutput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI classification response must be a JSON object.',
      502
    );
  }

  const errors = [];

  if (!CATEGORY_SET.has(raw.primaryCategory)) {
    errors.push('Invalid primaryCategory.');
  }

  if (raw.secondaryCategory !== null && !CATEGORY_SET.has(raw.secondaryCategory)) {
    errors.push('Invalid secondaryCategory.');
  }

  if (!isNonEmptyString(raw.projectType, 120)) {
    errors.push('projectType must be a non-empty string.');
  }

  if (!isNonEmptyString(raw.summary, 500)) {
    errors.push('summary must be a non-empty string.');
  }

  if (!isNonEmptyString(raw.mainPurpose, 350)) {
    errors.push('mainPurpose must be a non-empty string.');
  }

  if (!isStringArray(raw.platform, { minItems: 1, maxItems: 6, maxItemLen: 60 })) {
    errors.push('platform must be a non-empty array of short strings.');
  }

  if (
    typeof raw.confidence !== 'number' ||
    !Number.isFinite(raw.confidence) ||
    raw.confidence < 0 ||
    raw.confidence > 1
  ) {
    errors.push('confidence must be a finite number between 0 and 1.');
  }

  if (!isStringArray(raw.evidence, { minItems: 0, maxItems: 10, maxItemLen: 300 })) {
    errors.push('evidence must be an array of strings.');
  }

  if (!isStringArray(raw.uncertainties, { minItems: 0, maxItems: 10, maxItemLen: 300 })) {
    errors.push('uncertainties must be an array of strings.');
  }

  if (errors.length > 0) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI provider returned an incomplete or invalid classification payload.',
      502,
      errors
    );
  }

  const secondaryCategory =
    raw.secondaryCategory === null || raw.secondaryCategory === raw.primaryCategory
      ? null
      : raw.secondaryCategory;

  return {
    primaryCategory: raw.primaryCategory,
    secondaryCategory,
    projectType: raw.projectType.trim(),
    summary: raw.summary.trim(),
    mainPurpose: raw.mainPurpose.trim(),
    platform: raw.platform.map((item) => item.trim()),
    confidence: Math.round(raw.confidence * 100) / 100,
    evidence: raw.evidence.map((item) => item.trim()),
    uncertainties: raw.uncertainties.map((item) => item.trim()),
  };
}
