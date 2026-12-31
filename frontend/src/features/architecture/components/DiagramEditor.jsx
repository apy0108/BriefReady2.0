import { memo } from 'react';
import { DIAGRAM_TYPE_MAP } from '../constants/diagramTypes.js';

export const DiagramEditor = memo(function DiagramEditor({
  diagramType,
  value,
  error,
  onChange,
  onApply,
}) {
  const typeMeta = DIAGRAM_TYPE_MAP[diagramType];

  const handleKeyDown = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      onApply();
    }
  };

  return (
    <div className="flex h-full flex-col gap-3">
      <label htmlFor="mermaid-source-input" className="sr-only">
        Mermaid diagram source code
      </label>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
        >
          {error.message}
        </div>
      )}

      <textarea
        id="mermaid-source-input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        placeholder={`${typeMeta?.preferredSyntax || 'flowchart LR'}\n  Client["Client"] --> API["Backend API"]`}
        className="min-h-[380px] flex-1 resize-none rounded-md border border-slate-300 bg-slate-50 p-3.5 font-mono text-xs leading-6 text-slate-900 placeholder:text-slate-400 focus:border-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-200"
      />
    </div>
  );
});
