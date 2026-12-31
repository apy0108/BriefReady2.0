import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/ui/Button.jsx';

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

const CONTROL_BTN =
  'rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-300 disabled:cursor-not-allowed disabled:opacity-45';

/**
 * Renders sanitized SVG safely by parsing via DOMParser and adopting the SVG DOM node
 * instead of using dangerouslySetInnerHTML.
 */
export const DiagramPreview = memo(function DiagramPreview({
  status,
  rendered,
  error,
  onOpenSource,
  onLoadFirstExample,
}) {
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
    const availableWidth = Math.max(viewport.clientWidth - 48, 160);
    const availableHeight = Math.max(viewport.clientHeight - 48, 160);
    const ratio = Math.min(
      availableWidth / rendered.width,
      availableHeight / rendered.height,
      1.35
    );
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
      aria-label="Diagram canvas"
      className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white"
    >
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={`diagram-canvas-grid relative flex h-[480px] items-center justify-center overflow-hidden p-6 select-none sm:h-[560px] lg:h-[620px] ${
          hasDiagram ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
      >
        {status === 'idle' && !hasDiagram && (
          <div className="max-w-sm rounded-lg border border-slate-200 bg-white px-6 py-7 text-center shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900">No diagram yet</h2>
            <p className="mt-1.5 text-xs leading-5 text-slate-500">
              Load an example diagram or open the source editor to add a Mermaid definition.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {onLoadFirstExample && (
                <Button size="sm" variant="primary" onClick={onLoadFirstExample}>
                  Load Example
                </Button>
              )}
              {onOpenSource && (
                <Button size="sm" variant="secondary" onClick={onOpenSource}>
                  View Source Code
                </Button>
              )}
            </div>
          </div>
        )}

        {status === 'rendering' && !hasDiagram && (
          <p className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-600">
            Rendering diagram…
          </p>
        )}

        {status === 'error' && error && (
          <div
            role="alert"
            className="max-w-md rounded-lg border border-rose-200 bg-white px-5 py-4 text-left"
          >
            <p className="text-sm font-semibold text-rose-900">Could not render diagram</p>
            <p className="mt-1 text-xs leading-5 text-rose-700">{error.message}</p>
            {onOpenSource && (
              <Button size="sm" variant="secondary" onClick={onOpenSource} className="mt-3">
                Edit Source Code
              </Button>
            )}
          </div>
        )}

        <div
          ref={svgContainerRef}
          aria-label="Rendered architecture diagram"
          className={
            status === 'error' || !hasDiagram
              ? 'hidden'
              : 'origin-center rounded bg-white p-4 shadow-xs ring-1 ring-slate-200/80'
          }
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        />

        {/* Floating minimal viewport controls */}
        <div
          role="group"
          aria-label="Diagram view controls"
          className="absolute right-4 bottom-4 flex items-center gap-1 rounded-md border border-slate-200 bg-white/95 p-1 backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={!hasDiagram || zoom <= MIN_ZOOM}
            className={CONTROL_BTN}
            aria-label="Zoom out"
          >
            −
          </button>
          <span className="min-w-[44px] text-center font-mono text-[11px] text-slate-600">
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
            Reset
          </button>
        </div>
      </div>
    </section>
  );
});
