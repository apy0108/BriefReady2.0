/**
 * Strips accidental Markdown code fences (e.g. ```mermaid ... ```) around Mermaid source.
 */
export function stripMarkdownCodeFences(source) {
  if (typeof source !== 'string') {
    return '';
  }
  let text = source.replace(/\r\n?/g, '\n').trim();
  const fenced = text.match(/^```(?:mermaid)?[ \t]*\n([\s\S]*?)(?:\n```[ \t]*)?$/i);
  if (fenced && fenced[1]) {
    text = fenced[1].trim();
  }
  return text
    .split('\n')
    .filter((line, idx, arr) => {
      const trimmed = line.trim();
      if ((idx === 0 || idx === arr.length - 1) && /^```(?:mermaid)?$/i.test(trimmed)) {
        return false;
      }
      return true;
    })
    .join('\n')
    .trim();
}

export function normalizeMermaidSource(source) {
  if (typeof source !== 'string') {
    return '';
  }
  return stripMarkdownCodeFences(source)
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .trim();
}

export function getSourceStats(source) {
  const normalized = typeof source === 'string' ? source.replace(/\r\n?/g, '\n') : '';
  if (!normalized.trim()) {
    return { chars: 0, lines: 0, nonEmptyLines: 0 };
  }
  const lines = normalized.split('\n');
  const nonEmptyLines = lines.filter((line) => line.trim() && !line.trim().startsWith('%%')).length;
  return {
    chars: normalized.length,
    lines: lines.length,
    nonEmptyLines,
  };
}

export function extractDiagramHeader(source) {
  const normalized = normalizeMermaidSource(source);
  if (!normalized) {
    return null;
  }
  const lines = normalized.split('\n');
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('%%')) {
      continue;
    }
    const token = line.split(/\s+/)[0];
    return token || null;
  }
  return null;
}

export function slugifyFilenamePart(value, fallback = 'briefready-diagram') {
  if (typeof value !== 'string') {
    return fallback;
  }
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || fallback;
}

export function buildExportFilename({ projectName, diagramType, extension }) {
  const ext = String(extension || 'svg')
    .toLowerCase()
    .replace(/^\./, '');
  const projectSlug = slugifyFilenamePart(projectName, 'briefready');
  const typeSlug = slugifyFilenamePart(diagramType, 'architecture');
  const timestamp = new Date().toISOString().slice(0, 10);
  return `${projectSlug}-${typeSlug}-${timestamp}.${ext}`;
}
