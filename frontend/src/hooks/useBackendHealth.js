import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchHealth } from '../services/apiClient.js';

const INITIAL_STATE = {
  status: 'idle',
  data: null,
  meta: null,
  clientDurationMs: null,
  error: null,
};

export function useBackendHealth() {
  const [state, setState] = useState(INITIAL_STATE);
  const activeControllerRef = useRef(null);

  const checkHealth = useCallback(async () => {
    if (activeControllerRef.current) {
      activeControllerRef.current.abort();
    }

    const controller = new AbortController();
    activeControllerRef.current = controller;
    setState((prev) => ({ ...prev, status: 'loading', error: null }));

    try {
      const result = await fetchHealth(controller.signal);
      if (activeControllerRef.current === controller) {
        setState({
          status: 'ok',
          data: result.data,
          meta: result.meta,
          clientDurationMs: result.clientDurationMs,
          error: null,
        });
      }
    } catch (error) {
      if (error?.name === 'AbortError') {
        return;
      }
      if (activeControllerRef.current === controller) {
        setState({
          status: 'error',
          data: null,
          meta: null,
          clientDurationMs: null,
          error: {
            code: error.code || 'UNKNOWN_ERROR',
            message: error.message || 'Health check failed.',
            status: error.status || 0,
          },
        });
      }
    }
  }, []);

  useEffect(() => {
    checkHealth();
    return () => {
      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
      }
    };
  }, [checkHealth]);

  return { ...state, checkHealth };
}
