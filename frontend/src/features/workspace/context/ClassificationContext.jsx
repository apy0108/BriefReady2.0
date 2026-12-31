import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ClassificationContext = createContext(null);

/**
 * Holds classification, requirement analysis, ambiguity analysis, and scope analysis
 * results purely in memory for the current SPA session (no localStorage/sessionStorage, no DB).
 *
 * - Survives navigation across /workspace/* with zero duplicate Gemini API calls.
 * - Clears automatically on page refresh or direct URL access.
 * - Clears downstream results whenever an upstream analysis runs again.
 */
export function ClassificationProvider({ children }) {
  const [sessionResult, setSessionResult] = useState(null);
  const [requirementsResult, setRequirementsResult] = useState(null);
  const [ambiguityResult, setAmbiguityResult] = useState(null);
  const [scopeResult, setScopeResult] = useState(null);

  const saveClassificationResult = useCallback(
    ({ classification, projectName, projectDescription }) => {
      setSessionResult({
        classification,
        projectName: typeof projectName === 'string' ? projectName.trim() : '',
        projectDescription: typeof projectDescription === 'string' ? projectDescription.trim() : '',
        createdAt: new Date().toISOString(),
      });
      setRequirementsResult(null);
      setAmbiguityResult(null);
      setScopeResult(null);
    },
    []
  );

  const clearClassificationResult = useCallback(() => {
    setSessionResult(null);
    setRequirementsResult(null);
    setAmbiguityResult(null);
    setScopeResult(null);
  }, []);

  const saveRequirementsResult = useCallback(({ projectOverview, requirements }) => {
    setRequirementsResult({
      projectOverview,
      requirements,
      createdAt: new Date().toISOString(),
    });
    setAmbiguityResult(null);
    setScopeResult(null);
  }, []);

  const clearRequirementsResult = useCallback(() => {
    setRequirementsResult(null);
    setAmbiguityResult(null);
    setScopeResult(null);
  }, []);

  const saveAmbiguityResult = useCallback(({ ambiguityAnalysis, projectName }) => {
    setAmbiguityResult({
      ambiguityAnalysis,
      projectName: typeof projectName === 'string' ? projectName.trim() : '',
      createdAt: new Date().toISOString(),
    });
    setScopeResult(null);
  }, []);

  const clearAmbiguityResult = useCallback(() => {
    setAmbiguityResult(null);
    setScopeResult(null);
  }, []);

  const saveScopeResult = useCallback(({ scopeAnalysis, projectName }) => {
    setScopeResult({
      scopeAnalysis,
      projectName: typeof projectName === 'string' ? projectName.trim() : '',
      createdAt: new Date().toISOString(),
    });
  }, []);

  const clearScopeResult = useCallback(() => {
    setScopeResult(null);
  }, []);

  const value = useMemo(
    () => ({
      sessionResult,
      requirementsResult,
      ambiguityResult,
      scopeResult,
      saveClassificationResult,
      clearClassificationResult,
      saveRequirementsResult,
      clearRequirementsResult,
      saveAmbiguityResult,
      clearAmbiguityResult,
      saveScopeResult,
      clearScopeResult,
    }),
    [
      sessionResult,
      requirementsResult,
      ambiguityResult,
      scopeResult,
      saveClassificationResult,
      clearClassificationResult,
      saveRequirementsResult,
      clearRequirementsResult,
      saveAmbiguityResult,
      clearAmbiguityResult,
      saveScopeResult,
      clearScopeResult,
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
