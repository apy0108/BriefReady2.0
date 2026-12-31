import { useCallback, useEffect, useRef, useState } from 'react';
import { StatusBadge } from '../../../components/StatusBadge.jsx';
import { DIAGRAM_TYPE_MAP } from '../constants/diagramTypes.js';
import { useArchitectureDiagram } from '../hooks/useArchitectureDiagram.js';
import {
  copyMermaidSource,
  downloadPngDiagram,
  downloadSvgDiagram,
} from '../utils/diagramExporter.js';
import { DiagramEditor } from './DiagramEditor.jsx';
import { DiagramRenderer } from './DiagramRenderer.jsx';
import { DiagramToolbar } from './DiagramToolbar.jsx';
import { DiagramTypeSelector } from './DiagramTypeSelector.jsx';

const STATUS_META = {
  idle: { tone: 'idle', label: 'Idle' },
  rendering: { tone: 'loading', label: 'Rendering' },
  ready: { tone: 'ok', label: 'Ready' },
  error: { tone: 'error', label: 'Error' },
};

export function ArchitectureWorkspace() {
  const diagram = useArchitectureDiagram();
  const [feedback, setFeedback] = useState(null);
  const feedbackTimerRef = useRef(null);

  const typeInfo = DIAGRAM_TYPE_MAP[diagram.diagramType];
  const badge = STATUS_META[diagram.status] || STATUS_META.idle;

  const showFeedback = useCallback((tone, text) => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    setFeedback({ tone, text });
    feedbackTimerRef.current = setTimeout(() => {
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const handleDownloadSvg = useCallback(() => {
    if (!diagram.rendered?.svg) return;
    try {
      const result = downloadSvgDiagram(diagram.rendered.svg, {
        projectName: diagram.projectName,
        diagramType: diagram.diagramType,
      });
      showFeedback('ok', `Exported ${result.filename}`);
    } catch (error) {
      showFeedback('error', error instanceof Error ? error.message : 'SVG export failed.');
    }
  }, [diagram.diagramType, diagram.projectName, diagram.rendered, showFeedback]);

  const handleDownloadPng = useCallback(async () => {
    if (!diagram.rendered?.svg) return;
    try {
      const result = await downloadPngDiagram(diagram.rendered.svg, {
        projectName: diagram.projectName,
        diagramType: diagram.diagramType,
      });
      showFeedback('ok', `Exported ${result.filename} (${result.width}×${result.height}px)`);
    } catch (error) {
      showFeedback('error', error instanceof Error ? error.message : 'PNG export failed.');
    }
  }, [diagram.diagramType, diagram.projectName, diagram.rendered, showFeedback]);

  const handleCopySource = useCallback(async () => {
    try {
      await copyMermaidSource(diagram.source);
      showFeedback('ok', 'Mermaid source copied.');
    } catch (error) {
      showFeedback('error', error instanceof Error ? error.message : 'Copy failed.');
    }
  }, [diagram.source, showFeedback]);

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              Architecture Diagram
            </h1>
            <StatusBadge tone={badge.tone} label={badge.label} />
          </div>
          <p className="text-xs leading-5 text-slate-600">
            <span className="font-medium text-slate-800">{typeInfo?.label}</span>
            {' — '}
            {typeInfo?.description}
          </p>
        </div>

        <div className="flex flex-col gap-1 sm:w-64">
          <label htmlFor="diagram-project-name" className="text-[11px] font-medium text-slate-600">
            Project name (used in exports)
          </label>
          <input
            id="diagram-project-name"
            type="text"
            value={diagram.projectName}
            maxLength={80}
            onChange={(event) => diagram.setProjectName(event.target.value)}
            placeholder="Optional project label"
            className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>
      </header>

      <DiagramTypeSelector
        selectedType={diagram.diagramType}
        onSelectType={diagram.handleSelectType}
      />

      <DiagramToolbar
        canRender={Boolean(diagram.source.trim())}
        canReset={diagram.isDirty}
        canExport={diagram.status === 'ready' && Boolean(diagram.rendered?.svg)}
        canCopy={Boolean(diagram.source.trim())}
        isRendering={diagram.status === 'rendering'}
        feedbackMessage={feedback}
        onRender={diagram.handleRenderNow}
        onReset={diagram.handleReset}
        onDownloadSvg={handleDownloadSvg}
        onDownloadPng={handleDownloadPng}
        onCopySource={handleCopySource}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <DiagramEditor
          diagramType={diagram.diagramType}
          source={diagram.source}
          isDirty={diagram.isDirty}
          activeFixtureLabel={diagram.activeFixtureLabel}
          onSourceChange={diagram.handleSourceChange}
          onRenderNow={diagram.handleRenderNow}
          onLoadFixture={diagram.handleLoadFixture}
          onClear={diagram.handleClearWorkspace}
        />

        <DiagramRenderer
          status={diagram.status}
          rendered={diagram.rendered}
          error={diagram.error}
          resetKey={`${diagram.diagramType}:${diagram.source.length}`}
          onReset={diagram.handleReset}
        />
      </div>

      <section
        aria-label="Renderer metrics and integration note"
        className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-[11px] text-slate-600 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono">
          <span>
            mermaidLoad:{' '}
            {diagram.metrics.mermaidLoadMs !== null ? `${diagram.metrics.mermaidLoadMs} ms` : '—'}
          </span>
          <span>
            render: {diagram.metrics.renderMs !== null ? `${diagram.metrics.renderMs} ms` : '—'}
          </span>
          <span>
            previewUpdate:{' '}
            {diagram.metrics.previewUpdateMs !== null
              ? `${diagram.metrics.previewUpdateMs} ms`
              : '—'}
          </span>
          <span>cache: {diagram.metrics.cacheHit ? 'hit' : 'miss'}</span>
        </div>
        <span className="text-slate-500">
          AI diagram generation integrates in Phase 3+. Manual editing only in Phase 2.
        </span>
      </section>
    </div>
  );
}
