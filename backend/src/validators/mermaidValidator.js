export const ALLOWED_MERMAID_HEADERS = Object.freeze([
  'flowchart',
  'graph',
  'sequencediagram',
  'erdiagram',
]);

export const MAX_MERMAID_CHARS = 15000;

const DANGEROUS_PATTERNS = [
  /%%\{/i,
  /<\s*script/i,
  /<\s*iframe/i,
  /<\s*foreignobject/i,
  /<\s*object/i,
  /<\s*embed/i,
  /\bon[a-z]+\s*=/i,
  /javascript\s*:/i,
  /vbscript\s*:/i,
  /\bclick\s+\S+\s+/i,
];

const RESERVED_NODE_IDS = new Set([
  'end',
  'subgraph',
  'class',
  'classdef',
  'style',
  'linkstyle',
  'click',
  'graph',
  'flowchart',
  'default',
  'direction',
]);

const FLOWCHART_SHAPES = new Set(['rect', 'rounded', 'database', 'decision', 'subroutine']);

/**
 * Removes accidental Markdown code fences (e.g. ```mermaid ... ```) and normalizes line endings.
 */
export function extractAndSanitizeMermaidSource(raw) {
  if (typeof raw !== 'string') return '';
  let text = raw.replace(/\r\n?/g, '\n').trim();

  // Strip surrounding ```mermaid ... ``` or ``` ... ``` fences (even if repeated once).
  const fencedMatch = text.match(/^```(?:mermaid)?[ \t]*\n([\s\S]*?)(?:\n```[ \t]*)?$/i);
  if (fencedMatch && fencedMatch[1]) {
    text = fencedMatch[1].trim();
  }

  // Strip any stray leading/trailing fence lines.
  text = text
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .filter((line, idx, arr) => {
      const trimmed = line.trim();
      if ((idx === 0 || idx === arr.length - 1) && /^```(?:mermaid)?$/i.test(trimmed)) {
        return false;
      }
      return true;
    })
    .join('\n')
    .trim();

  return text;
}

/**
 * Sanitizes a Mermaid node identifier into a safe alphanumeric/underscore token.
 */
function sanitizeNodeId(rawId, fallbackIndex, usedIds) {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^A-Za-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  let id = cleaned || `N${fallbackIndex + 1}`;
  if (/^[0-9]/.test(id)) {
    id = `N_${id}`;
  }
  if (RESERVED_NODE_IDS.has(id.toLowerCase())) {
    id = `node_${id}`;
  }

  let candidate = id;
  let suffix = 2;
  while (usedIds.has(candidate)) {
    candidate = `${id}_${suffix}`;
    suffix += 1;
  }
  usedIds.add(candidate);
  return candidate;
}

/**
 * Sanitizes display text for insertion inside double-quoted Mermaid labels.
 * Uses `#quot;` (Mermaid's standard quote entity) so Mermaid 13 parses cleanly.
 */
function sanitizeLabel(rawLabel, fallback = 'Component', maxLen = 90) {
  const text = String(rawLabel || '')
    .replace(/<[^>]*>/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/"/g, '#quot;')
    .replace(/\|/g, '/');

  const trimmed = text.slice(0, maxLen).trim();
  return trimmed || fallback;
}

function formatNodeDeclaration(id, label, shape) {
  const safeShape = FLOWCHART_SHAPES.has(shape) ? shape : 'rect';
  switch (safeShape) {
    case 'rounded':
      return `${id}(["${label}"])`;
    case 'database':
      return `${id}[("${label}")]`;
    case 'decision':
      return `${id}{"${label}"}`;
    case 'subroutine':
      return `${id}[["${label}"]]`;
    default:
      return `${id}["${label}"]`;
  }
}

/**
 * Checks structural Mermaid syntax invariants (balanced quotes, brackets, edge pipes,
 * unquoted special chars in flowchart node labels, subgraph/end balance, truncated lines).
 */
export function validateMermaidSyntax(rawSource) {
  const source = extractAndSanitizeMermaidSource(rawSource);
  const errors = [];

  if (!source) {
    return {
      valid: false,
      normalizedSource: '',
      header: null,
      errors: ['Mermaid source is empty.'],
    };
  }

  if (source.length > MAX_MERMAID_CHARS) {
    return {
      valid: false,
      normalizedSource: '',
      header: null,
      errors: [`mermaidSource exceeds the ${MAX_MERMAID_CHARS}-character limit.`],
    };
  }

  for (const pattern of DANGEROUS_PATTERNS) {
    if (pattern.test(source)) {
      return {
        valid: false,
        normalizedSource: '',
        header: null,
        errors: ['mermaidSource contains disallowed directives or unsafe HTML/JS.'],
      };
    }
  }

  const lines = source.split('\n');
  const firstMeaningfulIndex = lines.findIndex((l) => {
    const t = l.trim();
    return t && !t.startsWith('%%');
  });

  if (firstMeaningfulIndex === -1) {
    return {
      valid: false,
      normalizedSource: '',
      header: null,
      errors: ['Mermaid source has no diagram header.'],
    };
  }

  const headerLine = lines[firstMeaningfulIndex].trim();
  const header = headerLine.split(/\s+/)[0]?.toLowerCase() || '';
  if (!ALLOWED_MERMAID_HEADERS.includes(header)) {
    return {
      valid: false,
      normalizedSource: '',
      header,
      errors: [`Unsupported Mermaid diagram header "${header}".`],
    };
  }

  const isFlowchart = header === 'flowchart' || header === 'graph';
  const bodyLines = lines
    .slice(firstMeaningfulIndex + 1)
    .map((text, offset) => ({ text: text.trim(), lineNo: firstMeaningfulIndex + offset + 2 }))
    .filter((item) => item.text && !item.text.startsWith('%%'));

  if (bodyLines.length === 0) {
    errors.push('Diagram contains no nodes or connections after the header line.');
  }

  if (isFlowchart) {
    let subgraphDepth = 0;

    for (const { text, lineNo } of bodyLines) {
      // Track subgraph / end blocks.
      if (/^subgraph\b/i.test(text)) {
        subgraphDepth += 1;
      } else if (/^end$/i.test(text)) {
        subgraphDepth -= 1;
        if (subgraphDepth < 0) {
          errors.push(`Line ${lineNo}: Unexpected "end" without a matching subgraph.`);
          subgraphDepth = 0;
        }
        continue;
      }

      // Skip direction statements inside subgraphs.
      if (/^direction\s+(TB|TD|BT|RL|LR)$/i.test(text)) {
        continue;
      }

      // Reject bare backslash-escaped quotes (\" breaks Mermaid 13 unquoted labels).
      if (/\\"/.test(text) && !/"[^"]*\\"[^"]*"/.test(text)) {
        errors.push(
          `Line ${lineNo}: Escaped quote (\\") is invalid; use #quot; inside quoted labels.`
        );
      }

      // Scan quotes, brackets, and edge pipes for balance.
      let inQuotes = false;
      let inPipe = false;
      const bracketStack = [];
      let pipeCount = 0;

      for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        const prev = i > 0 ? text[i - 1] : '';

        if (ch === '"' && prev !== '\\') {
          inQuotes = !inQuotes;
          continue;
        }
        if (inQuotes) continue;

        if (ch === '|') {
          inPipe = !inPipe;
          pipeCount += 1;
          continue;
        }
        if (inPipe) continue;

        if (ch === '[' || ch === '(' || ch === '{') {
          // If already inside a square node label [...], unquoted ( ) [ ] { } break Mermaid 13.
          const top = bracketStack[bracketStack.length - 1];
          if (top === '[' && (ch === '{' || ch === '[')) {
            // Allow [[subroutine]] and [(database)] directly at label start.
            const isDoubleBracketStart = ch === '[' && prev === '[';
            if (!isDoubleBracketStart) {
              errors.push(
                `Line ${lineNo}, col ${i + 1}: Unquoted "${ch}" inside node label; wrap the label in double quotes.`
              );
              break;
            }
          }
          if (top === '[' && ch === '(' && prev !== '[') {
            errors.push(
              `Line ${lineNo}, col ${i + 1}: Unquoted "(" inside node label; wrap the label in double quotes.`
            );
            break;
          }
          bracketStack.push(ch);
        } else if (ch === ']' || ch === ')' || ch === '}') {
          const expectedOpen = ch === ']' ? '[' : ch === ')' ? '(' : '{';
          const top = bracketStack.pop();
          if (top !== expectedOpen) {
            errors.push(`Line ${lineNo}, col ${i + 1}: Unmatched closing "${ch}".`);
            break;
          }
        }
      }

      if (inQuotes) {
        errors.push(`Line ${lineNo}: Unclosed string literal (missing closing ").`);
      }
      if (inPipe || pipeCount % 2 === 1) {
        errors.push(`Line ${lineNo}: Unclosed edge label (missing closing |).`);
      }
      if (bracketStack.length > 0) {
        const unclosed = bracketStack[bracketStack.length - 1];
        const expected = unclosed === '[' ? ']' : unclosed === '(' ? ')' : '}';
        errors.push(`Line ${lineNo}: Unclosed "${unclosed}" — missing closing "${expected}".`);
      }
      if (/(-->|---|-\.->|==>)$/.test(text)) {
        errors.push(`Line ${lineNo}: Incomplete connection ending with an arrow.`);
      }
    }

    if (subgraphDepth > 0) {
      errors.push(`${subgraphDepth} unclosed subgraph block(s) — missing "end".`);
    }
  }

  return {
    valid: errors.length === 0,
    normalizedSource: errors.length === 0 ? source : '',
    header,
    errors: errors.slice(0, 8),
  };
}

/**
 * Deterministically compiles structured graph data ({ direction, nodes, edges })
 * into guaranteed-valid Mermaid 13 flowchart syntax.
 *
 * Eliminates JSON quote-escaping truncation bugs (e.g. `Teacher["` closing a JSON string early)
 * because Gemini never has to embed raw Mermaid quotes inside a JSON string field.
 */
export function compileFlowchartFromGraph({ direction = 'TD', nodes = [], edges = [] } = {}) {
  const safeDirection = String(direction || 'TD').toUpperCase() === 'LR' ? 'LR' : 'TD';
  const usedIds = new Set();
  const idMap = new Map();
  const ungrouped = [];
  const groups = new Map();

  for (let i = 0; i < nodes.length; i += 1) {
    const raw = nodes[i];
    if (!raw || typeof raw !== 'object') continue;
    const rawId = typeof raw.id === 'string' ? raw.id.trim() : '';
    const label = sanitizeLabel(raw.label, rawId || `Node ${i + 1}`, 80);
    const id = sanitizeNodeId(rawId, i, usedIds);
    const shape = typeof raw.shape === 'string' ? raw.shape.trim().toLowerCase() : 'rect';
    const group =
      typeof raw.group === 'string' && raw.group.trim() ? sanitizeLabel(raw.group, '', 50) : '';

    const entry = { id, label, shape, group };
    if (rawId) idMap.set(rawId, id);
    idMap.set(id, id);

    if (group) {
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(entry);
    } else {
      ungrouped.push(entry);
    }
  }

  const lines = [`flowchart ${safeDirection}`];

  let groupIdx = 0;
  for (const [groupName, groupNodes] of groups.entries()) {
    groupIdx += 1;
    const groupId = sanitizeNodeId(`group_${groupIdx}`, groupIdx, usedIds);
    lines.push(`  subgraph ${groupId}["${groupName}"]`);
    for (const node of groupNodes) {
      lines.push(`    ${formatNodeDeclaration(node.id, node.label, node.shape)}`);
    }
    lines.push('  end');
  }

  for (const node of ungrouped) {
    lines.push(`  ${formatNodeDeclaration(node.id, node.label, node.shape)}`);
  }

  const edgeDedup = new Set();
  for (const rawEdge of edges) {
    if (!rawEdge || typeof rawEdge !== 'object') continue;
    const fromId = idMap.get(String(rawEdge.from || '').trim());
    const toId = idMap.get(String(rawEdge.to || '').trim());
    if (!fromId || !toId || fromId === toId) continue;

    const label =
      typeof rawEdge.label === 'string' && rawEdge.label.trim()
        ? sanitizeLabel(rawEdge.label, '', 50)
        : '';
    const key = `${fromId}->${toId}:${label}`;
    if (edgeDedup.has(key)) continue;
    edgeDedup.add(key);

    if (label) {
      lines.push(`  ${fromId} -->|"${label}"| ${toId}`);
    } else {
      lines.push(`  ${fromId} --> ${toId}`);
    }
  }

  const compiled = lines.join('\n');
  const check = validateMermaidSyntax(compiled);
  return {
    mermaidSource: check.valid ? check.normalizedSource : '',
    valid: check.valid,
    errors: check.errors,
    nodeCount: usedIds.size - groupIdx,
    edgeCount: edgeDedup.size,
  };
}
