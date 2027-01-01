import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/ui/Button.jsx';
import { Drawer } from '../../../components/ui/Drawer.jsx';
import {
  formatAnalysisError,
  generateArchitecture,
} from '../../../services/analysisApiBoundary.js';
import { computeReportKey } from '../../report/utils/reportBuilder.js';
import { loadReportOverrides } from '../../report/utils/reportStorage.js';
import { useClassificationSession } from '../../workspace/context/ClassificationContext.jsx';
import { ARCHITECTURE_TEST_FIXTURES } from '../constants/testFixtures.js';
import { useArchitectureDiagram } from '../hooks/useArchitectureDiagram.js';
import { renderMermaidDiagram } from '../services/mermaidService.js';
import {
  copyMermaidSource,
  downloadPngDiagram,
  downloadSvgDiagram,
} from '../utils/diagramExporter.js';
import { extractDiagramHeader, normalizeMermaidSource } from '../utils/diagramFormatter.js';
import { validateDiagramSource } from '../utils/diagramValidator.js';
import { DiagramEditor } from './DiagramEditor.jsx';
import { DiagramRenderer } from './DiagramRenderer.jsx';
import { DiagramToolbar } from './DiagramToolbar.jsx';
import { DiagramTypeSelector } from './DiagramTypeSelector.jsx';

