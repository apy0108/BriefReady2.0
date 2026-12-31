const TONE_CLASSES = {
  ok: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  error: 'border-rose-200 bg-rose-50 text-rose-800',
  loading: 'border-slate-200 bg-slate-100 text-slate-700',
  idle: 'border-slate-200 bg-slate-100 text-slate-600',
};

const DOT_CLASSES = {
  ok: 'bg-emerald-600',
  error: 'bg-rose-600',
  loading: 'bg-slate-500',
  idle: 'bg-slate-400',
};

export function StatusBadge({ tone = 'idle', label }) {
  const toneClass = TONE_CLASSES[tone] || TONE_CLASSES.idle;
  const dotClass = DOT_CLASSES[tone] || DOT_CLASSES.idle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 text-xs font-medium ${toneClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
      {label}
    </span>
  );
}
