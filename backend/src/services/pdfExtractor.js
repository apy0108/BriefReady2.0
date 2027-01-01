import { extractText, getDocumentProxy, getMeta } from 'unpdf';
import { AppError, ErrorCodes } from '../utils/errors.js';

const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const MIN_MEANINGFUL_TEXT_CHARS = 20;

export const EXTRACTION_STATUSES = Object.freeze([
  'success',
  'partial',
  'no_extractable_text',
  'password_protected',
  'invalid_pdf',
  'extraction_failed',
]);

/**
 * Checks whether the byte buffer begins with the standard `%PDF-` magic header.
 */
export function hasPdfSignature(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < PDF_SIGNATURE.length) {
    return false;
  }
  for (let i = 0; i < PDF_SIGNATURE.length; i += 1) {
    if (bytes[i] !== PDF_SIGNATURE[i]) {
      return false;
    }
  }
  return true;
}

/**
 * Sanitises a supplied filename for safe JSON display without path components.
 */
export function sanitizeFileName(rawName) {
  const base = typeof rawName === 'string' ? rawName.split(/[\\/]/).pop() || '' : '';
  let cleaned = '';
  for (let i = 0; i < base.length; i += 1) {
    const code = base.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      cleaned += base[i];
    }
  }
  return cleaned.trim().slice(0, 180) || 'document.pdf';
}

/**
 * Validates file type, extension, MIME, size, and PDF magic header before parsing.
 */
export function validatePdfUpload({ fileName, mimeType, bytes, maxPdfBytes }) {
  const safeName = sanitizeFileName(fileName);
  const normalizedMime = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : '';
  const hasPdfExt = safeName.toLowerCase().endsWith('.pdf');

  if (normalizedMime && normalizedMime !== 'application/pdf') {
    throw new AppError(
      ErrorCodes.UNSUPPORTED_MEDIA_TYPE,
      'Only PDF files (application/pdf) are accepted.',
      415
    );
  }

  if (fileName && !hasPdfExt) {
    throw new AppError(
      ErrorCodes.UNSUPPORTED_MEDIA_TYPE,
      'Only files with the .pdf extension are accepted.',
      415
    );
  }

  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
    throw new AppError(ErrorCodes.INVALID_PDF, 'Uploaded PDF file is empty.', 400);
  }

  if (bytes.byteLength > maxPdfBytes) {
    const maxMb = Math.round(maxPdfBytes / (1024 * 1024));
    throw new AppError(
      ErrorCodes.PAYLOAD_TOO_LARGE,
      `PDF file exceeds the ${maxMb} MB size limit.`,
      413
    );
  }

  if (!hasPdfSignature(bytes)) {
    throw new AppError(
      ErrorCodes.INVALID_PDF,
      'File does not have a valid PDF signature (%PDF- header). Upload a genuine PDF document.',
      400
    );
  }

  return { fileName: safeName, mimeType: 'application/pdf' };
}

function cleanMetaValue(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  return trimmed ? trimmed.slice(0, 300) : null;
}

