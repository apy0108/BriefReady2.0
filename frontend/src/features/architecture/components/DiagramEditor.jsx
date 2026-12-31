import { memo, useMemo } from 'react';
import { DIAGRAM_LIMITS, DIAGRAM_TYPE_MAP } from '../constants/diagramTypes.js';
import { ARCHITECTURE_TEST_FIXTURES } from '../constants/testFixtures.js';
import { getSourceStats } from '../utils/diagramFormatter.js';

export const DiagramEditor = memo(function DiagramEditor({
  diagramType,
  source,
  isDirty,
  activeFixtureLabel,
  onSourceChange,
  onRenderNow,
  onLoadFixture,
  onClear,
}) {
  const stats = useMemo(() => getSourceStats(source), [source]);
  const typeMeta = DIAGRAM_TYPE_MAP[diagramType];
  const isNearLimit = stats.chars > DIAGRAM_LIMITS.maxChars * 0.85;

  const handleKeyDown = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      onRenderNow();
    }
  };

  const handleFixtureSelect = (event) => {
    const fixtureId = event.target.value;
    if (!fixtureId) return;
    onLoadFixture(fixtureId);
    event.target.value = '';
  };

  return (
    <section
      aria-labelledby="editor-heading"
      className="flex flex-col rounded-lg border border-slate-200 bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <h2
            id="editor-heading"
            className="text-xs font-semibold tracking-wide text-slate-800 uppercase"
          >
            Mermaid Source
          </h2>
          {isDirty && (
            <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
              Unsaved changes
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="fixture-select" className="sr-only">
            Load renderer test fixture
          </label>
          <select
            id="fixture-select"
            defaultValue=""
            onChange={handleFixtureSelect}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            <option value="">Load test fixture…</option>
            {ARCHITECTURE_TEST_FIXTURES.map((fixture) => (
              <option key={fixture.id} value={fixture.id}>
                {fixture.label}
              </option>
            ))}
          </select>
          {source && (
            <button
              type="button"
              onClick={onClear}
              className="rounded border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-400"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {activeFixtureLabel && (
        <div className="border-b border-slate-100 bg-slate-50 px-4 py-1.5 text-[11px] text-slate-600">
          Loaded <span className="font-medium text-slate-800">{activeFixtureLabel}</span> — static
          renderer test fixture (not AI-generated).
        </div>
      )}

      <div className="flex-1 p-3">
        <label htmlFor="mermaid-source-input" className="sr-only">
          Mermaid diagram definition
        </label>
        <textarea
          id="mermaid-source-input"
          value={source}
          onChange={(event) => onSourceChange(event.target.value)}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          placeholder={`Paste or write a Mermaid definition (${typeMeta?.preferredSyntax || 'flowchart LR'})…\n\nExample syntax header:\n${typeMeta?.preferredSyntax || 'flowchart LR'}\n  Client["Client"] --> API["Backend API"]`}
          className="h-[340px] w-full resize-y rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-5 text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-200 lg:h-[460px]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500">
        <span>
          Auto-updates after {DIAGRAM_LIMITS.renderDebounceMs} ms · Press{' '}
          <kbd className="rounded border border-slate-200 bg-slate-50 px-1 font-mono text-[10px]">
            Ctrl+Enter
          </kbd>{' '}
          to render immediately
        </span>
        <span className={`font-mono ${isNearLimit ? 'text-amber-700' : 'text-slate-500'}`}>
          {stats.chars.toLocaleString()}/{DIAGRAM_LIMITS.maxChars.toLocaleString()} chars ·{' '}
          {stats.lines} lines
        </span>
      </div>
    </section>
  );
});
