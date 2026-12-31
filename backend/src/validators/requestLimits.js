import { AppError, ErrorCodes } from '../utils/errors.js';

/**
 * Safely reads and parses a JSON request body while enforcing a strict byte limit.
 * Streams chunks to avoid buffering unbounded payloads in Worker memory.
 */
export async function readJsonWithLimit(request, maxBytes) {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new AppError(
      ErrorCodes.UNSUPPORTED_MEDIA_TYPE,
      'Request Content-Type must be application/json.',
      415
    );
  }

  const declaredLength = request.headers.get('content-length');
  if (declaredLength !== null) {
    const parsedLength = Number.parseInt(declaredLength, 10);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      throw new AppError(
        ErrorCodes.PAYLOAD_TOO_LARGE,
        `Request payload exceeds the ${maxBytes}-byte limit.`,
        413
      );
    }
  }

  if (!request.body) {
    throw new AppError(ErrorCodes.INVALID_JSON, 'Request body must contain valid JSON.', 400);
  }

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      throw new AppError(
        ErrorCodes.PAYLOAD_TOO_LARGE,
        `Request payload exceeds the ${maxBytes}-byte limit.`,
        413
      );
    }
    chunks.push(value);
  }

  if (totalBytes === 0) {
    throw new AppError(ErrorCodes.INVALID_JSON, 'Request body cannot be empty.', 400);
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const text = new TextDecoder().decode(combined);
  try {
    return JSON.parse(text);
  } catch {
    throw new AppError(ErrorCodes.INVALID_JSON, 'Request body must contain valid JSON.', 400);
  }
}