function normalisePageText(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function isPasswordError(err) {
  const name = String(err?.name || '');
  const msg = String(err?.message || '').toLowerCase();
  return name === 'PasswordException' || msg.includes('password') || msg.includes('encrypted');
}

function isCorruptPdfError(err) {
  const name = String(err?.name || '');
  const msg = String(err?.message || '').toLowerCase();
  return (
    name === 'InvalidPDFException' ||
    name === 'FormatError' ||
    name === 'MissingPDFException' ||
    msg.includes('invalid pdf') ||
    msg.includes('bad xref') ||
    msg.includes('unexpected eof') ||
    msg.includes('stream ended unexpectedly') ||
    msg.includes('corrupt')
  );
}

/**
 * Extracts page-level text and metadata from a validated PDF using unpdf (Cloudflare Workers compatible).
 * Always destroys pdf.js loading resources and never fabricates content for scanned/image-only PDFs.
 */
export async function extractPdfDocument({
  bytes,
  fileName,
  mimeType,
  maxPdfBytes = 10 * 1024 * 1024,
  maxPages = 100,
  maxTextChars = 120000,
  timeoutMs = 15000,
}) {
  const { fileName: safeName } = validatePdfUpload({ fileName, mimeType, bytes, maxPdfBytes });

  const startMs = performance.now();
  let pdf = null;
  let timer = null;

  const runExtraction = async () => {
    pdf = await getDocumentProxy(new Uint8Array(bytes));
    const totalPages = Number(pdf.numPages || 0);

    if (totalPages <= 0) {
      throw new AppError(ErrorCodes.INVALID_PDF, 'PDF document contains zero readable pages.', 400);
    }

    const warnings = [];
    let metadata = {
      title: null,
      author: null,
      subject: null,
      creator: null,
      producer: null,
      creationDate: null,
    };

    try {
      const metaResult = await getMeta(pdf);
      const info = metaResult?.info || {};
      metadata = {
        title: cleanMetaValue(info.Title),
        author: cleanMetaValue(info.Author),
        subject: cleanMetaValue(info.Subject),
        creator: cleanMetaValue(info.Creator),
        producer: cleanMetaValue(info.Producer),
        creationDate: cleanMetaValue(info.CreationDate),
      };
    } catch {
      // Metadata is optional; continue extracting page text.
    }

    const pagesToRead = Math.min(totalPages, maxPages);
    let truncated = totalPages > maxPages;
    if (totalPages > maxPages) {
      warnings.push(
        `Document has ${totalPages} pages; text extraction was capped at the first ${maxPages} pages.`
      );
    }

    let rawPageTexts = [];
    let partialExtractionError = false;
    try {
      const result = await extractText(pdf, { mergePages: false });
      rawPageTexts = Array.isArray(result?.text) ? result.text : [];
    } catch {
      // Fall back to per-page extraction so partial readable pages are still preserved honestly.
      partialExtractionError = true;
      for (let pageNum = 1; pageNum <= pagesToRead; pageNum += 1) {
        try {
          const page = await pdf.getPage(pageNum);
          const content = await page.getTextContent();
          const joined = (content.items || [])
            .map((item) => (typeof item?.str === 'string' ? item.str : ''))
            .join(' ');
          rawPageTexts.push(joined);
        } catch {
          rawPageTexts.push('');
          warnings.push(`Could not extract text from page ${pageNum}.`);
        }
      }
    }

    const pages = [];
    let totalExtractedChars = 0;
    let totalNonWhitespaceChars = 0;
    let emptyPageCount = 0;

    for (let i = 0; i < pagesToRead; i += 1) {
      let text = normalisePageText(rawPageTexts[i] || '');
      if (totalExtractedChars + text.length > maxTextChars) {
        const remaining = Math.max(0, maxTextChars - totalExtractedChars);
        text = text.slice(0, remaining).trim();
        truncated = true;
        if (!warnings.some((w) => w.includes('character limit'))) {
          warnings.push(
            `Extracted text exceeded the ${maxTextChars.toLocaleString()}-character limit and was truncated.`
          );
        }
      }

      const nonWs = text.replace(/\s+/g, '').length;
      if (nonWs === 0) emptyPageCount += 1;
      totalExtractedChars += text.length;
      totalNonWhitespaceChars += nonWs;

      pages.push({
        pageNumber: i + 1,
        text,
        charCount: text.length,
        hasText: nonWs > 0,
      });

      if (truncated && totalExtractedChars >= maxTextChars) {
        break;
      }
    }

    const extractedText = pages
      .filter((p) => p.hasText)
      .map((p) => `[Page ${p.pageNumber}]\n${p.text}`)
      .join('\n\n');

    let extractionStatus = 'success';
    let requiresOcr = false;

    if (totalNonWhitespaceChars === 0) {
      extractionStatus = 'no_extractable_text';
      requiresOcr = true;
      warnings.push(
        'No selectable text was found in this PDF. It appears to contain scanned images and requires OCR, which is not yet supported in Phase 11.'
      );
    } else if (
      truncated ||
      partialExtractionError ||
      totalNonWhitespaceChars < MIN_MEANINGFUL_TEXT_CHARS
    ) {
      extractionStatus = 'partial';
      if (totalNonWhitespaceChars < MIN_MEANINGFUL_TEXT_CHARS) {
        warnings.push(
          'Very little selectable text was found in this PDF. Some content may be embedded as images and require OCR.'
        );
      }
    } else if (emptyPageCount > 0 && pages.length > 1) {
      warnings.push(`${emptyPageCount} of ${pages.length} page(s) contained no extractable text.`);
    }

    return {
      fileName: safeName,
      fileSize: bytes.byteLength,
      mimeType: 'application/pdf',
      pageCount: totalPages,
      pagesProcessed: pages.length,
      extractionStatus,
      requiresOcr,
      truncated,
      charCount: totalExtractedChars,
      extractedText,
      pages,
      metadata,
      warnings,
      extractionDurationMs: Math.round((performance.now() - startMs) * 100) / 100,
    };
  };

  try {
    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(
          new AppError(
            ErrorCodes.PDF_EXTRACTION_FAILED,
            'PDF text extraction timed out. Try a smaller or simpler PDF document.',
            504
          )
        );
      }, timeoutMs);
    });

    return await Promise.race([runExtraction(), timeoutPromise]);
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    if (isPasswordError(err)) {
      throw new AppError(
        ErrorCodes.PASSWORD_PROTECTED_PDF,
        'This PDF is password-protected. Please unlock or export an unprotected copy and upload it again.',
        422
      );
    }
    if (isCorruptPdfError(err)) {
      throw new AppError(
        ErrorCodes.INVALID_PDF,
        'The uploaded PDF appears to be corrupted or invalid and could not be parsed.',
        400
      );
    }
    throw new AppError(
      ErrorCodes.PDF_EXTRACTION_FAILED,
      'Failed to extract text from the uploaded PDF document.',
      502
    );
  } finally {
    if (timer) clearTimeout(timer);
    if (pdf?.loadingTask?.destroy) {
      try {
        await pdf.loadingTask.destroy();
      } catch {
        // Ignore cleanup errors.
      }
    }
  }
}
