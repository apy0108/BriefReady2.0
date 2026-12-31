import { DIAGRAM_LIMITS } from '../constants/diagramTypes.js';
import { buildExportFilename } from './diagramFormatter.js';
import { sanitizeSvg } from './svgSanitizer.js';

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Defer revocation slightly so Safari/Firefox finish starting the download.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Prepares a sanitized, standalone SVG with explicit dimensions and a solid white background
 * so downloaded files render crisply outside the application stylesheet.
 */
function buildExportableSvg(rawSvg) {
  const { svg, width, height } = sanitizeSvg(rawSvg);
  const padding = DIAGRAM_LIMITS.pngPaddingPx;
  const parser = new DOMParser();
  const doc = parser.parseFromString(svg, 'image/svg+xml');
  const svgEl = doc.documentElement;

  const existingViewBox = svgEl.getAttribute('viewBox');
  let vx = 0;
  let vy = 0;
  let vw = width;
  let vh = height;
  if (existingViewBox) {
    const parts = existingViewBox
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0) {
      [vx, vy, vw, vh] = parts;
    }
  }

  const outWidth = Math.ceil(vw + padding * 2);
  const outHeight = Math.ceil(vh + padding * 2);

  svgEl.setAttribute('viewBox', `${vx - padding} ${vy - padding} ${outWidth} ${outHeight}`);
  svgEl.setAttribute('width', String(outWidth));
  svgEl.setAttribute('height', String(outHeight));
  svgEl.setAttribute('style', 'background-color: #ffffff; max-width: none;');

  const bgRect = doc.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bgRect.setAttribute('x', String(vx - padding));
  bgRect.setAttribute('y', String(vy - padding));
  bgRect.setAttribute('width', String(outWidth));
  bgRect.setAttribute('height', String(outHeight));
  bgRect.setAttribute('fill', '#ffffff');
  svgEl.insertBefore(bgRect, svgEl.firstChild);

  const serializer = new XMLSerializer();
  return {
    svgString: `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(svgEl)}`,
    width: outWidth,
    height: outHeight,
  };
}

export function downloadSvgDiagram(rawSvg, { projectName, diagramType } = {}) {
  const { svgString } = buildExportableSvg(rawSvg);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const filename = buildExportFilename({ projectName, diagramType, extension: 'svg' });
  triggerDownload(blob, filename);
  return { filename, bytes: blob.size };
}

export async function downloadPngDiagram(rawSvg, { projectName, diagramType } = {}) {
  const { svgString, width, height } = buildExportableSvg(rawSvg);
  const desiredScale = DIAGRAM_LIMITS.pngScale;
  const maxDim = DIAGRAM_LIMITS.maxExportDimensionPx;
  const scale = Math.min(desiredScale, maxDim / Math.max(width, height, 1));

  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not rasterize SVG to PNG in this browser.'));
      image.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable for PNG export.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const pngBlob = await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to generate PNG image data.'));
        }
      }, 'image/png');
    });

    const filename = buildExportFilename({ projectName, diagramType, extension: 'png' });
    triggerDownload(pngBlob, filename);
    return { filename, width: targetWidth, height: targetHeight, bytes: pngBlob.size };
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export async function copyMermaidSource(source) {
  if (typeof source !== 'string' || !source.trim()) {
    throw new Error('No Mermaid source available to copy.');
  }

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    await navigator.clipboard.writeText(source);
    return;
  }

  // Fallback for non-secure contexts where navigator.clipboard is unavailable.
  const textarea = document.createElement('textarea');
  textarea.value = source;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  textarea.style.pointerEvents = 'none';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    const copied = document.execCommand('copy');
    if (!copied) {
      throw new Error('Clipboard copy was blocked by the browser.');
    }
  } finally {
    textarea.remove();
  }
}
