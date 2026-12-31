import { AppError, ErrorCodes } from '../utils/errors.js';

const DEFAULT_MAX_BODY_BYTES = 1024 * 1024; // 1 MiB
const VALID_ENVIRONMENTS = new Set(['development', 'staging', 'production', 'test']);

function parsePositiveInt(rawValue, fallback) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return fallback;
  }
  const parsed = Number.parseInt(String(rawValue), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

function parseOriginList(rawValue) {
  if (!rawValue || typeof rawValue !== 'string') {
    return [];
  }
  return rawValue
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/**
 * Validates and normalises Worker environment bindings without exposing secrets.
 * Phase 1 allows GEMINI_API_KEY and GEMINI_MODEL to remain unset; AI endpoints
 * must call getGeminiConfig(env) to fail fast when AI configuration is missing.
 */
export function getRuntimeConfig(env = {}) {
  const rawEnv = typeof env.APP_ENV === 'string' ? env.APP_ENV.trim().toLowerCase() : 'development';
  const appEnv = VALID_ENVIRONMENTS.has(rawEnv) ? rawEnv : 'development';
  const version =
    typeof env.APP_VERSION === 'string' && env.APP_VERSION.trim()
      ? env.APP_VERSION.trim()
      : '0.1.0';

  return Object.freeze({
    appEnv,
    version,
    allowedOrigins: parseOriginList(env.ALLOWED_ORIGINS),
    maxRequestBodyBytes: parsePositiveInt(env.MAX_REQUEST_BODY_BYTES, DEFAULT_MAX_BODY_BYTES),
    geminiConfigured: Boolean(typeof env.GEMINI_API_KEY === 'string' && env.GEMINI_API_KEY.trim()),
    geminiModelConfigured: Boolean(typeof env.GEMINI_MODEL === 'string' && env.GEMINI_MODEL.trim()),
  });
}

/**
 * Validates Gemini credentials strictly at the AI boundary (for Phase 3+).
 * Never hardcodes a model name and never returns secret values in public responses.
 */
export function getGeminiConfig(env = {}) {
  const apiKey = typeof env.GEMINI_API_KEY === 'string' ? env.GEMINI_API_KEY.trim() : '';
  const model = typeof env.GEMINI_MODEL === 'string' ? env.GEMINI_MODEL.trim() : '';

  if (!apiKey || !model) {
    throw new AppError(
      ErrorCodes.CONFIGURATION_ERROR,
      'Gemini API configuration is incomplete. Set GEMINI_API_KEY and GEMINI_MODEL.',
      500
    );
  }

  return Object.freeze({ apiKey, model });
}
