import { memo } from 'react';

const BUTTON_BASE =
  'rounded border px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:cursor-not-allowed disabled:opacity-50';

export const DiagramToolbar = memo(function DiagramToolbar({
  canRender,
  canReset,
  canExport,
  canCopy,
  isRendering,
  feedbackMessage,
  onRender,
  onReset,
  onDownloadSvg,
  onDownloadPng,
  onCopySource,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onRender}
          disabled={!canRender || isRendering}
          className={`${BUTTON_BASE} border-slate-900 bg-slate-900 text-white hover:bg-slate-800`}
        >
          {isRendering ? 'Rendering…' : 'Render'}
        </button>

        <button
          type="button"
          onClick={onReset}
          disabled={!canReset || isRendering}
          className={`${BUTTON_BASE} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
        >
          Reset
        </button>

        <span className="mx-1 hidden h-4 w-px bg-slate-200 sm:inline-block" aria-hidden="true" />

        <button
          type="button"
          onClick={onDownloadSvg}
          disabled={!canExport}
          className={`${BUTTON_BASE} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
        >
          Download SVG
        </button>

        <button
          type="button"
          onClick={onDownloadPng}
          disabled={!canExport}
          className={`${BUTTON_BASE} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
        >
          Download PNG
        </button>

        <button
          type="button"
          onClick={onCopySource}
          disabled={!canCopy}
          className={`${BUTTON_BASE} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
        >
          Copy Source
        </button>
      </div>

      {feedbackMessage && (
        <span
          role="status"
          aria-live="polite"
          className={`text-xs font-medium ${
            feedbackMessage.tone === 'error' ? 'text-rose-700' : 'text-emerald-700'
          }`}
        >
          {feedbackMessage.text}
        </span>
      )}
    </div>
  );
});
