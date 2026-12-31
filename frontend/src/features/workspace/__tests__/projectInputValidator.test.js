import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PROJECT_INPUT_LIMITS,
  validatePdfFile,
  validateProjectDescription,
  validateProjectDomain,
  validateProjectInput,
  validateProjectName,
} from '../utils/projectInputValidator.js';

describe('projectInputValidator', () => {
  it('accepts optional empty project name and domain, rejects oversized values', () => {
    assert.equal(validateProjectName(''), null);
    assert.equal(validateProjectDomain(''), null);
    assert.ok(validateProjectName('a'.repeat(PROJECT_INPUT_LIMITS.maxNameChars + 1)));
    assert.ok(validateProjectDomain('b'.repeat(PROJECT_INPUT_LIMITS.maxDomainChars + 1)));
  });

  it('validates description requirements with and without a PDF', () => {
    assert.ok(validateProjectDescription(''));
    assert.equal(validateProjectDescription('', { hasPdf: true }), null);
    assert.ok(validateProjectDescription('too short'));
    assert.equal(
      validateProjectDescription('Build a web application for booking local tutoring sessions.'),
      null
    );
    assert.ok(validateProjectDescription('x'.repeat(PROJECT_INPUT_LIMITS.maxDescriptionChars + 1)));
  });

  it('validates PDF file type, extension, empty size, and max size', () => {
    assert.equal(validatePdfFile(null), null);
    assert.equal(validatePdfFile({ name: 'brief.pdf', type: 'application/pdf', size: 2048 }), null);
    assert.equal(validatePdfFile({ name: 'brief.pdf', type: '', size: 1024 }), null);
    assert.ok(validatePdfFile({ name: 'brief.docx', type: 'application/msword', size: 1024 }));
    assert.ok(validatePdfFile({ name: 'brief.pdf', type: 'text/plain', size: 1024 }));
    assert.ok(validatePdfFile({ name: 'empty.pdf', type: 'application/pdf', size: 0 }));
    assert.ok(
      validatePdfFile({
        name: 'huge.pdf',
        type: 'application/pdf',
        size: PROJECT_INPUT_LIMITS.maxPdfBytes + 1,
      })
    );
  });

  it('aggregates errors via validateProjectInput', () => {
    const invalid = validateProjectInput({
      projectName: 'x'.repeat(PROJECT_INPUT_LIMITS.maxNameChars + 1),
      projectDomain: '',
      description: 'short',
      pdfFile: { name: 'notes.txt', type: 'text/plain', size: 100 },
    });
    assert.equal(invalid.valid, false);
    assert.ok(invalid.errors.projectName);
    assert.ok(invalid.errors.description);
    assert.ok(invalid.errors.pdfFile);

    const valid = validateProjectInput({
      projectName: 'Client Portal',
      projectDomain: 'SaaS',
      description: 'Build a customer portal with role-based login, invoices, and support tickets.',
      pdfFile: { name: 'requirements.pdf', type: 'application/pdf', size: 4096 },
    });
    assert.equal(valid.valid, true);
    assert.deepEqual(valid.errors, {});
  });
});
