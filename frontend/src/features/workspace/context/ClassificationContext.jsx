import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ClassificationContext = createContext(null);

/**
 * Holds the latest classification and requirement analysis responses purely in memory
 * for the current SPA session (no localStorage/sessionStorage, no database).
 *
 * - Survives navigation between /workspace, /workspace/classification, and /workspace/requirements
 *   with zero extra Gemini API calls.
 * - Clears automatically on page refresh or direct URL access.
 * - Cleared whenever a new classification starts so stale results are never shown.
 */
export function ClassificationProvider({ children }) {
  const [sessionResult, setSessionResult] = useState(null);
  const [requirementsResult, setRequirementsResult] = useState(null);

  const saveClassificationResult = useCallback(
    ({ classification, projectName, projectDescription }) => {
      setSessionResult({
        classification,
        projectName: typeof projectName === 'string' ? projectName.trim() : '',
        projectDescription: typeof projectDescription === 'string' ? projectDescription.trim() : '',
        createdAt: new Date().toISOString(),
      });
      // Always clear prior requirements when a new classification is saved.
      setRequirementsResult(null);
    },
    []
  );

  const clearClassificationResult = useCallback(() => {
    setSessionResult(null);
    setRequirementsResult(null);
  }, []);

  const saveRequirementsResult = useCallback(({ projectOverview, requirements }) => {
    setRequirementsResult({
      projectOverview,
      requirements,
      createdAt: new Date().toISOString(),
    });
  }, []);

  const clearRequirementsResult = useCallback(() => {
    setRequirementsResult(null);
  }, []);

  const value = useMemo(
    () => ({
      sessionResult,
      requirementsResult,
      saveClassificationResult,
      clearClassificationResult,
      saveRequirementsResult,
      clearRequirementsResult,
    }),
    [
      sessionResult,
      requirementsResult,
      saveClassificationResult,
      clearClassificationResult,
      saveRequirementsResult,
      clearRequirementsResult,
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
