import { memo } from 'react';
import { Button } from '../../../components/ui/Button.jsx';
import { ARCHITECTURE_TEST_FIXTURES } from '../constants/testFixtures.js';

export const DiagramToolbar = memo(function DiagramToolbar({
  canExport,
  isRendering,
  feedbackMessage,
  onLoadFixture,
  onDownloadSvg,
  onDownloadPng,
  onOpenSource,
}) {
  const handleExampleSelect = (event) => {
    const fixtureId = event.target.value;
    if (!fixtureId) return;
    onLoadFixture(fixtureId);
    event.target.value = '';
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="example-diagram-select" className="sr-only">
          Load example diagram
        </label>
        <select
          id="example-diagram-select"
          defaultValue=""
          onChange={handleExampleSelect}
          className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300"
        >
          <option value="">Load Example…</option>
          {ARCHITECTURE_TEST_FIXTURES.map((fixture) => (
            <option key={fixture.id} value={fixture.id}>
              {fixture.label.replace(/^Test Fixture:\s*/i, '')}
            </option>
          ))}
        </select>

        <Button size="sm" variant="secondary" onClick={onDownloadSvg} disabled={!canExport}>
          Export SVG
        </Button>

        <Button size="sm" variant="secondary" onClick={onDownloadPng} disabled={!canExport}>
          Export PNG
        </Button>

        <Button size="sm" variant="primary" onClick={onOpenSource}>
          View Source Code
        </Button>
      </div>

      <div className="flex min-h-[20px] items-center gap-2 text-xs">
        {isRendering && <span className="text-slate-500">Rendering…</span>}
        {!isRendering && feedbackMessage && (
          <span
            role="status"
            aria-live="polite"
            className={
              feedbackMessage.tone === 'error'
                ? 'font-medium text-rose-700'
                : 'font-medium text-emerald-700'
            }
          >
            {feedbackMessage.text}
          </span>
        )}
      </div>
    </div>
  );
});
