/**
 * Normalised runtime configuration sourced from Vite build-time env vars.
 * Never store secrets or API keys in VITE_* variables.
 */
export const config = Object.freeze({
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, ''),
  requestTimeoutMs: 10000,
});
