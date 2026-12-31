import { DIAGRAM_LIMITS } from '../constants/diagramTypes.js';
import { validateDiagramSource } from '../utils/diagramValidator.js';
import { sanitizeSvg } from '../utils/svgSanitizer.js';

let mermaidModulePromise = null;
let mermaidLoadDurationMs = null;
let renderCounter = 0;

// Bounded LRU cache keyed by validated normalized Mermaid source.
const renderCache = new Map();

function getCached(key) {
  if (!renderCache.has(key)) {
    return null;
  }
  const value = renderCache.get(key);
  // Promote entry to most-recently-used position.
  renderCache.delete(key);
  renderCache.set(key, value);
  return value;
}

function setCached(key, value) {
  if (renderCache.has(key)) {
    renderCache.delete(key);
  } else if (renderCache.size >= DIAGRAM_LIMITS.maxCacheEntries) {
    const oldestKey = renderCache.keys().next().value;
    if (oldestKey !== undefined) {
      renderCache.delete(oldestKey);
    }
  }
  renderCache.set(key, value);
}

/**
 * Removes temporary DOM nodes that Mermaid leaves behind on failed parses.
 */
function cleanupMermaidTempNodes(renderId) {
  if (typeof document === 'undefined') return;
  const candidateIds = [renderId, `d${renderId}`, `i${renderId}`];
  for (const id of candidateIds) {
    const node = document.getElementById(id);
    if (node) {
      node.remove();
    }
  }
}

function toSafeErrorMessage(error) {
  const raw = error instanceof Error ? error.message : String(error || '');
  // Strip noisy stack lines and keep concise syntax context.
  const firstLine = raw.split('\n')[0]?.trim() || '';
  if (!firstLine) {
    return 'Unable to render Mermaid syntax. Check the diagram definition and try again.';
  }
  const truncated = firstLine.length > 180 ? `${firstLine.slice(0, 177)}…` : firstLine;
  return `Diagram syntax error: ${truncated}`;
}

/**
 * Lazily loads and initializes Mermaid.js exactly once with restrictive security settings.
 */
export async function loadMermaid() {
  if (!mermaidModulePromise) {
    const startedAt = performance.now();
    mermaidModulePromise = import('mermaid')
      .then((mod) => {
        const mermaid = mod.default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          suppressErrorRendering: true,
          maxTextSize: DIAGRAM_LIMITS.maxChars,
          maxEdges: DIAGRAM_LIMITS.maxEdges,
          theme: 'base',
          themeVariables: {
            fontFamily:
              'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
            fontSize: '14px',
            primaryColor: '#f8fafc',
            primaryTextColor: '#0f172a',
            primaryBorderColor: '#475569',
            lineColor: '#64748b',
            secondaryColor: '#f1f5f9',
            tertiaryColor: '#ffffff',
            clusterBkg: '#f8fafc',
            clusterBorder: '#cbd5e1',
            edgeLabelBackground: '#ffffff',
          },
          flowchart: {
            htmlLabels: false,
            curve: 'basis',
            padding: 14,
          },
          er: {
            useMaxWidth: false,
          },
          sequence: {
            useMaxWidth: false,
          },
        });
        mermaidLoadDurationMs = Math.round((performance.now() - startedAt) * 100) / 100;
        return mermaid;
      })
      .catch((error) => {
        mermaidModulePromise = null;
        throw error;
      });
  }
  return mermaidModulePromise;
}

export function clearDiagramCache() {
  renderCache.clear();
}

export function getMermaidStats() {
  return {
    loaded: mermaidLoadDurationMs !== null,
    loadMs: mermaidLoadDurationMs,
    cacheSize: renderCache.size,
  };
}

/**
 * Validates, renders, sanitizes, and caches a Mermaid diagram on the client.
 * Returns structured results instead of throwing raw Mermaid errors to UI components.
 */
export async function renderMermaidDiagram(rawSource, { diagramTypeId = null } = {}) {
  const validation = validateDiagramSource(rawSource, diagramTypeId);
  if (!validation.valid) {
    return {
      ok: false,
      error: { code: validation.code, message: validation.message },
      metrics: {
        mermaidLoadMs: mermaidLoadDurationMs,
        renderMs: 0,
        cacheHit: false,
      },
    };
  }

  const cacheKey = validation.normalizedSource;
  const cached = getCached(cacheKey);
  if (cached) {
    return {
      ok: true,
      svg: cached.svg,
      width: cached.width,
      height: cached.height,
      header: cached.header,
      normalizedSource: cacheKey,
      metrics: {
        mermaidLoadMs: mermaidLoadDurationMs ?? 0,
        renderMs: 0,
        cacheHit: true,
      },
    };
  }

  const mermaid = await loadMermaid();
  renderCounter += 1;
  const renderId = `br-diagram-${renderCounter}`;
  const renderStart = performance.now();

  try {
    // Parse explicitly before rendering so malformed input fails fast with a safe message.
    await mermaid.parse(cacheKey);
    const { svg: rawSvg } = await mermaid.render(renderId, cacheKey);
    const sanitized = sanitizeSvg(rawSvg);
    const renderMs = Math.round((performance.now() - renderStart) * 100) / 100;

    setCached(cacheKey, {
      svg: sanitized.svg,
      width: sanitized.width,
      height: sanitized.height,
      header: validation.header,
    });

    return {
      ok: true,
      svg: sanitized.svg,
      width: sanitized.width,
      height: sanitized.height,
      header: validation.header,
      normalizedSource: cacheKey,
      metrics: {
        mermaidLoadMs: mermaidLoadDurationMs ?? 0,
        renderMs,
        cacheHit: false,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: {
        code: 'RENDER_ERROR',
        message: toSafeErrorMessage(error),
      },
      metrics: {
        mermaidLoadMs: mermaidLoadDurationMs ?? 0,
        renderMs: Math.round((performance.now() - renderStart) * 100) / 100,
        cacheHit: false,
      },
    };
  } finally {
    cleanupMermaidTempNodes(renderId);
  }
}
