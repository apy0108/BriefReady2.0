export function LoadingState({ label = 'Loading…', className = '' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center gap-2.5 text-xs text-slate-600 ${className}`}
    >
      <span
        className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-slate-300 border-t-slate-700 animate-spin"
        aria-hidden="true"
      />
      <span>{label}</span>
    </div>
  );
}
