import { AppError, ErrorCodes } from '../utils/errors.js';
import { validateClassifyRequest } from './classificationSchema.js';

export const IMPACT_LEVELS = Object.freeze(['High', 'Medium', 'Low']);
export const IMPORTANCE_LEVELS = Object.freeze(['Critical', 'Important', 'Optional']);
export const TRACEABILITY_STATUSES = Object.freeze([
  'Fully supported',
  'Partially supported',
  'Directly implied',
]);

const IMPACT_SET = new Set(IMPACT_LEVELS);
const IMPORTANCE_SET = new Set(IMPORTANCE_LEVELS);

const REQUIREMENT_SECTION_LABELS = Object.freeze([
  ['functional', 'Functional'],
  ['nonFunctional', 'Non-Functional'],
  ['userRoles', 'User Role'],
  ['businessObjectives', 'Business Objective'],
  ['platformRequirements', 'Platform'],
  ['dataRequirements', 'Data'],
  ['integrationRequirements', 'Integration'],
]);

const AMBIGUITY_ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'id',
    'originalStatement',
    'ambiguousPhrase',
    'explanation',
    'possibleInterpretations',
    'relatedRequirementIds',
    'impact',
    'confidence',
  ],
  properties: {
    id: { type: 'string' },
    originalStatement: { type: 'string' },
    ambiguousPhrase: { type: 'string' },
    explanation: { type: 'string' },
    possibleInterpretations: { type: 'array', items: { type: 'string' } },
    relatedRequirementIds: { type: 'array', items: { type: 'string' } },
    impact: { type: 'string', enum: [...IMPACT_LEVELS] },
    confidence: { type: 'number' },
  },
};

const MISSING_ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'id',
    'decision',
    'explanation',
    'relatedRequirementIds',
    'importance',
    'implementationBlocking',
    'evidence',
  ],
  properties: {
    id: { type: 'string' },
    decision: { type: 'string' },
    explanation: { type: 'string' },
    relatedRequirementIds: { type: 'array', items: { type: 'string' } },
    importance: { type: 'string', enum: [...IMPORTANCE_LEVELS] },
    implementationBlocking: { type: 'boolean' },
    evidence: { type: 'string' },
  },
};

const INCOMPLETE_ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'requirementId',
    'originalRequirement',
    'missingDetails',
    'whyClarificationNeeded',
    'impact',
  ],
  properties: {
    requirementId: { type: 'string' },
    originalRequirement: { type: 'string' },
    missingDetails: { type: 'array', items: { type: 'string' } },
    whyClarificationNeeded: { type: 'string' },
    impact: { type: 'string', enum: [...IMPACT_LEVELS] },
  },
};

/**
 * JSON Schema passed to Gemini's structured output `response_format.schema`.
 * Traceability and summary counts are computed deterministically on the backend.
 */
export const AMBIGUITY_RESPONSE_SCHEMA = Object.freeze({
  type: 'object',
  additionalProperties: false,
  required: ['ambiguities', 'missingInformation', 'incompleteRequirements'],
  properties: {
    ambiguities: { type: 'array', items: AMBIGUITY_ITEM_SCHEMA },
    missingInformation: { type: 'array', items: MISSING_ITEM_SCHEMA },
    incompleteRequirements: { type: 'array', items: INCOMPLETE_ITEM_SCHEMA },
  },
});

const MAX_ITEMS = 25;

function isNonEmptyString(value, maxLen = 500) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLen;
}

function isStringArray(value, { minItems = 0, maxItems = 10, maxItemLen = 240 } = {}) {
  if (!Array.isArray(value)) return false;
  if (value.length < minItems || value.length > maxItems) return false;
  return value.every((item) => isNonEmptyString(item, maxItemLen));
}

/**
 * Flattens Phase 4 requirement sections into a clean array and ID lookup set.
 */
