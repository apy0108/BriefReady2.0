import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  formatAnalysisError,
  generateArchitecture,
} from '../../../services/analysisApiBoundary.js';
import { renderMermaidDiagram } from '../../architecture/services/mermaidService.js';
import {
  copyMermaidSource,
  downloadPngDiagram,
  downloadSvgDiagram,
} from '../../architecture/utils/diagramExporter.js';
import { validateDiagramSource } from '../../architecture/utils/diagramValidator.js';
import { useClassificationSession } from '../../workspace/context/ClassificationContext.jsx';
import { buildGeneratedReport, mergeReportWithOverrides } from '../utils/reportBuilder.js';
import {
  clearReportOverrides,
  loadReportOverrides,
  loadReportSavedAt,
  saveReportOverrides,
} from '../utils/reportStorage.js';

/**
 * Coordinates the Phase 13 Editable Project Report, local override persistence,
 * and Phase 2 Mermaid architecture rendering/editing/export reuse.
 */
export function useProjectReport() {
  const {
    sessionResult,
    requirementsResult,
    ambiguityResult,
    scopeResult,
    technologyResult,
    timelineResult,
    roadmapResult,
    projectAnalysisResult,
    architectureResult,
    saveArchitectureResult,
  } = useClassificationSession();

  const generatedReport = useMemo(
    () =>
      buildGeneratedReport({
        sessionResult,
        requirementsResult,
        ambiguityResult,
        scopeResult,
        technologyResult,
        timelineResult,
        roadmapResult,
        projectAnalysisResult,
        architectureResult,
      }),
    [
      sessionResult,
      requirementsResult,
      ambiguityResult,
      scopeResult,
      technologyResult,
      timelineResult,
      roadmapResult,
      projectAnalysisResult,
      architectureResult,
    ]
  );

  const reportKey = generatedReport.reportKey;

  const [savedOverrides, setSavedOverrides] = useState(() => loadReportOverrides(reportKey));
  const [draftOverrides, setDraftOverrides] = useState(() => loadReportOverrides(reportKey));
  const [savedAt, setSavedAt] = useState(() => loadReportSavedAt(reportKey));
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);

  // Sync overrides when switching to a different project.
  const prevKeyRef = useRef(reportKey);
  useEffect(() => {
    if (prevKeyRef.current !== reportKey) {
      prevKeyRef.current = reportKey;
      const loaded = loadReportOverrides(reportKey);
      setSavedOverrides(loaded);
      setDraftOverrides(loaded);
      setSavedAt(loadReportSavedAt(reportKey));
      setHasUnsavedChanges(false);
      setSaveMessage(null);
    }
  }, [reportKey]);

  // Keep report architecture synced when edited or regenerated in the /architecture workspace.
  const archSourceRef = useRef(architectureResult?.mermaidSource || '');
  useEffect(() => {
    const incoming = architectureResult?.mermaidSource || '';
    if (incoming && incoming !== archSourceRef.current) {
      archSourceRef.current = incoming;
      if (draftOverrides.architecture && draftOverrides.architecture.mermaidSource !== incoming) {
        const next = { ...draftOverrides };
        delete next.architecture;
        saveReportOverrides(reportKey, next);
        setSavedOverrides(next);
        setDraftOverrides(next);
      }
    }
  }, [architectureResult?.mermaidSource, draftOverrides, reportKey]);

  // Warn user before closing/refreshing tab with unsaved report edits.
  useEffect(() => {
    if (!hasUnsavedChanges) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges]);

  const report = useMemo(
    () => mergeReportWithOverrides(generatedReport, draftOverrides),
    [generatedReport, draftOverrides]
  );

  const updateSectionDraft = useCallback((sectionId, patch) => {
    setDraftOverrides((prev) => ({
      ...prev,
      [sectionId]: {
        ...(prev[sectionId] || {}),
        ...patch,
      },
    }));
    setHasUnsavedChanges(true);
    setSaveMessage(null);
  }, []);

  const saveChanges = useCallback(() => {
    const timestamp = saveReportOverrides(reportKey, draftOverrides);
    setSavedOverrides(draftOverrides);
    setHasUnsavedChanges(false);
    if (timestamp) {
      setSavedAt(timestamp);
      setSaveMessage('Changes saved locally in this browser.');
    } else {
      setSaveMessage('Could not save changes (browser storage unavailable).');
    }
  }, [draftOverrides, reportKey]);

  const restoreSection = useCallback(
    (sectionId) => {
      setDraftOverrides((prev) => {
        const next = { ...prev };
        delete next[sectionId];
        saveReportOverrides(reportKey, next);
        setSavedOverrides(next);
        return next;
      });
      setHasUnsavedChanges(false);
      setSaveMessage('Section restored to original generated output.');
    },
    [reportKey]
  );

  const restoreEntireReport = useCallback(() => {
    clearReportOverrides(reportKey);
    setSavedOverrides({});
    setDraftOverrides({});
    setSavedAt(null);
    setHasUnsavedChanges(false);
    setSaveMessage('Entire report restored to original generated output.');
  }, [reportKey]);

  const editedSectionIds = useMemo(
    () => new Set(Object.keys(draftOverrides || {})),
    [draftOverrides]
  );

  // Architecture diagram rendering & editing reusing Phase 2 Mermaid service directly.
  const activeMermaidSource = report.sections.architecture?.mermaidSource || '';
  const [diagramStatus, setDiagramStatus] = useState('idle'); // idle | rendering | ready | error
  const [diagramRendered, setDiagramRendered] = useState(null);
  const [diagramError, setDiagramError] = useState(null);
  const [isGeneratingArch, setIsGeneratingArch] = useState(false);
  const [archGenError, setArchGenError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    if (!activeMermaidSource.trim()) {
      setDiagramRendered(null);
      setDiagramStatus('idle');
      setDiagramError(null);
      return undefined;
    }

    setDiagramStatus('rendering');
    renderMermaidDiagram(activeMermaidSource).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setDiagramRendered({
          svg: result.svg,
          width: result.width,
          height: result.height,
        });
        setDiagramStatus('ready');
        setDiagramError(null);
      } else {
        // Preserve last valid diagram if new source fails rendering.
        setDiagramError(result.error);
        setDiagramStatus('error');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeMermaidSource]);

  const autoRepairAttemptedRef = useRef('');

  const handleGenerateArchitecture = useCallback(
    async ({ skipConfirm = false, isAutoRepair = false } = {}) => {
      if (isGeneratingArch || !sessionResult?.projectDescription) return;
      const isManual =
        Boolean(report.sections.architecture?.isManuallyEdited) ||
        Boolean(architectureResult?.isManuallyEdited);
      if (
        !skipConfirm &&
        isManual &&
        !window.confirm('Regenerating will replace your manually edited diagram. Continue?')
      ) {
        return;
      }
      setIsGeneratingArch(true);
      setArchGenError(null);
      try {
        const response = await generateArchitecture({
          projectName: sessionResult.projectName || '',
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
            setArchGenError({
              message: `Generated diagram failed Mermaid validation: ${check.error.message} Try regenerating again.`,
            });
            return;
          }
          const validatedArch = {
            ...arch,
            mermaidSource: check.normalizedSource,
            isManuallyEdited: false,
          };
          archSourceRef.current = check.normalizedSource;
          saveArchitectureResult(validatedArch);
          setDiagramRendered({
            svg: check.svg,
            width: check.width,
            height: check.height,
          });
          setDiagramStatus('ready');
          setDiagramError(null);
          // Clear stale manual mermaidSource override when user intentionally regenerates or auto-repairs.
          if (draftOverrides.architecture) {
            const next = { ...draftOverrides };
            delete next.architecture;
            saveReportOverrides(reportKey, next);
            setSavedOverrides(next);
            setDraftOverrides(next);
          }
          if (isAutoRepair) {
            setSaveMessage('Invalid saved architecture diagram was repaired automatically.');
          }
        } else {
          saveArchitectureResult({ ...arch, isManuallyEdited: false });
        }
      } catch (err) {
        setArchGenError(formatAnalysisError(err));
      } finally {
        setIsGeneratingArch(false);
      }
    },
    [
      architectureResult?.isManuallyEdited,
      draftOverrides,
      isGeneratingArch,
      report.sections.architecture?.isManuallyEdited,
      reportKey,
      requirementsResult?.requirements,
      roadmapResult?.roadmapAnalysis,
      saveArchitectureResult,
      scopeResult?.scopeAnalysis,
      sessionResult,
      technologyResult?.technologyAnalysis,
    ]
  );

  // Automatically repair invalid saved non-manual diagrams (once per unique broken source).
  useEffect(() => {
    const isManual =
      Boolean(report.sections.architecture?.isManuallyEdited) ||
      Boolean(architectureResult?.isManuallyEdited);
    if (
      diagramStatus !== 'error' ||
      !activeMermaidSource.trim() ||
      isManual ||
      !sessionResult?.projectDescription ||
      isGeneratingArch
    ) {
      return;
    }
    if (autoRepairAttemptedRef.current === activeMermaidSource) {
      return;
    }
    autoRepairAttemptedRef.current = activeMermaidSource;
    handleGenerateArchitecture({ skipConfirm: true, isAutoRepair: true });
  }, [
    activeMermaidSource,
    architectureResult?.isManuallyEdited,
    diagramStatus,
    handleGenerateArchitecture,
    isGeneratingArch,
    report.sections.architecture?.isManuallyEdited,
    sessionResult?.projectDescription,
  ]);

  const handleApplyMermaidSource = useCallback(
    async (nextSource) => {
      const validation = validateDiagramSource(nextSource, null);
      if (!validation.valid) {
        return { ok: false, message: validation.message };
      }
      const rendered = await renderMermaidDiagram(nextSource);
      if (!rendered.ok) {
        return { ok: false, message: rendered.error.message };
      }
      // Valid — sync to both ClassificationContext (Architecture workspace) and report overrides.
      archSourceRef.current = validation.normalizedSource;
      setDiagramRendered({ svg: rendered.svg, width: rendered.width, height: rendered.height });
      setDiagramStatus('ready');
      setDiagramError(null);
      saveArchitectureResult({
        ...(architectureResult || {
          title: 'System Architecture Diagram',
          summary: '',
          components: [],
          notes: [],
        }),
        status: 'generated',
        mermaidSource: validation.normalizedSource,
        isManuallyEdited: true,
        updatedAt: new Date().toISOString(),
      });
      updateSectionDraft('architecture', {
        mermaidSource: validation.normalizedSource,
        status: 'generated',
        isManuallyEdited: true,
      });
      return { ok: true };
    },
    [architectureResult, saveArchitectureResult, updateSectionDraft]
  );

  const handleExportSvg = useCallback(() => {
    if (!diagramRendered?.svg) return null;
    return downloadSvgDiagram(diagramRendered.svg, {
      projectName: report.metadata.projectName,
      diagramType: 'system',
    });
  }, [diagramRendered, report.metadata.projectName]);

  const handleExportPng = useCallback(async () => {
    if (!diagramRendered?.svg) return null;
    return downloadPngDiagram(diagramRendered.svg, {
      projectName: report.metadata.projectName,
      diagramType: 'system',
    });
  }, [diagramRendered, report.metadata.projectName]);

  const handleCopyMermaid = useCallback(
    async (source) => {
      await copyMermaidSource(source || activeMermaidSource);
    },
    [activeMermaidSource]
  );

  return {
    generatedReport,
    report,
    savedOverrides,
    draftOverrides,
    editedSectionIds,
    savedAt,
    hasUnsavedChanges,
    saveMessage,
    updateSectionDraft,
    saveChanges,
    restoreSection,
    restoreEntireReport,
    architecture: {
      source: activeMermaidSource,
      status: diagramStatus,
      rendered: diagramRendered,
      error: diagramError,
      isGenerating: isGeneratingArch,
      generationError: archGenError,
      generate: handleGenerateArchitecture,
      applySource: handleApplyMermaidSource,
      exportSvg: handleExportSvg,
      exportPng: handleExportPng,
      copySource: handleCopyMermaid,
    },
  };
}
