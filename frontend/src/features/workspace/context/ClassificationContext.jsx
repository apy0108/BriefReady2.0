import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  analyzeAmbiguities,
  analyzeProject,
  analyzeRequirements,
  analyzeScope,
  classifyProject,
  estimateTimeline,
  formatAnalysisError,
  generateArchitecture,
  generateRoadmap,
  recommendTechnology,
} from '../../../services/analysisApiBoundary.js';
import { renderMermaidDiagram } from '../../architecture/services/mermaidService.js';
import { getDownstreamStages, WORKFLOW_STAGES } from '../constants/analysisSections.js';

const ClassificationContext = createContext(null);
const STORAGE_KEY = 'briefready.workspace.v1';

function createEmptyStageStates() {
  return WORKFLOW_STAGES.reduce((acc, stage) => {
    acc[stage] = { status: 'idle', error: null, updatedAt: null };
    return acc;
  }, {});
}

function readStorageSnapshot(storage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function loadPersistedWorkspace() {
  if (typeof window === 'undefined') return null;
  try {
    // Prefer sessionStorage for the active tab, with localStorage fallback so direct links
    // (such as /workspace/scope) and refreshes preserve project context reliably.
    const parsed =
      readStorageSnapshot(window.sessionStorage) || readStorageSnapshot(window.localStorage);
    if (!parsed) return null;

    // Never resume an old "in_progress" spinner after a page reload.
    const restoredStages = createEmptyStageStates();
    if (parsed.stageStates && typeof parsed.stageStates === 'object') {
      for (const stage of WORKFLOW_STAGES) {
        const entry = parsed.stageStates[stage];
        if (!entry || typeof entry !== 'object') continue;
        restoredStages[stage] = {
          status: entry.status === 'in_progress' ? 'idle' : entry.status || 'idle',
          error: entry.status === 'failed' ? entry.error || null : null,
          updatedAt: entry.updatedAt || null,
        };
      }
    }

    return {
      sessionResult: parsed.sessionResult || null,
      requirementsResult: parsed.requirementsResult || null,
      ambiguityResult: parsed.ambiguityResult || null,
      scopeResult: parsed.scopeResult || null,
      technologyResult: parsed.technologyResult || null,
      timelineResult: parsed.timelineResult || null,
      roadmapResult: parsed.roadmapResult || null,
      projectAnalysisResult: parsed.projectAnalysisResult || null,
      architectureResult: parsed.architectureResult || null,
      stageStates: restoredStages,
    };
  } catch {
    return null;
  }
}

function persistWorkspace(snapshot) {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(snapshot);
  try {
    window.sessionStorage?.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully.
  }
  try {
    window.localStorage?.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully.
  }
}

function clearPersistedWorkspace() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors gracefully.
  }
  try {
    window.localStorage?.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors gracefully.
  }
}

/**
 * Holds analysis results, stage statuses, sessionStorage persistence, and the
 * sequential workflow runner so switching sections never aborts or duplicates API calls.
 */
