import { useId, useState } from 'react';

/**
 * Progressive-disclosure section primitive prepared for future analysis modules
 * (requirements, stack comparison, timeline, roadmap, risks, budget).
 */
export function CollapsibleSection({
  title,
  summary,
  meta,
  defaultOpen = false,
  children,
  className = '',
}) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <section className={`rounded-lg border border-slate-200 bg-white ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-slate-300"
      >
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-slate-900">{title}</h3>
          {summary && <p className="mt-0.5 text-xs text-slate-500">{summary}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {meta && <span className="text-xs text-slate-500">{meta}</span>}
          <span
            aria-hidden="true"
            className={`text-xs text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
          >
            ▾
          </span>
        </div>
      </button>
      {open && (
        <div id={contentId} className="border-t border-slate-100 px-5 py-4 text-sm text-slate-700">
          {children}
        </div>
      )}
    </section>
  );
}
