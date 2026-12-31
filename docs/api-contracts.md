# BriefReady 2.0 API Contracts

This document defines the standard HTTP API contract introduced in Phase 1. All future endpoints must follow these conventions.

## Base URL

- **Local development (via Vite proxy):** `/api` (proxied to `http://127.0.0.1:8787`)
- **Local Worker direct:** `http://127.0.0.1:8787/api`
- **Production:** Configured Cloudflare Worker domain via `VITE_API_BASE_URL`

## Standard Response Envelopes

Every JSON response includes `success` and `meta`.

### Success Response

```json
{
  "success": true,
  "data": {},
  "meta": {
    "requestId": "550e8400-e29b-41d4-a716-446655440000",
    "durationMs": 0.42
  }
}
```

### Error Response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request"
  },
  "meta": {
    "requestId": "550e8400-e29b-41d4-a716-446655440000",
    "durationMs": 0.31
  }
}
```

In non-production environments, `error.details` may be included when supplied by an `AppError`. Production responses never expose stack traces or internal diagnostic details.

## Headers

- Every response includes `X-Request-Id` matching `meta.requestId`.
- Dynamic JSON responses include `Content-Type: application/json; charset=utf-8`, `X-Content-Type-Options: nosniff`, and `Cache-Control: no-store`.
- Clients may send an optional `X-Request-Id` matching `/^[a-zA-Z0-9._-]{1,128}$/`; invalid values are replaced with a newly generated UUID.
- `405 Method Not Allowed` responses include an `Allow` header.
- Future JSON `POST` endpoints must send `Content-Type: application/json` and stay within `MAX_REQUEST_BODY_BYTES` (default `1048576` bytes / 1 MiB).

## Standard Error Codes

| Code | HTTP Status | Meaning |
| --- | --- | --- |
| `VALIDATION_ERROR` | `400` | Input failed schema or semantic validation |
| `INVALID_JSON` | `400` | Empty or malformed JSON request body |
| `NOT_FOUND` | `404` | Endpoint path does not exist |
| `METHOD_NOT_ALLOWED` | `405` | HTTP method not supported for the route |
| `PAYLOAD_TOO_LARGE` | `413` | Request body exceeds configured byte limit |
| `UNSUPPORTED_MEDIA_TYPE` | `415` | Expected `application/json` Content-Type |
| `CONFIGURATION_ERROR` | `500` | Required server environment variable or secret missing |
| `INTERNAL_ERROR` | `500` | Unhandled server error |
| `NOT_IMPLEMENTED` | `501` | Endpoint or capability reserved for a later phase |

## Implemented Endpoints (Phase 1)

### `GET /api/health`

Reports whether the backend Worker is operational without exposing secrets or sensitive configuration.

**Response `200 OK`:**

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "service": "briefready-api",
    "version": "0.1.0",
    "environment": "development",
    "timestamp": "2026-12-31T09:45:00.000Z",
    "config": {
      "aiConfigured": false,
      "aiModelConfigured": false
    }
  },
  "meta": {
    "requestId": "550e8400-e29b-41d4-a716-446655440000",
    "durationMs": 0.25
  }
}
```

**Notes:**

- `config.aiConfigured` and `config.aiModelConfigured` are strictly booleans indicating whether `GEMINI_API_KEY` and `GEMINI_MODEL` are non-empty. Secret values and model strings are never returned.
- Other methods (e.g., `POST /api/health`) return `405 METHOD_NOT_ALLOWED` with `Allow: GET`.

## Guidelines for Future Endpoints

1. Parse JSON request bodies via `readJsonWithLimit(request, config.maxRequestBodyBytes)`.
2. Validate request payloads and AI outputs against pre-compiled JSON Schemas.
3. Return compact, purpose-built payloads — avoid echoing large raw inputs unnecessarily.
4. Use `successResponse()` and throw `AppError` for predictable failures so `handleError()` formats all errors uniformly.
5. Register routes explicitly in `backend/src/routes/index.js`.
6. Never expose API keys, raw provider error bodies containing credentials, or stack traces.
