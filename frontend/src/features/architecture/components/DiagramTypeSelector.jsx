import { memo } from 'react';
import { DIAGRAM_TYPES } from '../constants/diagramTypes.js';

export const DiagramTypeSelector = memo(function DiagramTypeSelector({
  selectedType,
  onSelectType,
}) {
  return (
    <div
      role="tablist"
      aria-label="Diagram type"
      className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-1"
    >
      {DIAGRAM_TYPES.map((type) => {
        const isActive = type.id === selectedType;
        return (
          <button
            key={type.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectType(type.id)}
            className={`rounded px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-slate-400 ${
              isActive
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span className="hidden sm:inline">{type.label}</span>
            <span className="sm:hidden">{type.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
});