export function flattenRequirements(requirements) {
  const items = [];
  const idSet = new Set();

  if (!requirements || typeof requirements !== 'object' || Array.isArray(requirements)) {
    return { items, idSet };
  }

  for (const [key, categoryLabel] of REQUIREMENT_SECTION_LABELS) {
    const list = requirements[key];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const id = typeof item.id === 'string' ? item.id.trim() : '';
      if (!id) continue;
      idSet.add(id);
      items.push({
        id,
        title: typeof item.title === 'string' ? item.title.trim() : '',
        description: typeof item.description === 'string' ? item.description.trim() : '',
        category: categoryLabel,
        evidenceLevel: item.evidenceLevel === 'directly_implied' ? 'directly_implied' : 'explicit',
        sourceText: typeof item.sourceText === 'string' ? item.sourceText.trim() : '',
      });
    }
  }

  return { items, idSet };
}

/**
 * Validates incoming POST /api/analyze-ambiguities payload.
 */
export function validateAmbiguityRequest(body) {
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
            .filter((item) => isNonEmptyString(item, 60))
            .map((item) => item.trim())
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
  };
}

function validateRelatedIds(ids, knownRequirementIds, errors, sectionName) {
  if (!Array.isArray(ids)) {
    errors.push(`${sectionName}: relatedRequirementIds must be an array.`);
    return [];
  }
  const normalized = [];
  for (const rawId of ids) {
    if (!isNonEmptyString(rawId, 30)) {
      errors.push(`${sectionName}: invalid requirement ID reference.`);
      continue;
    }
    const id = rawId.trim();
    if (!knownRequirementIds.has(id)) {
      errors.push(`${sectionName}: unknown requirement ID "${id}".`);
      continue;
    }
    if (!normalized.includes(id)) {
      normalized.push(id);
    }
  }
  return normalized;
}

/**
 * Strictly validates Gemini's structured ambiguity, missing info, and incomplete requirements output.
 * Verifies every referenced requirement ID exists in the supplied Phase 4 requirements.
 */
