import {
  DIAGRAM_LIMITS,
  DIAGRAM_TYPE_MAP,
  SUPPORTED_MERMAID_HEADERS,
} from '../constants/diagramTypes.js';
import { extractDiagramHeader, normalizeMermaidSource } from './diagramFormatter.js';

// Reject ASCII control characters other than tab (0x09) and newline (0x0A).
// eslint-disable-next-line no-control-regex
const UNSAFE_CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

// Disallow Mermaid configuration directives that could override securityLevel or theme rules.
const INIT_DIRECTIVE_RE = /%%\{[\s\S]*?\}%%/;

// Disallow raw executable or embedding HTML tags inside Mermaid definitions.
const UNSAFE_HTML_TAG_RE =
  /<\s*\/?\s*(script|iframe|object|embed|foreignObject|link|meta|base|svg|style|form|input|button|audio|video|img)\b/i;

// Disallow inline event handler attributes (e.g., onclick=, onerror=).
const INLINE_HANDLER_RE = /\bon[a-z]+\s*=/i;

// Disallow unsafe URI schemes and click callbacks.
const UNSAFE_URI_RE = /\b(javascript|vbscript|data\s*:\s*text\/html)\s*:/i;
const CLICK_CALLBACK_RE = /^\s*click\s+\S+\s+(call|href)\b/im;

// Count Mermaid relationship/edge operators for basic complexity bounding.
const EDGE_OPERATOR_RE =
  /(-->|---|-\.-|-.->|==>|===|--o|--x|\|\|--|\}o--|\|\|\.\.|\}o\.\.|o\|--|\|o--)/g;

function fail(code, message) {
  return {
    valid: false,
    code,
    message,
    header: null,
    normalizedSource: '',
  };
}

/**
 * Validates Mermaid diagram source before passing it to Mermaid.js.
 * Treats all input as untrusted.
 */
export function validateDiagramSource(rawSource, diagramTypeId = null) {
  if (typeof rawSource !== 'string') {
    return fail('EMPTY_INPUT', 'Enter Mermaid diagram source before rendering.');
  }

  if (UNSAFE_CONTROL_CHARS_RE.test(rawSource)) {
    return fail(
      'INVALID_CHARACTERS',
      'Diagram source contains unsupported control characters. Remove them and try again.'
    );
  }

  const normalizedSource = normalizeMermaidSource(rawSource);
  if (!normalizedSource) {
    return fail('EMPTY_INPUT', 'Enter Mermaid diagram source before rendering.');
  }

  if (normalizedSource.length > DIAGRAM_LIMITS.maxChars) {
    return fail(
      'SIZE_LIMIT_EXCEEDED',
      `Diagram source exceeds the ${DIAGRAM_LIMITS.maxChars.toLocaleString()}-character limit.`
    );
  }

  const lines = normalizedSource.split('\n');
  if (lines.length > DIAGRAM_LIMITS.maxLines) {
    return fail(
      'LINE_LIMIT_EXCEEDED',
      `Diagram source exceeds the ${DIAGRAM_LIMITS.maxLines}-line limit.`
    );
  }

  if (INIT_DIRECTIVE_RE.test(normalizedSource)) {
    return fail(
      'BLOCKED_DIRECTIVE',
      'Mermaid %%{init:...}%% directives are disabled for security. Use standard diagram syntax only.'
    );
  }

  if (UNSAFE_HTML_TAG_RE.test(normalizedSource)) {
    return fail(
      'UNSAFE_CONTENT',
      'Raw HTML tags are not permitted in diagram source. Use plain text labels instead.'
    );
  }

  if (INLINE_HANDLER_RE.test(normalizedSource)) {
    return fail(
      'UNSAFE_CONTENT',
      'Inline event handler attributes are not permitted in diagram source.'
    );
  }

  if (UNSAFE_URI_RE.test(normalizedSource)) {
    return fail('UNSAFE_URI', 'Unsafe URI schemes (such as javascript:) are not permitted.');
  }

  if (CLICK_CALLBACK_RE.test(normalizedSource)) {
    return fail(
      'BLOCKED_INTERACTION',
      'Interactive click callbacks and external href links are disabled in diagram definitions.'
    );
  }

  const header = extractDiagramHeader(normalizedSource);
  if (!header) {
    return fail('EMPTY_INPUT', 'Enter a Mermaid diagram definition starting with a diagram type.');
  }

  if (!SUPPORTED_MERMAID_HEADERS.includes(header)) {
    return fail(
      'UNSUPPORTED_DIAGRAM_TYPE',
      `Unsupported diagram type "${header}". Supported types: ${SUPPORTED_MERMAID_HEADERS.join(', ')}.`
    );
  }

  if (diagramTypeId && DIAGRAM_TYPE_MAP[diagramTypeId]) {
    const typeConfig = DIAGRAM_TYPE_MAP[diagramTypeId];
    if (!typeConfig.allowedHeaders.includes(header)) {
      return fail(
        'DIAGRAM_TYPE_MISMATCH',
        `"${header}" does not match ${typeConfig.label}. Expected: ${typeConfig.allowedHeaders.join(', ')}.`
      );
    }
  }

  const edgeMatches = normalizedSource.match(EDGE_OPERATOR_RE);
  if (edgeMatches && edgeMatches.length > DIAGRAM_LIMITS.maxEdges) {
    return fail(
      'COMPLEXITY_LIMIT_EXCEEDED',
      `Diagram contains too many connections (${edgeMatches.length}). Limit is ${DIAGRAM_LIMITS.maxEdges}.`
    );
  }

  return {
    valid: true,
    code: null,
    message: null,
    header,
    normalizedSource,
  };
}