export function ArchitectureWorkspace() {
  const diagram = useArchitectureDiagram();
  const {
    sessionResult,
    requirementsResult,
    scopeResult,
    technologyResult,
    roadmapResult,
    architectureResult,
    saveArchitectureResult,
  } = useClassificationSession();

  const [sourceDrawerOpen, setSourceDrawerOpen] = useState(false);
  const [draftSource, setDraftSource] = useState('');
  const [draftError, setDraftError] = useState(null);
  const [copyLabel, setCopyLabel] = useState('Copy Code');
  const [feedback, setFeedback] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState(null);

  const feedbackTimerRef = useRef(null);
  const copyTimerRef = useRef(null);
  const hydratedSourceRef = useRef('');
  const autoRepairAttemptedRef = useRef('');

  const {
    handleApplySource: applyDiagramSource,
    setProjectName: setDiagramProjectName,
    projectName: currentDiagramProjectName,
  } = diagram;

  // Sync generated/edited diagram from ClassificationContext (or saved report override fallback)
  // into the top-level /architecture workspace. Reset hydratedSourceRef on cleanup so React 19
  // StrictMode remounts always complete hydration and render cleanly without extra AI calls.
  useEffect(() => {
    let resolvedSource = architectureResult?.mermaidSource || '';
    if (!resolvedSource && sessionResult) {
      const overrides = loadReportOverrides(computeReportKey(sessionResult));
      if (overrides?.architecture?.mermaidSource) {
        resolvedSource = overrides.architecture.mermaidSource;
      }
    }

    const normalized = normalizeMermaidSource(resolvedSource);
    if (normalized && normalized !== hydratedSourceRef.current) {
      hydratedSourceRef.current = normalized;
      if (sessionResult?.projectName && !currentDiagramProjectName) {
        setDiagramProjectName(sessionResult.projectName);
      }
      const header = (extractDiagramHeader(normalized) || '').toLowerCase();
      const targetType = header === 'erdiagram' ? 'er' : 'system';
      applyDiagramSource(normalized, targetType);
    }

    return () => {
      hydratedSourceRef.current = '';
    };
  }, [
    applyDiagramSource,
    architectureResult?.mermaidSource,
    currentDiagramProjectName,
    sessionResult,
    setDiagramProjectName,
  ]);

  const handleGenerateFromProject = useCallback(
    async ({ skipConfirm = false, isAutoRepair = false } = {}) => {
      if (isGenerating || !sessionResult?.projectDescription) return;
      if (
        !skipConfirm &&
        architectureResult?.isManuallyEdited &&
        !window.confirm('Regenerating will replace your manually edited diagram. Continue?')
      ) {
        return;
      }
      setIsGenerating(true);
      setGenError(null);
      try {
        const response = await generateArchitecture({
          projectName: sessionResult.projectName || diagram.projectName || '',
          projectDescription: sessionResult.projectDescription,
          classification: sessionResult.classification || null,
          requirements: requirementsResult?.requirements || null,
          scopeAnalysis: scopeResult?.scopeAnalysis || null,
          technologyAnalysis: technologyResult?.technologyAnalysis || null,
          roadmapAnalysis: roadmapResult?.roadmapAnalysis || null,
        });
        const arch = response.data?.architecture;
        if (!arch) {
          throw { code: 'AI_INVALID_RESPONSE' };
        }
        if (arch.status === 'generated' && arch.mermaidSource) {
          const check = await renderMermaidDiagram(arch.mermaidSource, {
            diagramTypeId: 'system',
          });
          if (!check.ok) {
            setGenError({
              message: `Generated diagram failed Mermaid validation: ${check.error.message} Try regenerating again.`,
            });
            return;
          }
          const validatedArch = {
            ...arch,
            mermaidSource: check.normalizedSource,
            isManuallyEdited: false,
          };
          hydratedSourceRef.current = check.normalizedSource;
          saveArchitectureResult(validatedArch);
          diagram.handleSelectType('system');
          if (sessionResult.projectName) diagram.setProjectName(sessionResult.projectName);
          await diagram.handleApplySource(check.normalizedSource);
          setFeedback({
            tone: 'ok',
            text: isAutoRepair
              ? 'Invalid saved diagram repaired automatically'
              : 'Architecture diagram generated',
          });
        } else {
          saveArchitectureResult({ ...arch, isManuallyEdited: false });
          setGenError({
            message:
              arch.summary || 'Insufficient project details to generate an architecture diagram.',
          });
        }
      } catch (err) {
        const formatted = formatAnalysisError(err);
        setGenError(formatted);
      } finally {
        setIsGenerating(false);
      }
    },
    [
      architectureResult?.isManuallyEdited,
      diagram,
      isGenerating,
      requirementsResult?.requirements,
      roadmapResult?.roadmapAnalysis,
      saveArchitectureResult,
      scopeResult?.scopeAnalysis,
      sessionResult,
      technologyResult?.technologyAnalysis,
    ]
  );

  // Repair legacy/invalid saved non-manual diagrams automatically (once per broken source).
  useEffect(() => {
    if (
      diagram.status !== 'error' ||
      !architectureResult?.mermaidSource ||
      architectureResult?.isManuallyEdited ||
      !sessionResult?.projectDescription ||
      isGenerating
    ) {
      return;
    }
    const broken = architectureResult.mermaidSource;
    if (autoRepairAttemptedRef.current === broken) {
      return;
    }
    autoRepairAttemptedRef.current = broken;
    handleGenerateFromProject({ skipConfirm: true, isAutoRepair: true });
  }, [
    architectureResult?.isManuallyEdited,
    architectureResult?.mermaidSource,
    diagram.status,
    handleGenerateFromProject,
    isGenerating,
    sessionResult?.projectDescription,
  ]);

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

  const handleApplySource = useCallback(async () => {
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

    // Validate with Mermaid's actual parser before saving or overwriting the current valid diagram.
    const rendered = await renderMermaidDiagram(validation.normalizedSource, {
      diagramTypeId: diagram.diagramType,
    });
    if (!rendered.ok) {
      setDraftError({ code: rendered.error.code, message: rendered.error.message });
      return;
    }

    setDraftError(null);
    await diagram.handleApplySource(rendered.normalizedSource);
    hydratedSourceRef.current = rendered.normalizedSource;
    if (sessionResult?.projectDescription) {
      saveArchitectureResult({
        ...(architectureResult || {
          title: 'System Architecture Diagram',
          summary: '',
          components: [],
          notes: [],
        }),
        status: 'generated',
        mermaidSource: rendered.normalizedSource,
        isManuallyEdited: true,
        updatedAt: new Date().toISOString(),
      });
    }
    setSourceDrawerOpen(false);
    showFeedback('ok', 'Diagram updated & synced');
  }, [
    architectureResult,
    diagram,
    draftSource,
    saveArchitectureResult,
    sessionResult?.projectDescription,
    showFeedback,
  ]);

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

        <div className="flex flex-wrap items-center gap-2">
          {sessionResult?.projectDescription && (
            <Button
              size="sm"
              variant="primary"
              disabled={isGenerating}
              onClick={() => handleGenerateFromProject()}
            >
              {isGenerating
                ? 'Generating…'
                : diagram.source
                  ? 'Regenerate Diagram'
                  : 'Generate Architecture Diagram'}
            </Button>
          )}
          <DiagramToolbar
            canExport={hasExportableDiagram}
            isRendering={diagram.status === 'rendering' || isGenerating}
            feedbackMessage={feedback}
            onLoadFixture={handleLoadFixture}
            onDownloadSvg={handleDownloadSvg}
            onDownloadPng={handleDownloadPng}
            onOpenSource={handleOpenSource}
          />
        </div>
      </header>

      {genError && (
        <div
          role="alert"
          className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800"
        >
          {genError.message}
        </div>
      )}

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
