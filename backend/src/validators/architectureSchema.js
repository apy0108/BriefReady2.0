import { AppError, ErrorCodes } from '../utils/errors.js';
import { flattenRequirements } from './ambiguitySchema.js';
import { validateClassifyRequest } from './classificationSchema.js';
import {
  ALLOWED_MERMAID_HEADERS,
  compileFlowchartFromGraph,
  validateMermaidSyntax,
} from './mermaidValidator.js';

export const ARCHITECTURE_STATUSES = Object.freeze(['generated', 'insufficient_information']);
export { ALLOWED_MERMAID_HEADERS };

const STATUS_SET = new Set(ARCHITECTURE_STATUSES);

/**
 * Gemini structured-output schema: emits structured nodes & edges instead of raw
 * quote-heavy Mermaid syntax inside a JSON string (which previously caused Gemini
 * structured decoding to terminate `mermaidSource` early at unescaped quotes).
 */
export const ARCHITECTURE_GEMINI_SCHEMA = Object.freeze({
  type: 'object',
  additionalProperties: false,
  required: ['status', 'title', 'summary', 'direction', 'nodes', 'edges', 'components', 'notes'],
  properties: {
    status: { type: 'string', enum: [...ARCHITECTURE_STATUSES] },
    title: { type: 'string' },
    summary: { type: 'string' },
    direction: { type: 'string', enum: ['TD', 'LR'] },
    nodes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'label', 'shape', 'group'],
        properties: {
          id: {
            type: 'string',
            description:
              'Short alphanumeric/underscore node ID (e.g. teacher_portal, api_service).',
          },
          label: {
            type: 'string',
            description: 'Plain human-readable node label (no quotes, HTML, or brackets needed).',
          },
          shape: {
            type: 'string',
            enum: ['rect', 'rounded', 'database', 'decision', 'subroutine'],
          },
          group: {
            type: 'string',
            description: 'Optional logical layer/subgraph name, or empty string if ungrouped.',
          },
        },
      },
    },
    edges: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['from', 'to', 'label'],
        properties: {
          from: { type: 'string', description: 'Exact node id of the source node.' },
          to: { type: 'string', description: 'Exact node id of the target node.' },
          label: {
            type: 'string',
            description: 'Short directional action label (or empty string).',
          },
        },
      },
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

  let finalMermaidSource = '';

  if (raw.status === 'generated') {
    const hasStructuredGraph = Array.isArray(raw.nodes) && raw.nodes.length > 0;

    if (hasStructuredGraph) {
      const compiled = compileFlowchartFromGraph({
        direction: raw.direction || 'TD',
        nodes: raw.nodes,
        edges: Array.isArray(raw.edges) ? raw.edges : [],
      });
      if (!compiled.valid || !compiled.mermaidSource) {
        errors.push(
          ...(compiled.errors.length ? compiled.errors : ['Failed to compile Mermaid graph.'])
        );
      } else {
        finalMermaidSource = compiled.mermaidSource;
      }
    } else {
      const check = validateMermaidSyntax(raw.mermaidSource);
      if (!check.valid) {
        errors.push(...check.errors);
      } else {
        finalMermaidSource = check.normalizedSource;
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
    mermaidSource: raw.status === 'generated' ? finalMermaidSource : '',
    components,
    notes,
  };
}
