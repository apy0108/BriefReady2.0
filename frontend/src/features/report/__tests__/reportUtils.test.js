import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildGeneratedReport,
  mergeReportWithOverrides,
  REPORT_SECTIONS,
} from '../utils/reportBuilder.js';
import { buildWhatsAppShareUrl, buildWhatsAppSummaryMessage } from '../utils/reportSharing.js';

describe('reportBuilder & overrides', () => {
  it('builds all 14 sections without budget or risk register and marks missing phases cleanly', () => {
    const generated = buildGeneratedReport({
      sessionResult: {
        projectName: 'Cake Shop',
        projectDescription: 'Create a cake shop website.',
        classification: {
          primaryCategory: 'E-commerce',
          projectType: 'Online Store',
          platform: ['Web'],
          summary: 'Online cake store.',
          mainPurpose: 'Sell cakes online.',
          confidence: 0.9,
          evidence: ['cake shop website'],
          uncertainties: [],
        },
      },
      requirementsResult: {
        requirements: {
          functional: [
            {
              id: 'FR-001',
              title: 'Browse Cakes',
              description: 'Browse catalog.',
              priority: 'High',
              evidenceLevel: 'explicit',
              sourceText: 'cake shop website',
            },
          ],
        },
      },
    });

    assert.equal(REPORT_SECTIONS.length, 14);
    assert.equal(generated.metadata.projectName, 'Cake Shop');
    assert.equal(generated.sections.classification.available, true);
    assert.equal(generated.sections.requirements.items[0].id, 'FR-001');
    assert.equal(generated.sections.technology.available, false);
    assert.equal(generated.sections.timeline.available, false);
    assert.equal(generated.sections.architecture.available, false);
    assert.equal('budget' in generated.sections, false);
    assert.equal('risks' in generated.sections, false);
  });

  it('merges user overrides without mutating the original generatedReport', () => {
    const generated = buildGeneratedReport({
      sessionResult: {
        projectName: 'Cake Shop',
        projectDescription: 'Create a cake shop website.',
        classification: {
          primaryCategory: 'E-commerce',
          projectType: 'Online Store',
          platform: ['Web'],
          summary: 'Original summary.',
        },
      },
    });

    const edited = mergeReportWithOverrides(generated, {
      executiveSummary: { overview: 'Edited executive overview.' },
    });

    assert.equal(edited.sections.executiveSummary.overview, 'Edited executive overview.');
    assert.equal(edited.sections.executiveSummary.isEdited, true);
    assert.equal(generated.sections.executiveSummary.overview, 'Original summary.');
    assert.equal(Boolean(generated.sections.executiveSummary.isEdited), false);
  });
});

describe('reportSharing', () => {
  it('builds a clean WhatsApp message and official wa.me share URL with project name', () => {
    const report = buildGeneratedReport({
      sessionResult: {
        projectName: 'Homemade Cake Shop',
        projectDescription: 'Create a cake shop website.',
        classification: {
          primaryCategory: 'E-commerce',
          projectType: 'Online Store',
          platform: ['Web'],
          summary: 'Cake store.',
        },
      },
    });

    const message = buildWhatsAppSummaryMessage(report);
    assert.match(message, /Homemade Cake Shop/);
    assert.match(message, /PDF/i);

    const url = buildWhatsAppShareUrl(message);
    assert.ok(url.startsWith('https://wa.me/?text='));
    assert.ok(url.includes(encodeURIComponent('Homemade Cake Shop')));
  });
});
