import { useId } from 'react';

export function Tooltip({ text, children }) {
  const tooltipId = useId();
  return (
    <span className="group relative inline-flex" aria-describedby={tooltipId}>
      {children}
      <span
        id={tooltipId}
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden w-60 -translate-x-1/2 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-center text-[11px] leading-4 font-normal text-slate-50 group-hover:block group-focus-within:block"
      >
        {text}
      </span>
    </span>
  );
}
