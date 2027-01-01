/**
 * Source provenance helpers for Phase 11 manual text + PDF document input.
 * Keeps manual descriptions and extracted PDF pages distinguishable and
 * surfaces obvious contradictions instead of silently choosing one source.
 */

const MAX_ANALYSIS_DESCRIPTION_CHARS = 12000;

const CONFLICT_RULES = [
  {
    id: 'payment-scope',
    label: 'Payment requirement conflict',
    aRegex: /\b(no payment|without payment|cash only|no online payment|offline payment only)\b/i,
    bRegex:
      /\b(online payment|payment gateway|card payment|stripe|razorpay|paypal|upi checkout)\b/i,
    message:
      'One source indicates no online payments while the other mentions online payment functionality.',
  },
  {
    id: 'offline-vs-cloud',
    label: 'Offline vs cloud storage conflict',
    aRegex: /\b(offline[- ]only|no backend|local[- ]only|without internet|no cloud)\b/i,
    bRegex: /\b(cloud sync|multi[- ]device sync|real[- ]time sync|remote server|cloud database)\b/i,
    message:
      'One source specifies offline/local-only operation while the other mentions cloud/server sync.',
  },
  {
    id: 'platform-android-ios',
    label: 'Platform scope conflict',
    aRegex: /\bandroid[- ]only\b/i,
    bRegex: /\bios\b|\biphone\b|\bipad\b/i,
    message: 'One source specifies Android-only while the other mentions iOS support.',
  },
  {
    id: 'static-vs-dynamic',
    label: 'Static vs database/backend conflict',
    aRegex: /\b(static website|static site only|no database|no backend)\b/i,
    bRegex: /\b(user accounts?|login|authentication|database|admin dashboard|order management)\b/i,
    message:
      'One source specifies a static site without a backend/database while the other mentions dynamic features.',
  },
];

/**
 * Checks for explicit high-signal contradictions between manual description and PDF text.
 * Never picks a winner — returns both signals so users can clarify before acting.
 */
export function detectSourceConflicts(manualText = '', pdfText = '') {
  const manual = String(manualText || '').trim();
  const pdf = String(pdfText || '').trim();
  if (!manual || !pdf) return [];

  const conflicts = [];
  for (const rule of CONFLICT_RULES) {
    const manualHasA = rule.aRegex.test(manual);
    const manualHasB = rule.bRegex.test(manual);
    const pdfHasA = rule.aRegex.test(pdf);
    const pdfHasB = rule.bRegex.test(pdf);

    if ((manualHasA && pdfHasB) || (manualHasB && pdfHasA)) {
      conflicts.push({
        id: rule.id,
        label: rule.label,
        message: rule.message,
        manualSignal: manualHasA ? manual.match(rule.aRegex)?.[0] : manual.match(rule.bRegex)?.[0],
        pdfSignal: pdfHasA ? pdf.match(rule.aRegex)?.[0] : pdf.match(rule.bRegex)?.[0],
      });
    }
  }
  return conflicts;
}

/**
 * Builds the project description string and provenance record for downstream analysis.
 * Supports:
 * - text_only: manual description only
 * - pdf_only: extracted PDF text (with [Page N] markers)
 * - text_and_pdf: clearly labeled sections preserving both sources + any detected conflicts
 */
export function buildProjectSourcePayload({ manualDescription = '', documentResult = null }) {
  const manual = String(manualDescription || '').trim();
  const pdfText = String(documentResult?.extractedText || '').trim();
  const hasManual = manual.length > 0;
  const hasPdfText =
    Boolean(documentResult) &&
    pdfText.length > 0 &&
    (documentResult.extractionStatus === 'success' ||
      documentResult.extractionStatus === 'partial');

  if (hasManual && hasPdfText) {
    const conflicts = detectSourceConflicts(manual, pdfText);
    const header = `Manual Project Description:\n${manual}\n\nUploaded PDF Document (${documentResult.fileName}, ${documentResult.pageCount} page${documentResult.pageCount === 1 ? '' : 's'}):\n`;
    const conflictNote =
      conflicts.length > 0
        ? `\n\nDetected Source Conflicts (preserve both until clarified):\n${conflicts.map((c) => `- ${c.label}: ${c.message}`).join('\n')}`
        : '';
    const remainingForPdf = Math.max(
      200,
      MAX_ANALYSIS_DESCRIPTION_CHARS - header.length - conflictNote.length
    );
    const pdfSlice =
      pdfText.length > remainingForPdf ? `${pdfText.slice(0, remainingForPdf)}…` : pdfText;

    return {
      mode: 'text_and_pdf',
      effectiveDescription: `${header}${pdfSlice}${conflictNote}`.slice(
        0,
        MAX_ANALYSIS_DESCRIPTION_CHARS
      ),
      provenance: {
        mode: 'text_and_pdf',
        sources: ['manual_description', 'uploaded_pdf'],
        fileName: documentResult.fileName,
        pageCount: documentResult.pageCount,
        extractionStatus: documentResult.extractionStatus,
        conflicts,
        truncatedForAnalysis: pdfText.length > remainingForPdf,
      },
    };
  }

  if (hasPdfText) {
    const header = `Uploaded PDF Document (${documentResult.fileName}, ${documentResult.pageCount} page${documentResult.pageCount === 1 ? '' : 's'}):\n`;
    const remaining = Math.max(200, MAX_ANALYSIS_DESCRIPTION_CHARS - header.length);
    const pdfSlice = pdfText.length > remaining ? `${pdfText.slice(0, remaining)}…` : pdfText;
    return {
      mode: 'pdf_only',
      effectiveDescription: `${header}${pdfSlice}`.slice(0, MAX_ANALYSIS_DESCRIPTION_CHARS),
      provenance: {
        mode: 'pdf_only',
        sources: ['uploaded_pdf'],
        fileName: documentResult.fileName,
        pageCount: documentResult.pageCount,
        extractionStatus: documentResult.extractionStatus,
        conflicts: [],
        truncatedForAnalysis: pdfText.length > remaining,
      },
    };
  }

  return {
    mode: 'text_only',
    effectiveDescription: manual,
    provenance: {
      mode: 'text_only',
      sources: ['manual_description'],
      fileName: null,
      pageCount: 0,
      extractionStatus: null,
      conflicts: [],
      truncatedForAnalysis: false,
    },
  };
}