export function ClassificationProvider({ children }) {
  const initialRef = useRef(undefined);
  if (initialRef.current === undefined) {
    initialRef.current = loadPersistedWorkspace();
  }
  const initial = initialRef.current;

  const [sessionResult, setSessionResult] = useState(() => initial?.sessionResult || null);
  const [requirementsResult, setRequirementsResult] = useState(
    () => initial?.requirementsResult || null
  );
  const [ambiguityResult, setAmbiguityResult] = useState(() => initial?.ambiguityResult || null);
  const [scopeResult, setScopeResult] = useState(() => initial?.scopeResult || null);
  const [technologyResult, setTechnologyResult] = useState(() => initial?.technologyResult || null);
  const [timelineResult, setTimelineResult] = useState(() => initial?.timelineResult || null);
  const [roadmapResult, setRoadmapResult] = useState(() => initial?.roadmapResult || null);
  const [projectAnalysisResult, setProjectAnalysisResult] = useState(
    () => initial?.projectAnalysisResult || null
  );
  const [architectureResult, setArchitectureResult] = useState(
    () => initial?.architectureResult || null
  );
  const [stageStates, setStageStates] = useState(
    () => initial?.stageStates || createEmptyStageStates()
  );
  const [workflowState, setWorkflowState] = useState({
    running: false,
    activeStage: null,
    failedStage: null,
  });

  // Live snapshot ref so sequential stages always read the freshly completed upstream result.
  const snapshotRef = useRef({
    sessionResult: initial?.sessionResult || null,
    requirementsResult: initial?.requirementsResult || null,
    ambiguityResult: initial?.ambiguityResult || null,
    scopeResult: initial?.scopeResult || null,
    technologyResult: initial?.technologyResult || null,
    timelineResult: initial?.timelineResult || null,
    roadmapResult: initial?.roadmapResult || null,
    projectAnalysisResult: initial?.projectAnalysisResult || null,
    architectureResult: initial?.architectureResult || null,
    stageStates: initial?.stageStates || createEmptyStageStates(),
  });

  const inFlightStagesRef = useRef(new Set());
  const workflowControllerRef = useRef(null);
  const runIdRef = useRef(0);

  useEffect(() => {
    snapshotRef.current = {
      sessionResult,
      requirementsResult,
      ambiguityResult,
      scopeResult,
      technologyResult,
      timelineResult,
      roadmapResult,
      projectAnalysisResult,
      architectureResult,
      stageStates,
    };
  }, [
    sessionResult,
    requirementsResult,
    ambiguityResult,
    scopeResult,
    technologyResult,
    timelineResult,
    roadmapResult,
    projectAnalysisResult,
    architectureResult,
    stageStates,
  ]);

  useEffect(() => {
    if (
      !sessionResult &&
      !requirementsResult &&
      !ambiguityResult &&
      !scopeResult &&
      !technologyResult &&
      !timelineResult &&
      !roadmapResult &&
      !projectAnalysisResult &&
      !architectureResult
    ) {
      clearPersistedWorkspace();
      return;
    }
    persistWorkspace({
      sessionResult,
      requirementsResult,
      ambiguityResult,
      scopeResult,
      technologyResult,
      timelineResult,
      roadmapResult,
      projectAnalysisResult,
      architectureResult,
      stageStates,
    });
  }, [
    sessionResult,
    requirementsResult,
    ambiguityResult,
    scopeResult,
    technologyResult,
    timelineResult,
    roadmapResult,
    projectAnalysisResult,
    architectureResult,
    stageStates,
  ]);

  useEffect(() => {
    return () => {
      if (workflowControllerRef.current) {
        workflowControllerRef.current.abort();
      }
    };
  }, []);

  const updateStageState = useCallback((stageKey, patch) => {
    setStageStates((prev) => {
      const next = {
        ...prev,
        [stageKey]: {
          ...prev[stageKey],
          ...patch,
        },
      };
      snapshotRef.current.stageStates = next;
      return next;
    });
  }, []);

  const markDownstreamStale = useCallback((stageKey) => {
    const downstream = getDownstreamStages(stageKey);
    if (downstream.length === 0) return;

    setStageStates((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const dep of downstream) {
        if (next[dep]?.status === 'completed' || next[dep]?.status === 'failed') {
          next[dep] = {
            ...next[dep],
            status: 'stale',
            error: null,
          };
          changed = true;
        }
      }
      if (!changed) return prev;
      snapshotRef.current.stageStates = next;
      return next;
    });
  }, []);

  const saveClassificationResult = useCallback(
    ({
      classification,
      projectName,
      projectDescription,
      documentResult = null,
      sourceProvenance = null,
    }) => {
      const now = new Date().toISOString();
      const prev = snapshotRef.current.sessionResult;
      const entry = {
        classification,
        projectName: typeof projectName === 'string' ? projectName.trim() : '',
        projectDescription: typeof projectDescription === 'string' ? projectDescription.trim() : '',
        documentResult:
          documentResult !== undefined ? documentResult : prev?.documentResult || null,
        sourceProvenance:
          sourceProvenance !== undefined ? sourceProvenance : prev?.sourceProvenance || null,
        createdAt: now,
      };
      snapshotRef.current.sessionResult = entry;
      setSessionResult(entry);
      setRequirementsResult(null);
      setAmbiguityResult(null);
      setScopeResult(null);
      setTechnologyResult(null);
      setTimelineResult(null);
      setRoadmapResult(null);
      setProjectAnalysisResult(null);
      setArchitectureResult(null);
      snapshotRef.current.requirementsResult = null;
      snapshotRef.current.ambiguityResult = null;
      snapshotRef.current.scopeResult = null;
      snapshotRef.current.technologyResult = null;
      snapshotRef.current.timelineResult = null;
      snapshotRef.current.roadmapResult = null;
      snapshotRef.current.projectAnalysisResult = null;
      snapshotRef.current.architectureResult = null;

      const fresh = createEmptyStageStates();
      fresh.classification = { status: 'completed', error: null, updatedAt: now };
      snapshotRef.current.stageStates = fresh;
      setStageStates(fresh);
    },
    []
  );

  const clearClassificationResult = useCallback(() => {
    runIdRef.current += 1;
    if (workflowControllerRef.current) {
      workflowControllerRef.current.abort();
      workflowControllerRef.current = null;
    }
    inFlightStagesRef.current.clear();
    snapshotRef.current = {
      sessionResult: null,
      requirementsResult: null,
      ambiguityResult: null,
      scopeResult: null,
      technologyResult: null,
      timelineResult: null,
      roadmapResult: null,
      projectAnalysisResult: null,
      architectureResult: null,
      stageStates: createEmptyStageStates(),
    };
    setSessionResult(null);
    setRequirementsResult(null);
    setAmbiguityResult(null);
    setScopeResult(null);
    setTechnologyResult(null);
    setTimelineResult(null);
    setRoadmapResult(null);
    setProjectAnalysisResult(null);
    setArchitectureResult(null);
    setStageStates(createEmptyStageStates());
    setWorkflowState({ running: false, activeStage: null, failedStage: null });
    clearPersistedWorkspace();
  }, []);

  const saveRequirementsResult = useCallback(
    ({ projectOverview, requirements }, { markStale = true } = {}) => {
      const now = new Date().toISOString();
      const entry = { projectOverview, requirements, createdAt: now };
      snapshotRef.current.requirementsResult = entry;
      setRequirementsResult(entry);
      updateStageState('requirements', { status: 'completed', error: null, updatedAt: now });
      if (markStale) {
        markDownstreamStale('requirements');
      }
    },
    [markDownstreamStale, updateStageState]
  );

  const clearRequirementsResult = useCallback(() => {
    snapshotRef.current.requirementsResult = null;
    setRequirementsResult(null);
    updateStageState('requirements', { status: 'idle', error: null, updatedAt: null });
    markDownstreamStale('requirements');
  }, [markDownstreamStale, updateStageState]);

  const saveAmbiguityResult = useCallback(
    ({ ambiguityAnalysis, projectName }, { markStale = true } = {}) => {
      const now = new Date().toISOString();
      const entry = {
        ambiguityAnalysis,
        projectName: typeof projectName === 'string' ? projectName.trim() : '',
        createdAt: now,
      };
      snapshotRef.current.ambiguityResult = entry;
      setAmbiguityResult(entry);
      updateStageState('ambiguities', { status: 'completed', error: null, updatedAt: now });
      if (markStale) {
        markDownstreamStale('ambiguities');
      }
    },
    [markDownstreamStale, updateStageState]
  );

  const clearAmbiguityResult = useCallback(() => {
    snapshotRef.current.ambiguityResult = null;
    setAmbiguityResult(null);
    updateStageState('ambiguities', { status: 'idle', error: null, updatedAt: null });
    markDownstreamStale('ambiguities');
  }, [markDownstreamStale, updateStageState]);

  const saveScopeResult = useCallback(
    ({ scopeAnalysis, projectName }, { markStale = true } = {}) => {
      const now = new Date().toISOString();
      const entry = {
        scopeAnalysis,
        projectName: typeof projectName === 'string' ? projectName.trim() : '',
        createdAt: now,
      };
      snapshotRef.current.scopeResult = entry;
      setScopeResult(entry);
      updateStageState('scope', { status: 'completed', error: null, updatedAt: now });
      if (markStale) {
        markDownstreamStale('scope');
      }
    },
    [markDownstreamStale, updateStageState]
  );

  const clearScopeResult = useCallback(() => {
    snapshotRef.current.scopeResult = null;
    setScopeResult(null);
    updateStageState('scope', { status: 'idle', error: null, updatedAt: null });
    markDownstreamStale('scope');
  }, [markDownstreamStale, updateStageState]);

  const saveTechnologyResult = useCallback(
    ({ technologyAnalysis, projectName }, { markStale = true } = {}) => {
      const now = new Date().toISOString();
      const entry = {
        technologyAnalysis,
        projectName: typeof projectName === 'string' ? projectName.trim() : '',
        createdAt: now,
      };
      snapshotRef.current.technologyResult = entry;
      setTechnologyResult(entry);
      updateStageState('technology', { status: 'completed', error: null, updatedAt: now });
      if (markStale) {
        markDownstreamStale('technology');
      }
    },
    [markDownstreamStale, updateStageState]
  );

  const clearTechnologyResult = useCallback(() => {
    snapshotRef.current.technologyResult = null;
    setTechnologyResult(null);
    updateStageState('technology', { status: 'idle', error: null, updatedAt: null });
    markDownstreamStale('technology');
  }, [markDownstreamStale, updateStageState]);

  const saveTimelineResult = useCallback(
    ({ timelineAnalysis, projectName }, { markStale = true } = {}) => {
      const now = new Date().toISOString();
      const entry = {
        timelineAnalysis,
        projectName: typeof projectName === 'string' ? projectName.trim() : '',
        createdAt: now,
      };
      snapshotRef.current.timelineResult = entry;
      setTimelineResult(entry);
      updateStageState('timeline', { status: 'completed', error: null, updatedAt: now });
      if (markStale) {
        markDownstreamStale('timeline');
      }
    },
    [markDownstreamStale, updateStageState]
  );

  const clearTimelineResult = useCallback(() => {
    snapshotRef.current.timelineResult = null;
    setTimelineResult(null);
    updateStageState('timeline', { status: 'idle', error: null, updatedAt: null });
    markDownstreamStale('timeline');
  }, [markDownstreamStale, updateStageState]);

  const saveRoadmapResult = useCallback(
    ({ roadmapAnalysis, projectName }, { markStale = true } = {}) => {
      const now = new Date().toISOString();
      const entry = {
        roadmapAnalysis,
        projectName: typeof projectName === 'string' ? projectName.trim() : '',
        createdAt: now,
      };
      snapshotRef.current.roadmapResult = entry;
      setRoadmapResult(entry);
      updateStageState('roadmap', { status: 'completed', error: null, updatedAt: now });
      if (markStale) {
        markDownstreamStale('roadmap');
      }
    },
    [markDownstreamStale, updateStageState]
  );

  const clearRoadmapResult = useCallback(() => {
    snapshotRef.current.roadmapResult = null;
    setRoadmapResult(null);
    updateStageState('roadmap', { status: 'idle', error: null, updatedAt: null });
    markDownstreamStale('roadmap');
  }, [markDownstreamStale, updateStageState]);

  const saveProjectAnalysisResult = useCallback(
    ({ projectAnalysis, projectName }) => {
      const now = new Date().toISOString();
      const entry = {
        projectAnalysis,
        projectName: typeof projectName === 'string' ? projectName.trim() : '',
        createdAt: now,
      };
      snapshotRef.current.projectAnalysisResult = entry;
      setProjectAnalysisResult(entry);
      updateStageState('projectAnalysis', { status: 'completed', error: null, updatedAt: now });
    },
    [updateStageState]
  );

  const clearProjectAnalysisResult = useCallback(() => {
    snapshotRef.current.projectAnalysisResult = null;
    setProjectAnalysisResult(null);
    updateStageState('projectAnalysis', { status: 'idle', error: null, updatedAt: null });
  }, [updateStageState]);

  const saveArchitectureResult = useCallback((arch) => {
    snapshotRef.current.architectureResult = arch || null;
    setArchitectureResult(arch || null);
  }, []);

  const clearArchitectureResult = useCallback(() => {
    snapshotRef.current.architectureResult = null;
    setArchitectureResult(null);
  }, []);

  /**
   * Executes a single analysis stage using the shared API boundary.
   * Reused by both automatic sequential workflow and manual run/retry buttons.
   */
  const runStage = useCallback(
    async (
      stageKey,
      {
        force = false,
        inputOverride = null,
        signal = null,
        runId = null,
        markDownstreamOnSuccess = true,
      } = {}
    ) => {
      if (!WORKFLOW_STAGES.includes(stageKey)) {
        return { ok: false, skipped: true };
      }

      // Duplicate request guard.
      if (inFlightStagesRef.current.has(stageKey)) {
        return { ok: false, skipped: true, reason: 'already_in_flight' };
      }

      const snap = snapshotRef.current;
      const existingDataMap = {
        classification: snap.sessionResult?.classification,
        requirements: snap.requirementsResult?.requirements,
        ambiguities: snap.ambiguityResult?.ambiguityAnalysis,
        scope: snap.scopeResult?.scopeAnalysis,
        technology: snap.technologyResult?.technologyAnalysis,
        timeline: snap.timelineResult?.timelineAnalysis,
        roadmap: snap.roadmapResult?.roadmapAnalysis,
        projectAnalysis: snap.projectAnalysisResult?.projectAnalysis,
      };
      const existingStatus = snap.stageStates[stageKey]?.status;

      // Reuse already completed & fresh results unless caller explicitly forces regeneration.
      if (!force && existingDataMap[stageKey] && existingStatus === 'completed') {
        return { ok: true, reused: true };
      }

      const projectName = inputOverride?.projectName ?? snap.sessionResult?.projectName ?? '';
      const projectDescription =
        inputOverride?.projectDescription ?? snap.sessionResult?.projectDescription ?? '';

      if (!projectDescription.trim()) {
        const missingErr = {
          code: 'MISSING_DESCRIPTION',
          message:
            'Original project description is unavailable. Return to Project Input and run again.',
        };
        updateStageState(stageKey, { status: 'failed', error: missingErr });
        return { ok: false, error: missingErr };
      }

      inFlightStagesRef.current.add(stageKey);
      updateStageState(stageKey, { status: 'in_progress', error: null });

      const ownController = signal ? null : new AbortController();
      const effectiveSignal = signal || ownController.signal;

      try {
        if (stageKey === 'classification') {
          const response = await classifyProject({
            projectName,
            projectDescription,
            signal: effectiveSignal,
          });
          if (runId !== null && runIdRef.current !== runId) return { ok: false, aborted: true };
          const classification = response.data?.classification;
          if (!classification) throw { code: 'AI_INVALID_RESPONSE' };
          saveClassificationResult({
            classification,
            projectName,
            projectDescription,
            documentResult:
              inputOverride?.documentResult ?? snap.sessionResult?.documentResult ?? null,
            sourceProvenance:
              inputOverride?.sourceProvenance ?? snap.sessionResult?.sourceProvenance ?? null,
          });
          return { ok: true };
        }

        if (stageKey === 'requirements') {
          const response = await analyzeRequirements({
            projectName,
            projectDescription,
            classification: snap.sessionResult?.classification || null,
            signal: effectiveSignal,
          });
          if (runId !== null && runIdRef.current !== runId) return { ok: false, aborted: true };
          if (!response.data?.projectOverview || !response.data?.requirements) {
            throw { code: 'AI_INVALID_RESPONSE' };
          }
          saveRequirementsResult(
            {
              projectOverview: response.data.projectOverview,
              requirements: response.data.requirements,
            },
            { markStale: markDownstreamOnSuccess }
          );
          return { ok: true };
        }

        if (stageKey === 'ambiguities') {
          if (!snap.requirementsResult?.requirements) {
            throw {
              code: 'MISSING_CONTEXT',
              message: 'Requirement Analysis must complete before Ambiguity Analysis.',
            };
          }
          const response = await analyzeAmbiguities({
            projectName,
            projectDescription,
            classification: snap.sessionResult?.classification || null,
            requirements: snap.requirementsResult.requirements,
            signal: effectiveSignal,
          });
          if (runId !== null && runIdRef.current !== runId) return { ok: false, aborted: true };
          if (!response.data?.ambiguityAnalysis) {
            throw { code: 'AI_INVALID_RESPONSE' };
          }
          saveAmbiguityResult(
            {
              ambiguityAnalysis: response.data.ambiguityAnalysis,
              projectName,
            },
            { markStale: markDownstreamOnSuccess }
          );
          return { ok: true };
        }

        if (stageKey === 'scope') {
          if (!snap.requirementsResult?.requirements) {
            throw {
              code: 'MISSING_CONTEXT',
              message: 'Requirement Analysis must complete before Project Scope.',
            };
          }
          const response = await analyzeScope({
            projectName,
            projectDescription,
            classification: snap.sessionResult?.classification || null,
            requirements: snap.requirementsResult.requirements,
            ambiguityAnalysis: snap.ambiguityResult?.ambiguityAnalysis || null,
            signal: effectiveSignal,
          });
          if (runId !== null && runIdRef.current !== runId) return { ok: false, aborted: true };
          if (!response.data?.scopeAnalysis) {
            throw { code: 'AI_INVALID_RESPONSE' };
          }
          saveScopeResult(
            {
              scopeAnalysis: response.data.scopeAnalysis,
              projectName,
            },
            { markStale: markDownstreamOnSuccess }
          );
          return { ok: true };
        }

        if (stageKey === 'technology') {
          const response = await recommendTechnology({
            projectName,
            projectDescription,
            classification: snap.sessionResult?.classification || null,
            requirements: snap.requirementsResult?.requirements || null,
            ambiguityAnalysis: snap.ambiguityResult?.ambiguityAnalysis || null,
            scopeAnalysis: snap.scopeResult?.scopeAnalysis || null,
            signal: effectiveSignal,
          });
          if (runId !== null && runIdRef.current !== runId) return { ok: false, aborted: true };
          if (!response.data?.technologyAnalysis) {
            throw { code: 'AI_INVALID_RESPONSE' };
          }
          saveTechnologyResult(
            {
              technologyAnalysis: response.data.technologyAnalysis,
              projectName,
            },
            { markStale: markDownstreamOnSuccess }
          );
          return { ok: true };
        }

        if (stageKey === 'timeline') {
          const response = await estimateTimeline({
            projectName,
            projectDescription,
            classification: snap.sessionResult?.classification || null,
            requirements: snap.requirementsResult?.requirements || null,
            ambiguityAnalysis: snap.ambiguityResult?.ambiguityAnalysis || null,
            scopeAnalysis: snap.scopeResult?.scopeAnalysis || null,
            technologyAnalysis: snap.technologyResult?.technologyAnalysis || null,
            signal: effectiveSignal,
          });
          if (runId !== null && runIdRef.current !== runId) return { ok: false, aborted: true };
          if (!response.data?.timelineAnalysis) {
            throw { code: 'AI_INVALID_RESPONSE' };
          }
          saveTimelineResult(
            {
              timelineAnalysis: response.data.timelineAnalysis,
              projectName,
            },
            { markStale: markDownstreamOnSuccess }
          );
          return { ok: true };
        }

        if (stageKey === 'roadmap') {
          const response = await generateRoadmap({
            projectName,
            projectDescription,
            classification: snap.sessionResult?.classification || null,
            requirements: snap.requirementsResult?.requirements || null,
            ambiguityAnalysis: snap.ambiguityResult?.ambiguityAnalysis || null,
            scopeAnalysis: snap.scopeResult?.scopeAnalysis || null,
            technologyAnalysis: snap.technologyResult?.technologyAnalysis || null,
            timelineAnalysis: snap.timelineResult?.timelineAnalysis || null,
            signal: effectiveSignal,
          });
          if (runId !== null && runIdRef.current !== runId) return { ok: false, aborted: true };
          if (!response.data?.roadmapAnalysis) {
            throw { code: 'AI_INVALID_RESPONSE' };
          }
          saveRoadmapResult(
            {
              roadmapAnalysis: response.data.roadmapAnalysis,
              projectName,
            },
            { markStale: markDownstreamOnSuccess }
          );
          return { ok: true };
        }

        if (stageKey === 'projectAnalysis') {
          const response = await analyzeProject({
            projectName,
            projectDescription,
            classification: snap.sessionResult?.classification || null,
            requirements: snap.requirementsResult?.requirements || null,
            ambiguityAnalysis: snap.ambiguityResult?.ambiguityAnalysis || null,
            scopeAnalysis: snap.scopeResult?.scopeAnalysis || null,
            technologyAnalysis: snap.technologyResult?.technologyAnalysis || null,
            timelineAnalysis: snap.timelineResult?.timelineAnalysis || null,
            roadmapAnalysis: snap.roadmapResult?.roadmapAnalysis || null,
            signal: effectiveSignal,
          });
          if (runId !== null && runIdRef.current !== runId) return { ok: false, aborted: true };
          if (!response.data?.projectAnalysis) {
            throw { code: 'AI_INVALID_RESPONSE' };
          }
          saveProjectAnalysisResult({
            projectAnalysis: response.data.projectAnalysis,
            projectName,
          });
          // Trigger project-specific architecture generation automatically (never overwriting manual edits).
          if (!snap.architectureResult?.isManuallyEdited) {
            generateArchitecture({
              projectName,
              projectDescription,
              classification: snap.sessionResult?.classification || null,
              requirements: snap.requirementsResult?.requirements || null,
              scopeAnalysis: snap.scopeResult?.scopeAnalysis || null,
              technologyAnalysis: snap.technologyResult?.technologyAnalysis || null,
              roadmapAnalysis: snap.roadmapResult?.roadmapAnalysis || null,
              signal: effectiveSignal,
            })
              .then(async (archRes) => {
                const arch = archRes?.data?.architecture;
                if (!arch || snapshotRef.current.architectureResult?.isManuallyEdited) {
                  return;
                }
                if (arch.status === 'generated' && arch.mermaidSource) {
                  const rendered = await renderMermaidDiagram(arch.mermaidSource, {
                    diagramTypeId: 'system',
                  });
                  if (!rendered.ok) {
                    // Never save invalid Mermaid source as the active diagram.
                    return;
                  }
                  saveArchitectureResult({
                    ...arch,
                    mermaidSource: rendered.normalizedSource,
                    isManuallyEdited: false,
                  });
                  return;
                }
                saveArchitectureResult(arch);
              })
              .catch(() => {
                // Non-blocking: user can generate/retry directly in Architecture or Project Report.
              });
          }
          return { ok: true };
        }

        return { ok: false, skipped: true };
      } catch (err) {
        if (err?.name === 'AbortError' || (runId !== null && runIdRef.current !== runId)) {
          // Restore previous completed/stale status if aborted mid-run instead of showing error.
          const hadData = Boolean(existingDataMap[stageKey]);
          updateStageState(stageKey, {
            status: hadData ? 'stale' : 'idle',
            error: null,
          });
          return { ok: false, aborted: true };
        }
        const formatted = formatAnalysisError(err);
        updateStageState(stageKey, { status: 'failed', error: formatted });
        return { ok: false, error: formatted };
      } finally {
        inFlightStagesRef.current.delete(stageKey);
      }
    },
    [
      saveAmbiguityResult,
      saveClassificationResult,
      saveRequirementsResult,
      saveScopeResult,
      saveTechnologyResult,
      saveTimelineResult,
      saveRoadmapResult,
      saveProjectAnalysisResult,
      saveArchitectureResult,
      updateStageState,
    ]
  );

  const cancelWorkflow = useCallback(() => {
    runIdRef.current += 1;
    if (workflowControllerRef.current) {
      workflowControllerRef.current.abort();
      workflowControllerRef.current = null;
    }
    setWorkflowState((prev) => ({
      running: false,
      activeStage: null,
      failedStage: prev.failedStage,
    }));
  }, []);

  /**
   * Executes implemented analysis stages strictly sequentially (no Promise.all).
   * Stops immediately on failure, preserves completed upstream results, and allows resuming.
   */
  const runSequentialWorkflow = useCallback(
    async ({
      projectName = '',
      projectDescription = '',
      documentResult = null,
      sourceProvenance = null,
      startFrom = 'classification',
      force = false,
      resetPrevious = false,
    } = {}) => {
      if (workflowControllerRef.current) {
        workflowControllerRef.current.abort();
      }
      const runId = ++runIdRef.current;
      const controller = new AbortController();
      workflowControllerRef.current = controller;

      if (resetPrevious) {
        snapshotRef.current = {
          sessionResult: projectDescription.trim()
            ? {
                classification: null,
                projectName: projectName.trim(),
                projectDescription: projectDescription.trim(),
                documentResult,
                sourceProvenance,
                createdAt: null,
              }
            : null,
          requirementsResult: null,
          ambiguityResult: null,
          scopeResult: null,
          technologyResult: null,
          timelineResult: null,
          roadmapResult: null,
          projectAnalysisResult: null,
          stageStates: createEmptyStageStates(),
        };
        setSessionResult(snapshotRef.current.sessionResult);
        setRequirementsResult(null);
        setAmbiguityResult(null);
        setScopeResult(null);
        setTechnologyResult(null);
        setTimelineResult(null);
        setRoadmapResult(null);
        setProjectAnalysisResult(null);
        setStageStates(createEmptyStageStates());
      }

      const startIdx = Math.max(0, WORKFLOW_STAGES.indexOf(startFrom));
      const stagesToRun = WORKFLOW_STAGES.slice(startIdx);

      setWorkflowState({ running: true, activeStage: stagesToRun[0] || null, failedStage: null });

      for (const stageKey of stagesToRun) {
        if (runIdRef.current !== runId) {
          return { ok: false, aborted: true };
        }

        setWorkflowState({ running: true, activeStage: stageKey, failedStage: null });

        const stageResult = await runStage(stageKey, {
          force: force && stageKey === startFrom,
          inputOverride:
            stageKey === 'classification'
              ? { projectName, projectDescription, documentResult, sourceProvenance }
              : null,
          signal: controller.signal,
          runId,
          markDownstreamOnSuccess: true,
        });

        if (runIdRef.current !== runId || stageResult.aborted) {
          return { ok: false, aborted: true };
        }

        if (!stageResult.ok && !stageResult.skipped) {
          workflowControllerRef.current = null;
          setWorkflowState({ running: false, activeStage: null, failedStage: stageKey });
          return { ok: false, failedStage: stageKey, error: stageResult.error };
        }
      }

      if (runIdRef.current === runId) {
        workflowControllerRef.current = null;
        setWorkflowState({ running: false, activeStage: null, failedStage: null });
      }
      return { ok: true };
    },
    [runStage]
  );

  const retryStage = useCallback(
    async (stageKey, { continueSequence = true } = {}) => {
      if (continueSequence) {
        return runSequentialWorkflow({
          startFrom: stageKey,
          force: true,
          resetPrevious: false,
        });
      }
      return runStage(stageKey, { force: true, markDownstreamOnSuccess: true });
    },
    [runSequentialWorkflow, runStage]
  );

  const value = useMemo(
    () => ({
      sessionResult,
      requirementsResult,
      ambiguityResult,
      scopeResult,
      technologyResult,
      timelineResult,
      roadmapResult,
      projectAnalysisResult,
      architectureResult,
      stageStates,
      workflowState,
      saveClassificationResult,
      clearClassificationResult,
      saveRequirementsResult,
      clearRequirementsResult,
      saveAmbiguityResult,
      clearAmbiguityResult,
      saveScopeResult,
      clearScopeResult,
      saveTechnologyResult,
      clearTechnologyResult,
      saveTimelineResult,
      clearTimelineResult,
      saveRoadmapResult,
      clearRoadmapResult,
      saveProjectAnalysisResult,
      clearProjectAnalysisResult,
      saveArchitectureResult,
      clearArchitectureResult,
      runStage,
      runSequentialWorkflow,
      retryStage,
      cancelWorkflow,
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
      stageStates,
      workflowState,
      saveClassificationResult,
      clearClassificationResult,
      saveRequirementsResult,
      clearRequirementsResult,
      saveAmbiguityResult,
      clearAmbiguityResult,
      saveScopeResult,
      clearScopeResult,
      saveTechnologyResult,
      clearTechnologyResult,
      saveTimelineResult,
      clearTimelineResult,
      saveRoadmapResult,
      clearRoadmapResult,
      saveProjectAnalysisResult,
      clearProjectAnalysisResult,
      saveArchitectureResult,
      clearArchitectureResult,
      runStage,
      runSequentialWorkflow,
      retryStage,
      cancelWorkflow,
    ]
  );

  return <ClassificationContext.Provider value={value}>{children}</ClassificationContext.Provider>;
}

export function useClassificationSession() {
  const ctx = useContext(ClassificationContext);
  if (!ctx) {
    throw new Error('useClassificationSession must be used within a ClassificationProvider.');
  }
  return ctx;
}
