import { useCallback, useEffect, useRef, useState } from 'react';
import { DIAGRAM_LIMITS, DIAGRAM_TYPES } from '../constants/diagramTypes.js';
import { ARCHITECTURE_TEST_FIXTURES } from '../constants/testFixtures.js';
import { renderMermaidDiagram } from '../services/mermaidService.js';

const INITIAL_METRICS = {
  mermaidLoadMs: null,
  renderMs: null,
  previewUpdateMs: null,
  cacheHit: false,
};

/**
 * Manages editable Mermaid state, debounced/cancellable rendering, caching,
 * and latency measurements for the Architecture Diagram workspace.
 *
 * Note: Starts empty by default so test fixtures are never presented as AI results.
 */
export function useArchitectureDiagram() {
  const [diagramType, setDiagramType] = useState(DIAGRAM_TYPES[0].id);
  const [projectName, setProjectName] = useState('');
  const [source, setSource] = useState('');
  const [baselineSource, setBaselineSource] = useState('');
  const [status, setStatus] = useState('idle'); // idle | rendering | ready | error
  const [rendered, setRendered] = useState(null); // { svg, width, height, header, normalizedSource }
  const [error, setError] = useState(null); // { code, message }
  const [metrics, setMetrics] = useState(INITIAL_METRICS);
  const [activeFixtureLabel, setActiveFixtureLabel] = useState(null);

  const renderSeqRef = useRef(0);
  const debounceTimerRef = useRef(null);
  const lastRenderedKeyRef = useRef('');
  const mountedRef = useRef(true);

  const clearPendingTimer = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const executeRender = useCallback(async (inputSource, targetType, { force = false } = {}) => {
    const trimmed = inputSource.trim();
    if (!trimmed) {
      renderSeqRef.current += 1;
      lastRenderedKeyRef.current = '';
      setStatus('idle');
      setRendered(null);
      setError(null);
      setMetrics(INITIAL_METRICS);
      return;
    }

    const requestKey = `${targetType}::${trimmed}`;
    if (!force && requestKey === lastRenderedKeyRef.current) {
      return;
    }

    const seq = ++renderSeqRef.current;
    const totalStart = performance.now();
    setStatus('rendering');
    setError(null);

    try {
      const result = await renderMermaidDiagram(inputSource, { diagramTypeId: targetType });
      if (!mountedRef.current || seq !== renderSeqRef.current) {
        return; // Outdated render or unmounted; discard.
      }

      const previewUpdateMs = Math.round((performance.now() - totalStart) * 100) / 100;
      if (!result.ok) {
        lastRenderedKeyRef.current = '';
        setStatus('error');
        setError(result.error);
        setMetrics({
          mermaidLoadMs: result.metrics?.mermaidLoadMs ?? null,
          renderMs: result.metrics?.renderMs ?? null,
          previewUpdateMs,
          cacheHit: false,
        });
        return;
      }

      lastRenderedKeyRef.current = requestKey;
      setRendered({
        svg: result.svg,
        width: result.width,
        height: result.height,
        header: result.header,
        normalizedSource: result.normalizedSource,
      });
      setStatus('ready');
      setError(null);
      setMetrics({
        mermaidLoadMs: result.metrics?.mermaidLoadMs ?? null,
        renderMs: result.metrics?.renderMs ?? null,
        previewUpdateMs,
        cacheHit: Boolean(result.metrics?.cacheHit),
      });
    } catch {
      if (!mountedRef.current || seq !== renderSeqRef.current) {
        return;
      }
      lastRenderedKeyRef.current = '';
      setStatus('error');
      setError({
        code: 'RENDER_ERROR',
        message: 'Unexpected error while loading the diagram renderer. Please try again.',
      });
    }
  }, []);

  const handleSourceChange = useCallback(
    (nextSource) => {
      setSource(nextSource);
      clearPendingTimer();
      debounceTimerRef.current = setTimeout(() => {
        executeRender(nextSource, diagramType);
      }, DIAGRAM_LIMITS.renderDebounceMs);
    },
    [clearPendingTimer, diagramType, executeRender]
  );

  const handleApplySource = useCallback(
    (nextSource, overrideType = null) => {
      clearPendingTimer();
      const targetType = overrideType || diagramType;
      if (overrideType && overrideType !== diagramType) {
        setDiagramType(overrideType);
      }
      setSource(nextSource);
      setActiveFixtureLabel(null);
      lastRenderedKeyRef.current = '';
      return executeRender(nextSource, targetType, { force: true });
    },
    [clearPendingTimer, diagramType, executeRender]
  );

  const handleRenderNow = useCallback(() => {
    clearPendingTimer();
    executeRender(source, diagramType, { force: true });
  }, [clearPendingTimer, diagramType, executeRender, source]);

  const handleReset = useCallback(() => {
    clearPendingTimer();
    setSource(baselineSource);
    lastRenderedKeyRef.current = '';
    if (!baselineSource.trim()) {
      setStatus('idle');
      setRendered(null);
      setError(null);
      setMetrics(INITIAL_METRICS);
      return;
    }
    executeRender(baselineSource, diagramType, { force: true });
  }, [baselineSource, clearPendingTimer, diagramType, executeRender]);

  const handleSelectType = useCallback(
    (nextType) => {
      setDiagramType(nextType);
      clearPendingTimer();
      lastRenderedKeyRef.current = '';
      if (source.trim()) {
        executeRender(source, nextType, { force: true });
      }
    },
    [clearPendingTimer, executeRender, source]
  );

  const handleLoadFixture = useCallback(
    (fixtureId) => {
      const fixture = ARCHITECTURE_TEST_FIXTURES.find((item) => item.id === fixtureId);
      if (!fixture) return;
      clearPendingTimer();
      setDiagramType(fixture.diagramType);
      setProjectName(fixture.projectName);
      setSource(fixture.source);
      setBaselineSource(fixture.source);
      setActiveFixtureLabel(fixture.label);
      lastRenderedKeyRef.current = '';
      executeRender(fixture.source, fixture.diagramType, { force: true });
    },
    [clearPendingTimer, executeRender]
  );

  const handleClearWorkspace = useCallback(() => {
    clearPendingTimer();
    renderSeqRef.current += 1;
    lastRenderedKeyRef.current = '';
    setSource('');
    setBaselineSource('');
    setProjectName('');
    setActiveFixtureLabel(null);
    setStatus('idle');
    setRendered(null);
    setError(null);
    setMetrics(INITIAL_METRICS);
  }, [clearPendingTimer]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearPendingTimer();
    };
  }, [clearPendingTimer]);

  const isDirty = source !== baselineSource;

  return {
    diagramType,
    projectName,
    source,
    baselineSource,
    status,
    rendered,
    error,
    metrics,
    isDirty,
    activeFixtureLabel,
    setProjectName,
    handleSourceChange,
    handleApplySource,
    handleRenderNow,
    handleReset,
    handleSelectType,
    handleLoadFixture,
    handleClearWorkspace,
  };
}
