import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ClassificationContext = createContext(null);

/**
 * Holds the latest classification response purely in memory for the current SPA session.
 * - Survives navigation from /workspace to /workspace/classification with zero extra API calls.
 * - Clears automatically on page refresh or direct URL entry (no localStorage/sessionStorage).
 * - Cleared immediately when starting a new classification so stale results are never shown.
 */
export function ClassificationProvider({ children }) {
  const [sessionResult, setSessionResult] = useState(null);

  const saveClassificationResult = useCallback(({ classification, projectName }) => {
    setSessionResult({
      classification,
      projectName: typeof projectName === 'string' ? projectName.trim() : '',
      createdAt: new Date().toISOString(),
    });
  }, []);

  const clearClassificationResult = useCallback(() => {
    setSessionResult(null);
  }, []);

  const value = useMemo(
    () => ({
      sessionResult,
      saveClassificationResult,
      clearClassificationResult,
    }),
    [sessionResult, saveClassificationResult, clearClassificationResult]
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
