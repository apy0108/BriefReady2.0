import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ClassificationContext = createContext(null);

/**
 * Holds classification, requirement analysis, and ambiguity analysis results purely in memory
 * for the current SPA session (no localStorage/sessionStorage, no database).
 *
 * - Survives navigation between /workspace, /workspace/classification, /workspace/requirements,
 *   and /workspace/ambiguities with zero duplicate Gemini API calls.
 * - Clears automatically on page refresh or direct URL access.
 * - Clears downstream results whenever an upstream analysis runs again.
 */
export function ClassificationProvider({ children }) {
  const [sessionResult, setSessionResult] = useState(null);
  const [requirementsResult, setRequirementsResult] = useState(null);
  const [ambiguityResult, setAmbiguityResult] = useState(null);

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
    },
    []
  );

  const clearClassificationResult = useCallback(() => {
    setSessionResult(null);
    setRequirementsResult(null);
    setAmbiguityResult(null);
  }, []);

  const saveRequirementsResult = useCallback(({ projectOverview, requirements }) => {
    setRequirementsResult({
      projectOverview,
      requirements,
      createdAt: new Date().toISOString(),
    });
    setAmbiguityResult(null);
  }, []);

  const clearRequirementsResult = useCallback(() => {
    setRequirementsResult(null);
    setAmbiguityResult(null);
  }, []);

  const saveAmbiguityResult = useCallback(({ ambiguityAnalysis, projectName }) => {
    setAmbiguityResult({
      ambiguityAnalysis,
      projectName: typeof projectName === 'string' ? projectName.trim() : '',
      createdAt: new Date().toISOString(),
    });
  }, []);

  const clearAmbiguityResult = useCallback(() => {
    setAmbiguityResult(null);
  }, []);

  const value = useMemo(
    () => ({
      sessionResult,
      requirementsResult,
      ambiguityResult,
      saveClassificationResult,
      clearClassificationResult,
      saveRequirementsResult,
      clearRequirementsResult,
      saveAmbiguityResult,
      clearAmbiguityResult,
    }),
    [
      sessionResult,
      requirementsResult,
      ambiguityResult,
      saveClassificationResult,
      clearClassificationResult,
      saveRequirementsResult,
      clearRequirementsResult,
      saveAmbiguityResult,
      clearAmbiguityResult,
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
