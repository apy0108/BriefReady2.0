import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildProjectSourcePayload, detectSourceConflicts } from '../utils/documentProvenance.js';

describe('documentProvenance', () => {
  it('11. preserves text-only workflow compatibility', () => {
    const result = buildProjectSourcePayload({
      manualDescription: 'Create a simple portfolio website with contact info.',
      documentResult: null,
    });
    assert.equal(result.mode, 'text_only');
    assert.equal(
      result.effectiveDescription,
      'Create a simple portfolio website with contact info.'
    );
    assert.deepEqual(result.provenance.sources, ['manual_description']);
    assert.deepEqual(result.provenance.conflicts, []);
  });

  it('12. supports PDF-only workflow without requiring manual text copy', () => {
    const result = buildProjectSourcePayload({
      manualDescription: '',
      documentResult: {
        fileName: 'brief.pdf',
        pageCount: 2,
        extractionStatus: 'success',
        extractedText: '[Page 1]\nOnline learning platform with quizzes.',
      },
    });
    assert.equal(result.mode, 'pdf_only');
    assert.deepEqual(result.provenance.sources, ['uploaded_pdf']);
    assert.match(result.effectiveDescription, /Online learning platform/);
    assert.match(result.effectiveDescription, /\[Page 1\]/);
  });

  it('13. keeps manual text and PDF clearly separated when both are provided', () => {
    const result = buildProjectSourcePayload({
      manualDescription: 'Focus on responsive mobile layout.',
      documentResult: {
        fileName: 'client-spec.pdf',
        pageCount: 3,
        extractionStatus: 'partial',
        extractedText: '[Page 1]\nUsers browse courses and track progress.',
      },
    });
    assert.equal(result.mode, 'text_and_pdf');
    assert.deepEqual(result.provenance.sources, ['manual_description', 'uploaded_pdf']);
    assert.match(result.effectiveDescription, /Manual Project Description:/);
    assert.match(
      result.effectiveDescription,
      /Uploaded PDF Document \(client-spec\.pdf, 3 pages\):/
    );
    assert.equal(result.provenance.conflicts.length, 0);
  });

  it('14. detects and preserves conflicting information between manual text and PDF', () => {
    const conflicts = detectSourceConflicts(
      'Build an Android-only offline-only expense tracker with no payment.',
      'The app must support iOS devices, cloud sync across phones, and online payment gateway.'
    );
    assert.equal(conflicts.length, 3);
    assert.deepEqual(
      conflicts.map((c) => c.id),
      ['payment-scope', 'offline-vs-cloud', 'platform-android-ios']
    );

    const payload = buildProjectSourcePayload({
      manualDescription: 'Build a static website with no database.',
      documentResult: {
        fileName: 'spec.pdf',
        pageCount: 1,
        extractionStatus: 'success',
        extractedText: '[Page 1]\nInclude user accounts and an admin dashboard.',
      },
    });
    assert.equal(payload.provenance.conflicts.length, 1);
    assert.equal(payload.provenance.conflicts[0].id, 'static-vs-dynamic');
    assert.match(payload.effectiveDescription, /Detected Source Conflicts/);
  });
});
