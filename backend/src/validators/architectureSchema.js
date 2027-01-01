import { AppError, ErrorCodes } from '../utils/errors.js';
import { flattenRequirements } from './ambiguitySchema.js';
import { validateClassifyRequest } from './classificationSchema.js';

export const ARCHITECTURE_STATUSES = Object.freeze(['generated', 'insufficient_information']);
export const ALLOWED_MERMAID_HEADERS = Object.freeze([
  'flowchart',
  'graph',
  'sequencediagram',
  'erdiagram',
]);

const STATUS_SET = new Set(ARCHITECTURE_STATUSES);
const DANGEROUS_PATTERNS = [
  /%%\{/i,
  /<\s*script/i,
  /<\s*iframe/i,
  /<\s*foreignobject/i,
  /\bon[a-z]+\s*=/i,
  /javascript\s*:/i,
  /\bclick\s+\S+\s+/i,
];

export const ARCHITECTURE_RESPONSE_SCHEMA = Object.freeze({
  type: 'object',
  additionalProperties: false,
  required: ['status', 'title', 'summary', 'mermaidSource', 'components', 'notes'],
  properties: {
    status: { type: 'string', enum: [...ARCHITECTURE_STATUSES] },
    title: { type: 'string' },
    summary: { type: 'string' },
    mermaidSource: {
      type: 'string',
      description:
        'Valid Mermaid flowchart TD/LR syntax using plain labels (no HTML, no init directives, no click handlers). Empty string if status is insufficient_information.',
    },
    components: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'role', 'technology', 'relatedRequirementIds'],
        properties: {
          name: { type: 'string' },
          role: { type: 'string' },
          technology: { type: 'string' },
          relatedRequirementIds: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    notes: { type: 'array', items: { type: 'string' } },
  },
});

function isNonEmptyString(value, maxLen = 500) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLen;
}

/**
 * Validates incoming POST /api/generate-architecture request payload.
 */
export function validateArchitectureRequest(body) {
  const { projectName, projectDescription } = validateClassifyRequest(body);

  const classification =
    body.classification && typeof body.classification === 'object' ? body.classification : null;

  let requirements = null;
  let flatRequirements = [];
  let knownRequirementIds = new Set();
  if (
    body.requirements &&
    typeof body.requirements === 'object' &&
    !Array.isArray(body.requirements)
  ) {
    requirements = body.requirements;
    const flattened = flattenRequirements(requirements);
    flatRequirements = flattened.items;
    knownRequirementIds = flattened.idSet;
  }

  const scopeAnalysis =
    body.scopeAnalysis && typeof body.scopeAnalysis === 'object' ? body.scopeAnalysis : null;
  const technologyAnalysis =
    body.technologyAnalysis && typeof body.technologyAnalysis === 'object'
      ? body.technologyAnalysis
      : null;
  const roadmapAnalysis =
    body.roadmapAnalysis && typeof body.roadmapAnalysis === 'object' ? body.roadmapAnalysis : null;

  return {
    projectName,
    projectDescription,
    classification,
    requirements,
    flatRequirements,
    knownRequirementIds,
    scopeAnalysis,
    technologyAnalysis,
    roadmapAnalysis,
  };
}

/**
 * Validates Gemini's generated Mermaid architecture output strictly against
 * the same safety rules enforced by Phase 2's client-side diagram validator.
 */
export function validateArchitectureOutput(raw, { knownRequirementIds = new Set() } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI architecture response must be a JSON object.',
      502
    );
  }

  const errors = [];
  if (!STATUS_SET.has(raw.status)) {
    errors.push(`Invalid architecture status "${raw.status}".`);
  }
  if (!isNonEmptyString(raw.title, 160)) {
    errors.push('Invalid architecture title.');
  }
  if (!isNonEmptyString(raw.summary, 480)) {
    errors.push('Invalid architecture summary.');
  }

  const source =
    typeof raw.mermaidSource === 'string' ? raw.mermaidSource.replace(/\r\n/g, '\n').trim() : '';

  if (raw.status === 'generated') {
    if (!source) {
      errors.push('mermaidSource is required when status is "generated".');
    } else if (source.length > 15000) {
      errors.push('mermaidSource exceeds the maximum allowed length.');
    } else {
      for (const pattern of DANGEROUS_PATTERNS) {
        if (pattern.test(source)) {
          errors.push('mermaidSource contains disallowed directives or unsafe HTML/JS.');
          break;
        }
      }
      const firstMeaningfulLine = source
        .split('\n')
        .map((l) => l.trim())
        .find((l) => l && !l.startsWith('%%'));
      const header = firstMeaningfulLine?.split(/\s+/)[0]?.toLowerCase() || '';
      if (!ALLOWED_MERMAID_HEADERS.includes(header)) {
        errors.push(`Unsupported Mermaid diagram header "${header}".`);
      }
    }
  }

  const components = (Array.isArray(raw.components) ? raw.components : [])
    .map((c, idx) => {
      if (!c || typeof c !== 'object') {
        errors.push(`components[${idx}] must be an object.`);
        return null;
      }
      if (!isNonEmptyString(c.name, 100)) errors.push(`components[${idx}].name is invalid.`);
      if (!isNonEmptyString(c.role, 240)) errors.push(`components[${idx}].role is invalid.`);
      const tech = typeof c.technology === 'string' ? c.technology.trim().slice(0, 120) : '';
      const refs = Array.isArray(c.relatedRequirementIds)
        ? c.relatedRequirementIds
            .filter((r) => typeof r === 'string' && r.trim())
            .map((r) => r.trim())
            .filter((r) => knownRequirementIds.size === 0 || knownRequirementIds.has(r))
        : [];
      return {
        name: String(c.name || '').trim(),
        role: String(c.role || '').trim(),
        technology: tech || 'Unspecified',
        relatedRequirementIds: [...new Set(refs)],
      };
    })
    .filter(Boolean);

  const notes = Array.isArray(raw.notes)
    ? raw.notes
        .filter((n) => typeof n === 'string' && n.trim())
        .map((n) => n.trim().slice(0, 260))
        .slice(0, 8)
    : [];

  if (errors.length > 0) {
    throw new AppError(
      ErrorCodes.AI_INVALID_RESPONSE,
      'AI provider returned an invalid or unsafe architecture diagram.',
      502,
      errors.slice(0, 10)
    );
  }

  return {
    status: raw.status,
    title: raw.title.trim(),
    summary: raw.summary.trim(),
    mermaidSource: raw.status === 'generated' ? source : '',
    components,
    notes,
  };
}
