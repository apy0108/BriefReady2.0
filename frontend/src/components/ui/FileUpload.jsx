import { useCallback, useId, useRef, useState } from 'react';
import { Button } from './Button.jsx';

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Accessible file picker and drag-and-drop input component.
 * Performs client-side selection and validation only — does NOT upload files.
 */
export function FileUpload({
  id,
  label,
  accept = '.pdf,application/pdf',
  hint,
  error,
  selectedFile,
  onFileSelect,
  onFileRemove,
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = error ? `${inputId}-error` : undefined;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const inputRef = useRef(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleFiles = useCallback(
    (fileList) => {
      const file = fileList?.[0] || null;
      if (file) {
        onFileSelect(file);
      }
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    },
    [onFileSelect]
  );

  const handleDrop = useCallback(
    (event) => {
      event.preventDefault();
      setIsDragOver(false);
      handleFiles(event.dataTransfer?.files);
    },
    [handleFiles]
  );

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-slate-700">
          {label}
          <span className="ml-1 font-normal text-slate-400">(optional)</span>
        </label>
      )}

      {!selectedFile ? (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-md border border-dashed px-4 py-6 text-center transition-colors ${
            isDragOver
              ? 'border-slate-700 bg-slate-100'
              : error
                ? 'border-rose-300 bg-rose-50/40'
                : 'border-slate-300 bg-slate-50'
          }`}
        >
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={accept}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
            onChange={(event) => handleFiles(event.target.files)}
            className="sr-only"
          />
          <p className="text-xs font-medium text-slate-700">
            Drag and drop a PDF here, or choose a file
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Selected locally for future Phase 11 PDF extraction — nothing is uploaded yet.
          </p>
          <Button
            size="sm"
            variant="secondary"
            className="mt-3"
            onClick={() => inputRef.current?.click()}
          >
            Select PDF file
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-3">
          <div className="min-w-0">
            <p className="truncate font-mono text-xs font-medium text-slate-900">
              {selectedFile.name}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {formatBytes(selectedFile.size)} · Selected locally (not uploaded or parsed yet)
            </p>
          </div>
          <Button size="sm" variant="ghost" onClick={onFileRemove}>
            Remove file
          </Button>
        </div>
      )}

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
