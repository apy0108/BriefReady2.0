import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../index.js';
import { analyzeProjectRequirements } from '../services/requirementsAnalyzer.js';
import {
  validateRequirementsOutput,
  validateRequirementsRequest,
} from '../validators/requirementsSchema.js';

const VALID_OUTPUT = {
  projectOverview: {
    projectName: 'Cake Shop',
    projectCategory: 'E-commerce',
    projectType: 'Online Store',
    summary: 'An e-commerce website for a homemade cake shop.',
  },
  requirements: {
    functional: [
      {
        id: 'FR-001',
        title: 'Browse Cakes',
        description: 'Customers can browse available cakes online.',
        priority: 'High',
        evidenceLevel: 'explicit',
        sourceText: 'Customers should be able to browse cakes',
      },
    ],
    nonFunctional: [
      {
        id: 'NFR-001',
        title: 'User-Friendly Design',
        description: 'The site should provide a user-friendly interface.',
        category: 'Usability',
        priority: 'Medium',
        evidenceLevel: 'explicit',
        sourceText: 'with a user-friendly design',
      },
    ],
    userRoles: [
      {
        id: 'ROLE-001',
        title: 'Customer',
        description: 'Browses cakes and places orders online.',
        evidenceLevel: 'explicit',
        sourceText: 'Customers should be able to browse cakes',
      },
    ],
    businessObjectives: [
      {
        id: 'BO-001',
        title: 'Sell Cakes Online',
        description: 'Enable online sales for the homemade cake shop.',
        evidenceLevel: 'explicit',
        sourceText: 'e-commerce website for my homemade cake shop',
      },
    ],
    platformRequirements: [
      {
        id: 'PR-001',
        title: 'Web Platform',
        description: 'Deliver the application as a website.',
        evidenceLevel: 'explicit',
        sourceText: 'e-commerce website',
      },
    ],
    dataRequirements: [],
    integrationRequirements: [],
  },
};

describe('validateRequirementsRequest', () => {
  it('accepts valid payload with optional classification context', () => {
    const res = validateRequirementsRequest({
      projectName: 'Cake Shop',
      projectDescription: 'Create a modern e-commerce website for my homemade cake shop.',
      classification: {
        primaryCategory: 'E-commerce',
        projectType: 'Online Store',
        platform: ['Web'],
      },
    });
    assert.equal(res.projectName, 'Cake Shop');
    assert.equal(res.classification.primaryCategory, 'E-commerce');
    assert.deepEqual(res.classification.platform, ['Web']);
  });

  it('rejects non-object classification context and invalid descriptions', () => {
    assert.throws(
      () =>
        validateRequirementsRequest({
          projectDescription: 'Valid description for testing.',
          classification: 'bad',
        }),
      { code: 'VALIDATION_ERROR' }
    );
    assert.throws(() => validateRequirementsRequest({ projectDescription: 'short' }), {
      code: 'VALIDATION_ERROR',
    });
  });
});

describe('validateRequirementsOutput', () => {
  it('accepts valid output including empty arrays', () => {
    const res = validateRequirementsOutput(VALID_OUTPUT);
    assert.equal(res.projectOverview.projectCategory, 'E-commerce');
    assert.equal(res.requirements.functional.length, 1);
    assert.deepEqual(res.requirements.dataRequirements, []);
    assert.deepEqual(res.requirements.integrationRequirements, []);
  });

  it('rejects duplicate IDs across sections', () => {
    const bad = structuredClone(VALID_OUTPUT);
    bad.requirements.businessObjectives[0].id = 'FR-001';
    assert.throws(() => validateRequirementsOutput(bad), { code: 'AI_INVALID_RESPONSE' });
  });

  it('rejects invalid priority, evidenceLevel, NFR category, and missing fields', () => {
    const badPriority = structuredClone(VALID_OUTPUT);
    badPriority.requirements.functional[0].priority = 'Urgent';
    assert.throws(() => validateRequirementsOutput(badPriority), { code: 'AI_INVALID_RESPONSE' });

    const badEvidence = structuredClone(VALID_OUTPUT);
    badEvidence.requirements.functional[0].evidenceLevel = 'guessed';
    assert.throws(() => validateRequirementsOutput(badEvidence), { code: 'AI_INVALID_RESPONSE' });

    const badNfr = structuredClone(VALID_OUTPUT);
    badNfr.requirements.nonFunctional[0].category = 'Magic';
    assert.throws(() => validateRequirementsOutput(badNfr), { code: 'AI_INVALID_RESPONSE' });

    const missingOverview = { requirements: VALID_OUTPUT.requirements };
    assert.throws(() => validateRequirementsOutput(missingOverview), {
      code: 'AI_INVALID_RESPONSE',
    });
  });

  it('rejects non-object payloads', () => {
    assert.throws(() => validateRequirementsOutput(null), { code: 'AI_INVALID_RESPONSE' });
    assert.throws(() => validateRequirementsOutput([]), { code: 'AI_INVALID_RESPONSE' });
  });
});

describe('analyzeProjectRequirements & Worker route', () => {
  it('calls shared Gemini provider with full description and validates response', async () => {
    let sentBody = null;
    const fakeFetch = async (_url, opts) => {
      sentBody = JSON.parse(opts.body);
      return new Response(
        JSON.stringify({
          status: 'completed',
          steps: [
            {
              type: 'model_output',
              content: [{ type: 'text', text: JSON.stringify(VALID_OUTPUT) }],
            },
          ],
        }),
        { status: 200 }
      );
    };

    const res = await analyzeProjectRequirements({
      projectName: 'Cake Shop',
      projectDescription: 'Create a modern e-commerce website for my homemade cake shop.',
      classification: {
        primaryCategory: 'E-commerce',
        projectType: 'Online Store',
        platform: ['Web'],
      },
      env: { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.5-flash-lite' },
      fetchImpl: fakeFetch,
    });

    assert.equal(sentBody.store, false);
    assert.equal(sentBody.input.includes('homemade cake shop'), true);
    assert.equal(sentBody.input.includes('Classification Context:'), true);
    assert.equal(res.analysis.requirements.functional[0].id, 'FR-001');
  });

  it('returns 405 on GET, 400 on invalid body, and 500 when API key is missing', async () => {
    const getRes = await worker.fetch(new Request('http://local/api/analyze-requirements'), {}, {});
    assert.equal(getRes.status, 405);
    assert.equal(getRes.headers.get('Allow'), 'POST');

    const badRes = await worker.fetch(
      new Request('http://local/api/analyze-requirements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectDescription: 'short' }),
      }),
      { APP_ENV: 'test' },
      {}
    );
    assert.equal(badRes.status, 400);

    const noKeyRes = await worker.fetch(
      new Request('http://local/api/analyze-requirements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectDescription: 'Create a modern e-commerce website for my homemade cake shop.',
        }),
      }),
      { APP_ENV: 'test', GEMINI_MODEL: 'gemini-3.5-flash-lite' },
      {}
    );
    assert.equal(noKeyRes.status, 500);
    const json = await noKeyRes.json();
    assert.equal(json.error.code, 'CONFIGURATION_ERROR');
  });
});
