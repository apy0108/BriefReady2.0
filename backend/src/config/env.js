import { AppError, ErrorCodes } from '../utils/errors.js';

const DEFAULT_MAX_BODY_BYTES = 1024 * 1024; // 1 MiB
const DEFAULT_MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MiB
const DEFAULT_MAX_PDF_PAGES = 100;
const DEFAULT_MAX_EXTRACTED_CHARS = 120000;
const DEFAULT_PDF_TIMEOUT_MS = 15000;
const DEFAULT_GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const DEFAULT_GEMINI_TIMEOUT_MS = 20000;
const DEFAULT_GEMINI_TOTAL_TIMEOUT_MS = 50000;
const DEFAULT_GEMINI_MAX_RETRIES = 2;
const VALID_ENVIRONMENTS = new Set(['development', 'staging', 'production', 'test']);

function parsePositiveInt(rawValue, fallback, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return fallback;
  }
  const parsed = Number.parseInt(String(rawValue), 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return fallback;
  }
  return parsed;
}

function parseNonNegativeInt(rawValue, fallback, { max = 5 } = {}) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return fallback;
  }
  const parsed = Number.parseInt(String(rawValue), 10);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > max) {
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
 * Health checks remain operational even when GEMINI_API_KEY is unset; AI endpoints
 * call getGeminiConfig(env) to fail fast with a clear CONFIGURATION_ERROR.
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
    maxPdfBytes: parsePositiveInt(env.MAX_PDF_BYTES, DEFAULT_MAX_PDF_BYTES, {
      min: 1024,
      max: 25 * 1024 * 1024,
    }),
    maxPdfPages: parsePositiveInt(env.MAX_PDF_PAGES, DEFAULT_MAX_PDF_PAGES, {
      min: 1,
      max: 500,
    }),
    maxExtractedTextChars: parsePositiveInt(
      env.MAX_EXTRACTED_TEXT_CHARS,
      DEFAULT_MAX_EXTRACTED_CHARS,
      { min: 1000, max: 500000 }
    ),
    pdfExtractTimeoutMs: parsePositiveInt(env.PDF_EXTRACT_TIMEOUT_MS, DEFAULT_PDF_TIMEOUT_MS, {
      min: 1000,
      max: 60000,
    }),
    geminiConfigured: Boolean(typeof env.GEMINI_API_KEY === 'string' && env.GEMINI_API_KEY.trim()),
    geminiModelConfigured: Boolean(typeof env.GEMINI_MODEL === 'string' && env.GEMINI_MODEL.trim()),
  });
}

/**
 * Validates Gemini provider settings strictly at the AI boundary.
 * Never hardcodes a model name in application logic and never exposes secret values.
 */
export function getGeminiConfig(env = {}) {
  const apiKey = typeof env.GEMINI_API_KEY === 'string' ? env.GEMINI_API_KEY.trim() : '';
  const model = typeof env.GEMINI_MODEL === 'string' ? env.GEMINI_MODEL.trim() : '';

  if (!apiKey) {
    throw new AppError(
      ErrorCodes.CONFIGURATION_ERROR,
      'Gemini API key is not configured on the server. Set GEMINI_API_KEY.',
      500
    );
  }

  if (!model) {
    throw new AppError(
      ErrorCodes.CONFIGURATION_ERROR,
      'Gemini model is not configured on the server. Set GEMINI_MODEL.',
      500
    );
  }

  const rawBaseUrl =
    typeof env.GEMINI_API_BASE_URL === 'string' && env.GEMINI_API_BASE_URL.trim()
      ? env.GEMINI_API_BASE_URL.trim()
      : DEFAULT_GEMINI_BASE_URL;

  let endpointUrl;
  try {
    const parsed = new URL(rawBaseUrl);
    if (parsed.protocol !== 'https:') {
      throw new Error('Must use HTTPS');
    }
    endpointUrl = parsed.toString();
  } catch {
    throw new AppError(
      ErrorCodes.CONFIGURATION_ERROR,
      'GEMINI_API_BASE_URL must be a valid HTTPS URL.',
      500
    );
  }

  return Object.freeze({
    apiKey,
    model,
    endpointUrl,
    timeoutMs: parsePositiveInt(env.GEMINI_TIMEOUT_MS, DEFAULT_GEMINI_TIMEOUT_MS, {
      min: 1000,
      max: 60000,
    }),
    totalTimeoutMs: parsePositiveInt(env.GEMINI_TOTAL_TIMEOUT_MS, DEFAULT_GEMINI_TOTAL_TIMEOUT_MS, {
      min: 5000,
      max: 90000,
    }),
    maxRetries: parseNonNegativeInt(env.GEMINI_MAX_RETRIES, DEFAULT_GEMINI_MAX_RETRIES, {
      max: 3,
    }),
  });
}
