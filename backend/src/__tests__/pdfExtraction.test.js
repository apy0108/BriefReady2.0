import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../index.js';
import {
  extractPdfDocument,
  hasPdfSignature,
  validatePdfUpload,
} from '../services/pdfExtractor.js';

function escapePdfString(text) {
  return String(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/**
 * Generates a genuine ISO 32000 PDF 1.4 binary buffer with accurate xref offsets
 * for end-to-end testing with unpdf (zero mocks).
 */
function buildRealPdf({
  pages = ['Hello BriefReady PDF.'],
  title = null,
  author = null,
  encrypt = false,
} = {}) {
  const enc = new TextEncoder();
  const parts = [];
  const offsets = [0]; // index 0 unused
  let cursor = 0;

  const push = (str) => {
    const bytes = enc.encode(str);
    parts.push(bytes);
    cursor += bytes.byteLength;
  };

  const addObj = (id, body) => {
    offsets[id] = cursor;
    push(`${id} 0 obj\n${body}\nendobj\n`);
  };

  push('%PDF-1.4\n');

  const pageIds = [];
  const contentIds = [];
  let nextId = 3;

  // 1 = Catalog, 2 = Pages, 3 = Helvetica font
  const fontId = nextId++;
  for (let i = 0; i < pages.length; i += 1) {
    pageIds.push(nextId++);
    contentIds.push(nextId++);
  }
  const infoId = title || author ? nextId++ : null;
  const encryptId = encrypt ? nextId++ : null;

  addObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  addObj(
    2,
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`
  );
  addObj(fontId, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');

  for (let i = 0; i < pages.length; i += 1) {
    const text = pages[i];
    const streamContent = text ? `BT /F1 12 Tf 72 720 Td (${escapePdfString(text)}) Tj ET` : '';
    const streamBytes = enc.encode(streamContent);
    addObj(
      pageIds[i],
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentIds[i]} 0 R >>`
    );
    addObj(
      contentIds[i],
      `<< /Length ${streamBytes.byteLength} >>\nstream\n${streamContent}\nendstream`
    );
  }

  if (infoId) {
    const entries = [];
    if (title) entries.push(`/Title (${escapePdfString(title)})`);
    if (author) entries.push(`/Author (${escapePdfString(author)})`);
    addObj(infoId, `<< ${entries.join(' ')} >>`);
  }

  if (encryptId) {
    addObj(
      encryptId,
      '<< /Filter /Standard /V 1 /R 2 /O (01234567890123456789012345678901) /U (01234567890123456789012345678901) /P -4 >>'
    );
  }

  const totalObjs = nextId;
  const xrefStart = cursor;
  push(`xref\n0 ${totalObjs}\n`);
  push('0000000000 65535 f \n');
  for (let id = 1; id < totalObjs; id += 1) {
    const off = String(offsets[id] || 0).padStart(10, '0');
    push(`${off} 00000 n \n`);
  }

  const trailerParts = [`/Size ${totalObjs}`, '/Root 1 0 R'];
  if (infoId) trailerParts.push(`/Info ${infoId} 0 R`);
  if (encryptId) trailerParts.push(`/Encrypt ${encryptId} 0 R`);

  push(`trailer\n<< ${trailerParts.join(' ')} >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const out = new Uint8Array(cursor);
  let pos = 0;
  for (const chunk of parts) {
    out.set(chunk, pos);
    pos += chunk.byteLength;
  }
  return out;
}

describe('pdfExtractor validation & genuine extraction', () => {
  it('1. extracts text and metadata from a valid text-based PDF', async () => {
    const bytes = buildRealPdf({
      pages: ['Build a modern cake shop website with catalog browsing and online ordering.'],
      title: 'Cake Shop Brief',
      author: 'Client Team',
    });
    assert.equal(hasPdfSignature(bytes), true);

    const doc = await extractPdfDocument({
      bytes,
      fileName: 'cake-shop-brief.pdf',
      mimeType: 'application/pdf',
    });

    assert.equal(doc.extractionStatus, 'success');
    assert.equal(doc.requiresOcr, false);
    assert.equal(doc.pageCount, 1);
    assert.equal(doc.pages.length, 1);
    assert.equal(doc.pages[0].pageNumber, 1);
    assert.match(doc.pages[0].text, /cake shop website/i);
    assert.equal(doc.metadata.title, 'Cake Shop Brief');
    assert.equal(doc.metadata.author, 'Client Team');
    assert.ok(doc.extractionDurationMs >= 0);
  });

  it('2. extracts multi-page PDF preserving exact page numbers', async () => {
    const bytes = buildRealPdf({
      pages: [
        'Page one covers project overview and main objectives for the web platform.',
        'Page two specifies customer registration, search, and order tracking features.',
        'Page three lists deployment constraints and expected launch considerations.',
      ],
    });

    const doc = await extractPdfDocument({
      bytes,
      fileName: 'multi-page-brief.pdf',
      mimeType: 'application/pdf',
    });

    assert.equal(doc.extractionStatus, 'success');
    assert.equal(doc.pageCount, 3);
    assert.equal(doc.pages.length, 3);
    assert.equal(doc.pages[0].pageNumber, 1);
    assert.equal(doc.pages[1].pageNumber, 2);
    assert.equal(doc.pages[2].pageNumber, 3);
    assert.match(doc.pages[0].text, /Page one/i);
    assert.match(doc.pages[1].text, /Page two/i);
    assert.match(doc.pages[2].text, /Page three/i);
    assert.match(doc.extractedText, /\[Page 1\]/);
    assert.match(doc.extractedText, /\[Page 3\]/);
  });

  it('3. rejects empty PDF buffer', () => {
    assert.throws(
      () =>
        validatePdfUpload({
          fileName: 'empty.pdf',
          mimeType: 'application/pdf',
          bytes: new Uint8Array(0),
          maxPdfBytes: 1024 * 1024,
        }),
      { code: 'INVALID_PDF' }
    );
  });

  it('4. rejects invalid PDF signature even with .pdf extension and MIME', () => {
    const fakePdf = new TextEncoder().encode('This is just plain text pretending to be a PDF.');
    assert.equal(hasPdfSignature(fakePdf), false);
    assert.throws(
      () =>
        validatePdfUpload({
          fileName: 'fake.pdf',
          mimeType: 'application/pdf',
          bytes: fakePdf,
          maxPdfBytes: 1024 * 1024,
        }),
      { code: 'INVALID_PDF' }
    );
  });

  it('5. rejects corrupted PDF with valid header but broken structure', async () => {
    const corrupt = new TextEncoder().encode(
      '%PDF-1.4\n1 0 obj << /Broken true >>\nnot valid xref'
    );
    await assert.rejects(
      () =>
        extractPdfDocument({
          bytes: corrupt,
          fileName: 'corrupt.pdf',
          mimeType: 'application/pdf',
        }),
      { code: 'INVALID_PDF' }
    );
  });

  it('6. handles password-protected PDF with PASSWORD_PROTECTED_PDF', async () => {
    const encrypted = buildRealPdf({
      pages: ['Confidential client brief text.'],
      encrypt: true,
    });
    await assert.rejects(
      () =>
        extractPdfDocument({
          bytes: encrypted,
          fileName: 'protected.pdf',
          mimeType: 'application/pdf',
        }),
      { code: 'PASSWORD_PROTECTED_PDF' }
    );
  });

  it('7. flags PDF with no extractable text as requiring OCR without fabricating content', async () => {
    const blank = buildRealPdf({ pages: [''] });
    const doc = await extractPdfDocument({
      bytes: blank,
      fileName: 'scanned-only.pdf',
      mimeType: 'application/pdf',
    });

    assert.equal(doc.extractionStatus, 'no_extractable_text');
    assert.equal(doc.requiresOcr, true);
    assert.equal(doc.extractedText, '');
    assert.equal(doc.charCount, 0);
    assert.ok(doc.warnings.some((w) => /OCR/i.test(w)));
  });

  it('8. rejects unsupported MIME type and non-.pdf extension', () => {
    const bytes = buildRealPdf({ pages: ['Hello world content text.'] });
    assert.throws(
      () =>
        validatePdfUpload({
          fileName: 'brief.txt',
          mimeType: 'text/plain',
          bytes,
          maxPdfBytes: 1024 * 1024,
        }),
      { code: 'UNSUPPORTED_MEDIA_TYPE' }
    );
    assert.throws(
      () =>
        validatePdfUpload({
          fileName: 'brief.docx',
          mimeType: 'application/pdf',
          bytes,
          maxPdfBytes: 1024 * 1024,
        }),
      { code: 'UNSUPPORTED_MEDIA_TYPE' }
    );
  });

  it('9. rejects file exceeding size limit with PAYLOAD_TOO_LARGE', () => {
    const bytes = buildRealPdf({ pages: ['Oversized test payload text.'] });
    assert.throws(
      () =>
        validatePdfUpload({
          fileName: 'big.pdf',
          mimeType: 'application/pdf',
          bytes,
          maxPdfBytes: 100,
        }),
      { code: 'PAYLOAD_TOO_LARGE' }
    );
  });

  it('10. reports partial extraction when capped by maxPages or maxTextChars', async () => {
    const bytes = buildRealPdf({
      pages: [
        'Page one contains project goals and initial client requirements.',
        'Page two contains detailed user stories and acceptance expectations.',
      ],
    });

    const cappedPages = await extractPdfDocument({
      bytes,
      fileName: 'capped.pdf',
      mimeType: 'application/pdf',
      maxPages: 1,
    });
    assert.equal(cappedPages.extractionStatus, 'partial');
    assert.equal(cappedPages.truncated, true);
    assert.equal(cappedPages.pageCount, 2);
    assert.equal(cappedPages.pagesProcessed, 1);

    const cappedChars = await extractPdfDocument({
      bytes,
      fileName: 'capped-chars.pdf',
      mimeType: 'application/pdf',
      maxTextChars: 35,
    });
    assert.equal(cappedChars.extractionStatus, 'partial');
    assert.equal(cappedChars.truncated, true);
    assert.ok(cappedChars.charCount <= 35);
  });
});

describe('POST /api/analyze-document Worker route', () => {
  it('returns 405 on GET, 415 on JSON, and extracts multipart + raw PDF uploads', async () => {
    const getRes = await worker.fetch(new Request('http://local/api/analyze-document'), {}, {});
    assert.equal(getRes.status, 405);
    assert.equal(getRes.headers.get('Allow'), 'POST');

    const jsonRes = await worker.fetch(
      new Request('http://local/api/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }),
      { APP_ENV: 'test' },
      {}
    );
    assert.equal(jsonRes.status, 415);

    const pdfBytes = buildRealPdf({
      pages: ['Build an Android expense tracker app with monthly budgets and spending reports.'],
    });
    const form = new FormData();
    form.append('file', new File([pdfBytes], 'expense-brief.pdf', { type: 'application/pdf' }));

    const uploadRes = await worker.fetch(
      new Request('http://local/api/analyze-document', {
        method: 'POST',
        body: form,
      }),
      { APP_ENV: 'test' },
      {}
    );
    assert.equal(uploadRes.status, 200);
    const body = await uploadRes.json();
    assert.equal(body.success, true);
    assert.equal(body.data.document.fileName, 'expense-brief.pdf');
    assert.equal(body.data.document.extractionStatus, 'success');
    assert.match(body.data.document.pages[0].text, /expense tracker/i);

    const rawRes = await worker.fetch(
      new Request('http://local/api/analyze-document', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/pdf',
          'X-File-Name': 'raw-upload.pdf',
        },
        body: pdfBytes,
      }),
      { APP_ENV: 'test' },
      {}
    );
    assert.equal(rawRes.status, 200);
    const rawBody = await rawRes.json();
    assert.equal(rawBody.data.document.fileName, 'raw-upload.pdf');
  });
});
