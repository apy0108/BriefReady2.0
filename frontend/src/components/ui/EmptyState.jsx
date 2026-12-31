export function EmptyState({ title, description, action, className = '' }) {
  return (
    <div
      className={`rounded-md border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center ${className}`}
    >
      <p className="text-sm font-medium text-slate-800">{title}</p>
      {description && (
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-5 text-slate-500">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
