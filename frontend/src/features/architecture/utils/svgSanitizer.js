const FORBIDDEN_ELEMENTS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'audio',
  'video',
  'link',
  'meta',
  'base',
  'applet',
  'form',
  'input',
  'button',
  'textarea',
  'select',
]);

const URL_ATTRIBUTES = new Set(['href', 'xlink:href', 'src', 'action', 'formaction']);

function isUnsafeUrl(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return false;
  // Allow purely local SVG fragment references (e.g., #arrowhead).
  if (trimmed.startsWith('#')) return false;
  // Reject javascript:, vbscript:, data:, external http(s):, and protocol-relative URLs.
  return true;
}

function sanitizeStyleText(cssText) {
  if (typeof cssText !== 'string') return '';
  return cssText
    .replace(/@import[^;]*;?/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/behavior\s*:[^;}]*/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/url\s*\(\s*['"]?\s*(?!#)[^)]*\)/gi, 'none');
}

function parseDimensions(svgEl) {
  const viewBoxAttr = svgEl.getAttribute('viewBox');
  if (viewBoxAttr) {
    const parts = viewBoxAttr
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0) {
      return { width: parts[2], height: parts[3] };
    }
  }

  const width = Number.parseFloat(svgEl.getAttribute('width') || '');
  const height = Number.parseFloat(svgEl.getAttribute('height') || '');
  if (Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0) {
    return { width, height };
  }

  return { width: 800, height: 600 };
}

/**
 * Sanitizes an SVG string produced by Mermaid using the browser DOMParser.
 * Removes dangerous elements, inline event handlers, external resource URLs,
 * and unsafe CSS directives. Returns both the serialized SVG string and dimensions.
 */
export function sanitizeSvg(rawSvg) {
  if (typeof rawSvg !== 'string' || !rawSvg.trim()) {
    throw new Error('Empty SVG output received from diagram renderer.');
  }

  if (typeof DOMParser === 'undefined' || typeof XMLSerializer === 'undefined') {
    throw new Error('SVG sanitization requires a browser DOM environment.');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(rawSvg, 'image/svg+xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new Error('Diagram renderer returned malformed SVG.');
  }

  const svgEl = doc.documentElement;
  if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') {
    throw new Error('Diagram output did not produce a valid SVG root element.');
  }

  const allElements = Array.from(svgEl.querySelectorAll('*'));
  for (const el of allElements) {
    const tag = el.tagName.toLowerCase();
    if (FORBIDDEN_ELEMENTS.has(tag)) {
      el.remove();
      continue;
    }

    if (tag === 'style') {
      el.textContent = sanitizeStyleText(el.textContent || '');
    }

    const attrs = Array.from(el.attributes);
    for (const attr of attrs) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (URL_ATTRIBUTES.has(name) && isUnsafeUrl(attr.value)) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (name === 'style') {
        el.setAttribute('style', sanitizeStyleText(attr.value));
      }
    }
  }

  // Also scrub root <svg> attributes.
  for (const attr of Array.from(svgEl.attributes)) {
    const name = attr.name.toLowerCase();
    if (name.startsWith('on')) {
      svgEl.removeAttribute(attr.name);
    } else if (name === 'style') {
      svgEl.setAttribute('style', sanitizeStyleText(attr.value));
    }
  }

  const { width, height } = parseDimensions(svgEl);
  if (!svgEl.getAttribute('xmlns')) {
    svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }

  const serializer = new XMLSerializer();
  return {
    svg: serializer.serializeToString(svgEl),
    width: Math.ceil(width),
    height: Math.ceil(height),
  };
}
