import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/ui/Button.jsx';
import { Drawer } from '../../../components/ui/Drawer.jsx';
import { ARCHITECTURE_TEST_FIXTURES } from '../constants/testFixtures.js';
import { useArchitectureDiagram } from '../hooks/useArchitectureDiagram.js';
import {
  copyMermaidSource,
  downloadPngDiagram,
  downloadSvgDiagram,
} from '../utils/diagramExporter.js';
import { validateDiagramSource } from '../utils/diagramValidator.js';
import { DiagramEditor } from './DiagramEditor.jsx';
import { DiagramRenderer } from './DiagramRenderer.jsx';
import { DiagramToolbar } from './DiagramToolbar.jsx';
import { DiagramTypeSelector } from './DiagramTypeSelector.jsx';

export function ArchitectureWorkspace() {
  const diagram = useArchitectureDiagram();
  const [sourceDrawerOpen, setSourceDrawerOpen] = useState(false);
  const [draftSource, setDraftSource] = useState('');
  const [draftError, setDraftError] = useState(null);
  const [copyLabel, setCopyLabel] = useState('Copy Code');
  const [feedback, setFeedback] = useState(null);

  const feedbackTimerRef = useRef(null);
  const copyTimerRef = useRef(null);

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
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleOpenSource = useCallback(() => {
    setDraftSource(diagram.source);
    setDraftError(null);
    setCopyLabel('Copy Code');
    setSourceDrawerOpen(true);
  }, [diagram.source]);

  const handleCloseSource = useCallback(() => {
    setSourceDrawerOpen(false);
    setDraftError(null);
  }, []);

  const handleApplySource = useCallback(() => {
    const trimmed = draftSource.trim();
    if (!trimmed) {
      diagram.handleClearWorkspace();
      setSourceDrawerOpen(false);
      setDraftError(null);
      return;
    }

    const validation = validateDiagramSource(draftSource, diagram.diagramType);
    if (!validation.valid) {
      setDraftError({ code: validation.code, message: validation.message });
      return;
    }

    setDraftError(null);
    diagram.handleApplySource(draftSource);
    setSourceDrawerOpen(false);
    showFeedback('ok', 'Diagram updated');
  }, [diagram, draftSource, showFeedback]);

  const handleCopyDraft = useCallback(async () => {
    try {
      await copyMermaidSource(draftSource || diagram.source);
      setCopyLabel('Copied');
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopyLabel('Copy Code');
        copyTimerRef.current = null;
      }, 2000);
    } catch (error) {
      setDraftError({
        code: 'COPY_ERROR',
        message: error instanceof Error ? error.message : 'Unable to copy code.',
      });
    }
  }, [diagram.source, draftSource]);

  const handleDownloadSvg = useCallback(() => {
    if (!diagram.rendered?.svg) return;
    try {
      downloadSvgDiagram(diagram.rendered.svg, {
        projectName: diagram.projectName,
        diagramType: diagram.diagramType,
      });
      showFeedback('ok', 'SVG downloaded');
    } catch (error) {
      showFeedback('error', error instanceof Error ? error.message : 'SVG export failed.');
    }
  }, [diagram.diagramType, diagram.projectName, diagram.rendered, showFeedback]);

  const handleDownloadPng = useCallback(async () => {
    if (!diagram.rendered?.svg) return;
    try {
      await downloadPngDiagram(diagram.rendered.svg, {
        projectName: diagram.projectName,
        diagramType: diagram.diagramType,
      });
      showFeedback('ok', 'PNG downloaded');
    } catch (error) {
      showFeedback('error', error instanceof Error ? error.message : 'PNG export failed.');
    }
  }, [diagram.diagramType, diagram.projectName, diagram.rendered, showFeedback]);

  const handleLoadFixture = useCallback(
    (fixtureId) => {
      diagram.handleLoadFixture(fixtureId);
      showFeedback('ok', 'Example loaded');
    },
    [diagram, showFeedback]
  );

  const handleLoadFirstExample = useCallback(() => {
    const first = ARCHITECTURE_TEST_FIXTURES[0];
    if (first) {
      handleLoadFixture(first.id);
    }
  }, [handleLoadFixture]);

  const hasExportableDiagram = diagram.status === 'ready' && Boolean(diagram.rendered?.svg);

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Architecture Diagram
          </h1>
          <label htmlFor="diagram-project-name" className="sr-only">
            Project name
          </label>
          <input
            id="diagram-project-name"
            type="text"
            value={diagram.projectName}
            maxLength={80}
            onChange={(event) => diagram.setProjectName(event.target.value)}
            placeholder="Untitled project"
            className="h-8 w-52 rounded-md border border-transparent bg-transparent px-2 text-xs text-slate-600 placeholder:text-slate-400 hover:border-slate-300 hover:bg-white focus:border-slate-400 focus:bg-white focus:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>

        <DiagramToolbar
          canExport={hasExportableDiagram}
          isRendering={diagram.status === 'rendering'}
          feedbackMessage={feedback}
          onLoadFixture={handleLoadFixture}
          onDownloadSvg={handleDownloadSvg}
          onDownloadPng={handleDownloadPng}
          onOpenSource={handleOpenSource}
        />
      </header>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <DiagramTypeSelector
          selectedType={diagram.diagramType}
          onSelectType={diagram.handleSelectType}
        />

        {diagram.activeFixtureLabel && (
          <span className="text-xs text-slate-500">Showing example diagram</span>
        )}
      </div>

      <DiagramRenderer
        status={diagram.status}
        rendered={diagram.rendered}
        error={diagram.error}
        resetKey={`${diagram.diagramType}:${diagram.source.length}`}
        onReset={diagram.handleReset}
        onOpenSource={handleOpenSource}
        onLoadFirstExample={handleLoadFirstExample}
      />

      <Drawer
        open={sourceDrawerOpen}
        title="Mermaid Source Code"
        description="Edit the diagram definition and apply changes to update the preview."
        onClose={handleCloseSource}
        footer={
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={handleCopyDraft}
              disabled={!draftSource.trim() && !diagram.source.trim()}
            >
              {copyLabel}
            </Button>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={handleCloseSource}>
                Close
              </Button>
              <Button size="sm" variant="primary" onClick={handleApplySource}>
                Apply Changes
              </Button>
            </div>
          </>
        }
      >
        <DiagramEditor
          diagramType={diagram.diagramType}
          value={draftSource}
          error={draftError}
          onChange={(nextValue) => {
            setDraftSource(nextValue);
            if (draftError) setDraftError(null);
          }}
          onApply={handleApplySource}
        />
      </Drawer>
    </div>
  );
}
