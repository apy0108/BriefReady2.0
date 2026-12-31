const TONE_CLASSES = {
  neutral: 'border-slate-200 bg-slate-100 text-slate-700',
  active: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  planned: 'border-slate-200 bg-slate-50 text-slate-600',
  warn: 'border-amber-200 bg-amber-50 text-amber-800',
  error: 'border-rose-200 bg-rose-50 text-rose-800',
};

export function Badge({ tone = 'neutral', className = '', children }) {
  const toneClass = TONE_CLASSES[tone] || TONE_CLASSES.neutral;
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${toneClass} ${className}`}
    >
      {children}
    </span>
  );
}
