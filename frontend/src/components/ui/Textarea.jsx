import { useId } from 'react';

export function Textarea({
  id,
  label,
  required = false,
  hint,
  error,
  counter,
  className = '',
  textareaClassName = '',
  ...props
}) {
  const generatedId = useId();
  const textareaId = id || generatedId;
  const hintId = hint ? `${textareaId}-hint` : undefined;
  const errorId = error ? `${textareaId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={textareaId} className="block text-xs font-medium text-slate-700">
            {label}
            {required && <span className="ml-0.5 text-rose-600">*</span>}
          </label>
          {counter && <span className="font-mono text-[11px] text-slate-500">{counter}</span>}
        </div>
      )}
      <textarea
        id={textareaId}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        className={`block w-full rounded-md border bg-white px-3 py-2.5 text-sm leading-6 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
          error
            ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200'
            : 'border-slate-300 focus:border-slate-400 focus:ring-slate-200'
        } ${textareaClassName}`}
        {...props}
      />
      {hint && !error && (
        <p id={hintId} className="text-xs text-slate-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
