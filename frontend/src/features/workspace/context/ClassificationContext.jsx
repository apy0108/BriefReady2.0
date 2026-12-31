import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ClassificationContext = createContext(null);

/**
 * Holds classification, requirements, ambiguity, scope, and technology analysis results
 * purely in memory for the current SPA session (no localStorage/sessionStorage, no DB).
 */
export function ClassificationProvider({ children }) {
  const [sessionResult, setSessionResult] = useState(null);
  const [requirementsResult, setRequirementsResult] = useState(null);
  const [ambiguityResult, setAmbiguityResult] = useState(null);
  const [scopeResult, setScopeResult] = useState(null);
  const [technologyResult, setTechnologyResult] = useState(null);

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
      setTechnologyResult(null);
    },
    []
  );

  const clearClassificationResult = useCallback(() => {
    setSessionResult(null);
    setRequirementsResult(null);
    setAmbiguityResult(null);
    setScopeResult(null);
    setTechnologyResult(null);
  }, []);

  const saveRequirementsResult = useCallback(({ projectOverview, requirements }) => {
    setRequirementsResult({
      projectOverview,
      requirements,
      createdAt: new Date().toISOString(),
    });
    setAmbiguityResult(null);
    setScopeResult(null);
    setTechnologyResult(null);
  }, []);

  const clearRequirementsResult = useCallback(() => {
    setRequirementsResult(null);
    setAmbiguityResult(null);
    setScopeResult(null);
    setTechnologyResult(null);
  }, []);

  const saveAmbiguityResult = useCallback(({ ambiguityAnalysis, projectName }) => {
    setAmbiguityResult({
      ambiguityAnalysis,
      projectName: typeof projectName === 'string' ? projectName.trim() : '',
      createdAt: new Date().toISOString(),
    });
    setScopeResult(null);
    setTechnologyResult(null);
  }, []);

  const clearAmbiguityResult = useCallback(() => {
    setAmbiguityResult(null);
    setScopeResult(null);
    setTechnologyResult(null);
  }, []);

  const saveScopeResult = useCallback(({ scopeAnalysis, projectName }) => {
    setScopeResult({
      scopeAnalysis,
      projectName: typeof projectName === 'string' ? projectName.trim() : '',
      createdAt: new Date().toISOString(),
    });
    setTechnologyResult(null);
  }, []);

  const clearScopeResult = useCallback(() => {
    setScopeResult(null);
    setTechnologyResult(null);
  }, []);

  const saveTechnologyResult = useCallback(({ technologyAnalysis, projectName }) => {
    setTechnologyResult({
      technologyAnalysis,
      projectName: typeof projectName === 'string' ? projectName.trim() : '',
      createdAt: new Date().toISOString(),
    });
  }, []);

  const clearTechnologyResult = useCallback(() => {
    setTechnologyResult(null);
  }, []);

  const value = useMemo(
    () => ({
      sessionResult,
      requirementsResult,
      ambiguityResult,
      scopeResult,
      technologyResult,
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
    }),
    [
      sessionResult,
      requirementsResult,
      ambiguityResult,
      scopeResult,
      technologyResult,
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
