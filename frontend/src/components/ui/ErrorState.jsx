import { Button } from './Button.jsx';

export function ErrorState({ code, message, guidance, actionLabel, onAction, className = '' }) {
  return (
    <div
      role="alert"
      className={`rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 ${className}`}
    >
      <p className="font-medium text-rose-900">
        {code && <span className="mr-1.5 font-mono font-semibold">{code}:</span>}
        {message}
      </p>
      {guidance && <p className="mt-1 text-rose-700">{guidance}</p>}
      {actionLabel && onAction && (
        <Button size="sm" variant="danger" onClick={onAction} className="mt-3">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
