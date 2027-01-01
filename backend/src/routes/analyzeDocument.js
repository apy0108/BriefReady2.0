import { extractPdfDocument } from '../services/pdfExtractor.js';
import { AppError, ErrorCodes } from '../utils/errors.js';
import { successResponse } from '../utils/response.js';

const MULTIPART_OVERHEAD_BYTES = 64 * 1024; // 64 KiB boundary/header headroom

async function readBinaryWithLimit(request, maxBytes) {
  if (!request.body) {
    throw new AppError(ErrorCodes.INVALID_PDF, 'Uploaded PDF file is empty.', 400);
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
      const maxMb = Math.round(maxBytes / (1024 * 1024));
      throw new AppError(
        ErrorCodes.PAYLOAD_TOO_LARGE,
        `PDF file exceeds the ${maxMb} MB size limit.`,
        413
      );
    }
    chunks.push(value);
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

/**
 * POST /api/analyze-document
 * Accepts multipart/form-data (field "file") or raw application/pdf bytes,
 * validates signature/MIME/size, and returns structured page-level extracted text.
 * Never logs document text contents or secrets.
 */
export async function handleAnalyzeDocument(request, context, config, corsHeaders) {
  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  const isMultipart = contentType.includes('multipart/form-data');
  const isRawPdf = contentType.includes('application/pdf');

  if (!isMultipart && !isRawPdf) {
    throw new AppError(
      ErrorCodes.UNSUPPORTED_MEDIA_TYPE,
      'Upload a PDF via multipart/form-data (field "file") or application/pdf.',
      415
    );
  }

  const declaredLength = request.headers.get('content-length');
  if (declaredLength !== null) {
    const parsedLength = Number.parseInt(declaredLength, 10);
    const maxRequestBytes = config.maxPdfBytes + (isMultipart ? MULTIPART_OVERHEAD_BYTES : 0);
    if (Number.isFinite(parsedLength) && parsedLength > maxRequestBytes) {
      const maxMb = Math.round(config.maxPdfBytes / (1024 * 1024));
      throw new AppError(
        ErrorCodes.PAYLOAD_TOO_LARGE,
        `PDF file exceeds the ${maxMb} MB size limit.`,
        413
      );
    }
  }

  let fileName = 'document.pdf';
  let mimeType = 'application/pdf';
  let bytes;

  if (isMultipart) {
    let formData;
    try {
      formData = await request.formData();
    } catch {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        'Could not parse multipart upload payload.',
        400
      );
    }
    const file = formData.get('file');
    if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        'Attach a PDF file under the "file" form field.',
        400
      );
    }
    fileName = file.name || 'document.pdf';
    mimeType = file.type || '';
    const buf = await file.arrayBuffer();
    bytes = new Uint8Array(buf);
  } else {
    fileName = request.headers.get('x-file-name') || 'document.pdf';
    mimeType = 'application/pdf';
    bytes = await readBinaryWithLimit(request, config.maxPdfBytes);
  }

  context.logger.info('document.extraction_started', {
    fileSize: bytes.byteLength,
    isMultipart,
  });

  const document = await extractPdfDocument({
    bytes,
    fileName,
    mimeType,
    maxPdfBytes: config.maxPdfBytes,
    maxPages: config.maxPdfPages,
    maxTextChars: config.maxExtractedTextChars,
    timeoutMs: config.pdfExtractTimeoutMs,
  });

  context.logger.info('document.extraction_completed', {
    fileSize: document.fileSize,
    pageCount: document.pageCount,
    pagesProcessed: document.pagesProcessed,
    extractionStatus: document.extractionStatus,
    charCount: document.charCount,
    extractionDurationMs: document.extractionDurationMs,
  });

  return successResponse({ document }, context, {
    status: 200,
    headers: {
      ...corsHeaders,
      'X-Request-Id': context.requestId,
    },
  });
}
