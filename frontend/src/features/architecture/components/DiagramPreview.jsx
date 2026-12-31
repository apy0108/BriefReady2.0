import { memo, useCallback, useEffect, useRef, useState } from 'react';

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

const CONTROL_BTN =
  'rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:cursor-not-allowed disabled:opacity-50';

/**
 * Renders sanitized SVG safely by parsing via DOMParser and adopting the SVG DOM node
 * instead of using dangerouslySetInnerHTML.
 */
export const DiagramPreview = memo(function DiagramPreview({ status, rendered, error }) {
  const viewportRef = useRef(null);
  const svgContainerRef = useRef(null);
  const dragStateRef = useRef(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const hasDiagram = Boolean(rendered?.svg);

  // Mount sanitized SVG node safely into the container DOM and clean up on change/unmount.
  useEffect(() => {
    const container = svgContainerRef.current;
    if (!container) return undefined;

    if (!rendered?.svg) {
      container.replaceChildren();
      return undefined;
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(rendered.svg, 'image/svg+xml');
    const svgEl = doc.documentElement;
    if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') {
      container.replaceChildren();
      return undefined;
    }

    svgEl.style.maxWidth = 'none';
    svgEl.style.display = 'block';
    const imported = document.importNode(svgEl, true);
    container.replaceChildren(imported);

    return () => {
      container.replaceChildren();
    };
  }, [rendered]);

  const handleFitToScreen = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport || !rendered?.width || !rendered?.height) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const availableWidth = Math.max(viewport.clientWidth - 32, 120);
    const availableHeight = Math.max(viewport.clientHeight - 32, 120);
    const ratio = Math.min(availableWidth / rendered.width, availableHeight / rendered.height, 1.5);
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(ratio * 100) / 100));
    setZoom(clamped);
    setPan({ x: 0, y: 0 });
  }, [rendered]);

  const handleResetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleZoomIn = useCallback(() => {
    setZoom((prev) => Math.min(MAX_ZOOM, Math.round((prev + ZOOM_STEP) * 100) / 100));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => Math.max(MIN_ZOOM, Math.round((prev - ZOOM_STEP) * 100) / 100));
  }, []);

  const handlePointerDown = useCallback(
    (event) => {
      if (!hasDiagram || event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      dragStateRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: pan.x,
        originY: pan.y,
      };
      setIsDragging(true);
    },
    [hasDiagram, pan.x, pan.y]
  );

  const handlePointerMove = useCallback((event) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setPan({
      x: drag.originX + (event.clientX - drag.startX),
      y: drag.originY + (event.clientY - drag.startY),
    });
  }, []);

  const endDrag = useCallback((event) => {
    if (dragStateRef.current?.pointerId === event.pointerId) {
      dragStateRef.current = null;
      setIsDragging(false);
    }
  }, []);

  // Auto-fit once when a new diagram renders.
  useEffect(() => {
    if (rendered?.svg) {
      handleFitToScreen();
    }
  }, [rendered, handleFitToScreen]);

  return (
    <section
      aria-labelledby="preview-heading"
      className="flex flex-col rounded-lg border border-slate-200 bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <h2
            id="preview-heading"
            className="text-xs font-semibold tracking-wide text-slate-800 uppercase"
          >
            Preview
          </h2>
          {hasDiagram && (
            <span className="font-mono text-[11px] text-slate-500">
              {rendered.width} × {rendered.height}px
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Zoom controls">
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={!hasDiagram || zoom <= MIN_ZOOM}
            className={CONTROL_BTN}
            aria-label="Zoom out"
          >
            −
          </button>
          <span className="min-w-[46px] text-center font-mono text-[11px] text-slate-600">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={handleZoomIn}
            disabled={!hasDiagram || zoom >= MAX_ZOOM}
            className={CONTROL_BTN}
            aria-label="Zoom in"
          >
            +
          </button>
          <button
            type="button"
            onClick={handleFitToScreen}
            disabled={!hasDiagram}
            className={CONTROL_BTN}
          >
            Fit
          </button>
          <button
            type="button"
            onClick={handleResetView}
            disabled={!hasDiagram}
            className={CONTROL_BTN}
          >
            Reset view
          </button>
        </div>
      </div>

      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={`relative flex h-[380px] items-center justify-center overflow-hidden bg-slate-50 p-4 select-none lg:h-[500px] ${
          hasDiagram ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
      >
        {status === 'idle' && !hasDiagram && (
          <div className="max-w-sm text-center">
            <p className="text-sm font-medium text-slate-700">No diagram loaded</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Enter Mermaid syntax in the editor to render a diagram client-side, or select a
              clearly marked test fixture to verify rendering.
            </p>
          </div>
        )}

        {status === 'rendering' && !hasDiagram && (
          <p className="text-xs font-medium text-slate-600">Loading Mermaid renderer…</p>
        )}

        {status === 'error' && error && (
          <div
            role="alert"
            className="max-w-md rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-left"
          >
            <p className="font-mono text-[11px] font-semibold text-rose-800">{error.code}</p>
            <p className="mt-1 text-xs leading-5 text-rose-700">{error.message}</p>
          </div>
        )}

        <div
          ref={svgContainerRef}
          aria-label="Rendered architecture diagram"
          className={status === 'error' || !hasDiagram ? 'hidden' : 'origin-center'}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500">
        <span>Drag preview to pan · Rendered client-side with strict SVG sanitization</span>
        {rendered?.header && (
          <span className="font-mono text-slate-600">syntax: {rendered.header}</span>
        )}
      </div>
    </section>
  );
});
