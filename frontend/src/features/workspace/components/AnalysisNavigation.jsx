import { useEffect, useRef } from 'react';

const STATUS_DOT = {
  completed: 'bg-emerald-500',
  in_progress:
    'h-2.5 w-2.5 animate-spin rounded-full border-2 border-slate-900 border-t-transparent',
  failed: 'bg-rose-500',
  stale: 'bg-amber-500',
  pending: 'bg-slate-300',
  not_implemented: 'bg-slate-200',
};

const STATUS_LABEL = {
  completed: 'Completed',
  in_progress: 'In progress',
  failed: 'Failed',
  stale: 'Outdated',
  pending: 'Pending',
  not_implemented: 'Not implemented',
};

/**
 * Reusable, data-driven horizontal analysis section navigation bar.
 * Sticks cleanly below the app header and scrolls horizontally on smaller viewports.
 */
export function AnalysisNavigation({ sections = [], activeSectionId, getStatus, onSelect }) {
  const activeRef = useRef(null);

  useEffect(() => {
    if (activeRef.current && typeof activeRef.current.scrollIntoView === 'function') {
      activeRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'nearest',
        block: 'nearest',
      });
    }
  }, [activeSectionId]);

  return (
    <div className="sticky top-14 z-20 -mx-4 border-y border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:-mx-6 sm:px-6">
      <nav
        aria-label="Analysis sections"
        className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto [scrollbar-width:thin]"
      >
        <div role="tablist" aria-label="Project analysis sections" className="flex min-w-max gap-1">
          {sections.map((section) => {
            const status = getStatus ? getStatus(section) : 'pending';
            const isActive = section.id === activeSectionId;
            const isDisabled = status === 'not_implemented';
            const dotClass =
              status === 'in_progress'
                ? STATUS_DOT.in_progress
                : `h-2 w-2 rounded-full ${STATUS_DOT[status] || STATUS_DOT.pending}`;

            return (
              <button
                key={section.id}
                ref={isActive ? activeRef : null}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-disabled={isDisabled}
                disabled={isDisabled}
                title={`${section.label} — ${STATUS_LABEL[status] || status}`}
                onClick={() => {
                  if (!isDisabled && onSelect) {
                    onSelect(section);
                  }
                }}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 text-xs whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-inset sm:text-[13px] ${
                  isActive
                    ? 'border-slate-900 font-medium text-slate-900'
                    : isDisabled
                      ? 'cursor-not-allowed border-transparent text-slate-400'
                      : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                <span className={dotClass} aria-hidden="true" />
                <span>{section.label}</span>
                <span className="sr-only">({STATUS_LABEL[status] || status})</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