export function validateAmbiguityOutput(raw, knownRequirementIds = new Set()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI ambiguity analysis response must be a JSON object.',
      502
    );
  }

  const errors = [];
  const seenFindingIds = new Set();

  if (!Array.isArray(raw.ambiguities) || raw.ambiguities.length > MAX_ITEMS) {
    errors.push('ambiguities must be an array within item limits.');
  }
  if (!Array.isArray(raw.missingInformation) || raw.missingInformation.length > MAX_ITEMS) {
    errors.push('missingInformation must be an array within item limits.');
  }
  if (!Array.isArray(raw.incompleteRequirements) || raw.incompleteRequirements.length > MAX_ITEMS) {
    errors.push('incompleteRequirements must be an array within item limits.');
  }

  const ambiguities = [];
  if (Array.isArray(raw.ambiguities)) {
    for (const item of raw.ambiguities) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        errors.push('ambiguities: item must be an object.');
        continue;
      }
      const id = isNonEmptyString(item.id, 30) ? item.id.trim() : '';
      if (!id) errors.push('ambiguities: missing or invalid id.');
      else if (seenFindingIds.has(id)) errors.push(`ambiguities: duplicate id "${id}".`);
      else seenFindingIds.add(id);

      if (!isNonEmptyString(item.originalStatement, 400)) {
        errors.push('ambiguities: invalid originalStatement.');
      }
      if (!isNonEmptyString(item.ambiguousPhrase, 120)) {
        errors.push('ambiguities: invalid ambiguousPhrase.');
      }
      if (!isNonEmptyString(item.explanation, 500)) {
        errors.push('ambiguities: invalid explanation.');
      }
      if (
        !isStringArray(item.possibleInterpretations, { minItems: 0, maxItems: 6, maxItemLen: 180 })
      ) {
        errors.push('ambiguities: invalid possibleInterpretations.');
      }
      if (!IMPACT_SET.has(item.impact)) {
        errors.push('ambiguities: invalid impact.');
      }
      if (
        typeof item.confidence !== 'number' ||
        !Number.isFinite(item.confidence) ||
        item.confidence < 0 ||
        item.confidence > 1
      ) {
        errors.push('ambiguities: confidence must be between 0 and 1.');
      }

      const relatedRequirementIds = validateRelatedIds(
        item.relatedRequirementIds,
        knownRequirementIds,
        errors,
        'ambiguities'
      );

      ambiguities.push({
        id,
        originalStatement: String(item.originalStatement || '').trim(),
        ambiguousPhrase: String(item.ambiguousPhrase || '').trim(),
        explanation: String(item.explanation || '').trim(),
        possibleInterpretations: Array.isArray(item.possibleInterpretations)
          ? item.possibleInterpretations.map((p) => String(p).trim())
          : [],
        relatedRequirementIds,
        impact: item.impact,
        confidence: Math.round(item.confidence * 100) / 100,
      });
    }
  }

  const missingInformation = [];
  if (Array.isArray(raw.missingInformation)) {
    for (const item of raw.missingInformation) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        errors.push('missingInformation: item must be an object.');
        continue;
      }
      const id = isNonEmptyString(item.id, 30) ? item.id.trim() : '';
      if (!id) errors.push('missingInformation: missing or invalid id.');
      else if (seenFindingIds.has(id)) errors.push(`missingInformation: duplicate id "${id}".`);
      else seenFindingIds.add(id);

      if (!isNonEmptyString(item.decision, 140)) {
        errors.push('missingInformation: invalid decision.');
      }
      if (!isNonEmptyString(item.explanation, 500)) {
        errors.push('missingInformation: invalid explanation.');
      }
      if (!IMPORTANCE_SET.has(item.importance)) {
        errors.push('missingInformation: invalid importance.');
      }
      if (typeof item.implementationBlocking !== 'boolean') {
        errors.push('missingInformation: implementationBlocking must be a boolean.');
      }
      if (!isNonEmptyString(item.evidence, 350)) {
        errors.push('missingInformation: invalid evidence.');
      }

      const relatedRequirementIds = validateRelatedIds(
        item.relatedRequirementIds,
        knownRequirementIds,
        errors,
        'missingInformation'
      );

      missingInformation.push({
        id,
        decision: String(item.decision || '').trim(),
        explanation: String(item.explanation || '').trim(),
        relatedRequirementIds,
        importance: item.importance,
        implementationBlocking: item.implementationBlocking,
        evidence: String(item.evidence || '').trim(),
      });
    }
  }

  const incompleteRequirements = [];
  const seenIncompleteReqIds = new Set();
  if (Array.isArray(raw.incompleteRequirements)) {
    for (const item of raw.incompleteRequirements) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        errors.push('incompleteRequirements: item must be an object.');
        continue;
      }
      const reqId = isNonEmptyString(item.requirementId, 30) ? item.requirementId.trim() : '';
      if (!reqId || !knownRequirementIds.has(reqId)) {
        errors.push(`incompleteRequirements: unknown requirementId "${reqId}".`);
      } else if (seenIncompleteReqIds.has(reqId)) {
        errors.push(`incompleteRequirements: duplicate requirementId "${reqId}".`);
      } else {
        seenIncompleteReqIds.add(reqId);
      }

      if (!isNonEmptyString(item.originalRequirement, 300)) {
        errors.push('incompleteRequirements: invalid originalRequirement.');
      }
      if (!isStringArray(item.missingDetails, { minItems: 1, maxItems: 8, maxItemLen: 220 })) {
        errors.push('incompleteRequirements: missingDetails must be a non-empty string array.');
      }
      if (!isNonEmptyString(item.whyClarificationNeeded, 400)) {
        errors.push('incompleteRequirements: invalid whyClarificationNeeded.');
      }
      if (!IMPACT_SET.has(item.impact)) {
        errors.push('incompleteRequirements: invalid impact.');
      }

      incompleteRequirements.push({
        requirementId: reqId,
        originalRequirement: String(item.originalRequirement || '').trim(),
        missingDetails: Array.isArray(item.missingDetails)
          ? item.missingDetails.map((d) => String(d).trim())
          : [],
        whyClarificationNeeded: String(item.whyClarificationNeeded || '').trim(),
        impact: item.impact,
      });
    }
  }

  if (errors.length > 0) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI provider returned an incomplete or invalid ambiguity analysis payload.',
      502,
      errors.slice(0, 12)
    );
  }

  return {
    ambiguities,
    missingInformation,
    incompleteRequirements,
  };
}
