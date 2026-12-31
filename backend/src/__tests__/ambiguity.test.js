import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../index.js';
import { analyzeProjectAmbiguities } from '../services/ambiguityAnalyzer.js';
import { buildAmbiguitySummary, buildTraceabilityMatrix } from '../services/traceabilityBuilder.js';
import {
  flattenRequirements,
  validateAmbiguityOutput,
  validateAmbiguityRequest,
} from '../validators/ambiguitySchema.js';

const SAMPLE_REQUIREMENTS = {
  functional: [
    {
      id: 'FR-001',
      title: 'Place Orders Online',
      description: 'Customers can place orders online.',
      priority: 'Not specified',
      evidenceLevel: 'explicit',
      sourceText: 'place orders online',
    },
  ],
  nonFunctional: [
    {
      id: 'NFR-001',
      title: 'User-Friendly Design',
      description: 'Website should be user-friendly.',
      category: 'Usability',
      priority: 'Not specified',
      evidenceLevel: 'directly_implied',
      sourceText: 'user-friendly design',
    },
  ],
  userRoles: [],
  businessObjectives: [],
  platformRequirements: [],
  dataRequirements: [],
  integrationRequirements: [],
};

const VALID_AI_OUTPUT = {
  ambiguities: [
    {
      id: 'AMB-001',
      originalStatement: 'Create a modern e-commerce website with a user-friendly design.',
      ambiguousPhrase: 'user-friendly design',
      explanation: 'Usability expectations are subjective without concrete criteria.',
      possibleInterpretations: ['Simple mobile-friendly checkout', 'Minimal navigation flow'],
      relatedRequirementIds: ['NFR-001'],
      impact: 'Medium',
      confidence: 0.85,
    },
  ],
  missingInformation: [
    {
      id: 'MISS-001',
      decision: 'Payment methods',
      explanation: 'Supported payment methods are not stated.',
      relatedRequirementIds: ['FR-001'],
      importance: 'Important',
      implementationBlocking: false,
      evidence: 'The original request does not specify how customers pay for orders.',
    },
  ],
  incompleteRequirements: [
    {
      requirementId: 'FR-001',
      originalRequirement: 'Place Orders Online',
      missingDetails: ['Order statuses', 'Cancellation policy'],
      whyClarificationNeeded: 'Order lifecycle rules affect implementation.',
      impact: 'Medium',
    },
  ],
};

describe('traceabilityBuilder', () => {
  it('verifies quotes deterministically against original description', () => {
    const desc =
      'Create a modern e-commerce website with a user-friendly design. Customers place orders online.';
    const { items } = flattenRequirements({
      ...SAMPLE_REQUIREMENTS,
      dataRequirements: [
        {
          id: 'DR-001',
          title: 'Inventory',
          description: 'Track stock.',
          evidenceLevel: 'explicit',
          sourceText: 'nonexistent quote here',
        },
      ],
    });

    const matrix = buildTraceabilityMatrix(desc, items, [{ requirementId: 'FR-001' }]);
    assert.equal(matrix[0].status, 'Fully supported');
    assert.equal(matrix[0].completenessStatus, 'Incomplete');
    assert.equal(matrix[0].sourceQuotation, 'place orders online');
    assert.equal(matrix[1].status, 'Directly implied');
    assert.equal(matrix[1].completenessStatus, 'Complete');
    assert.equal(matrix[2].status, 'Partially supported');
    assert.equal(matrix[2].completenessStatus, 'Complete');
    assert.equal(matrix[2].sourceQuotation, '');
  });

  it('computes accurate summary counts', () => {
    const summary = buildAmbiguitySummary({
      ...VALID_AI_OUTPUT,
      traceability: [
        { status: 'Fully supported' },
        { status: 'Directly implied' },
        { status: 'Partially supported' },
      ],
    });
    assert.equal(summary.ambiguityCount, 1);
    assert.equal(summary.missingInformationCount, 1);
    assert.equal(summary.incompleteRequirementCount, 1);
    assert.equal(summary.traceableRequirementCount, 2);
    assert.equal(summary.totalRequirementCount, 3);
    assert.equal(summary.importantCount, 1);
    assert.equal(summary.criticalCount, 0);
  });
});

describe('validateAmbiguityRequest & validateAmbiguityOutput', () => {
  it('validates request shape and requires requirements object', () => {
    assert.throws(
      () => validateAmbiguityRequest({ projectDescription: 'Valid description text.' }),
      {
        code: 'VALIDATION_ERROR',
      }
    );
    const res = validateAmbiguityRequest({
      projectName: 'Cake Shop',
      projectDescription: 'Create a modern e-commerce website for my homemade cake shop.',
      requirements: SAMPLE_REQUIREMENTS,
    });
    assert.equal(res.flatRequirements.length, 2);
    assert.equal(res.knownRequirementIds.has('FR-001'), true);
  });

  it('accepts valid output and empty arrays', () => {
    const { idSet } = flattenRequirements(SAMPLE_REQUIREMENTS);
    const res = validateAmbiguityOutput(VALID_AI_OUTPUT, idSet);
    assert.equal(res.ambiguities[0].id, 'AMB-001');

    const empty = validateAmbiguityOutput(
      { ambiguities: [], missingInformation: [], incompleteRequirements: [] },
      idSet
    );
    assert.deepEqual(empty.ambiguities, []);
  });

  it('rejects duplicate IDs, invalid enums, and unknown requirement references', () => {
    const { idSet } = flattenRequirements(SAMPLE_REQUIREMENTS);

    const dupId = structuredClone(VALID_AI_OUTPUT);
    dupId.missingInformation[0].id = 'AMB-001';
    assert.throws(() => validateAmbiguityOutput(dupId, idSet), { code: 'AI_INVALID_RESPONSE' });

    const badImpact = structuredClone(VALID_AI_OUTPUT);
    badImpact.ambiguities[0].impact = 'Extreme';
    assert.throws(() => validateAmbiguityOutput(badImpact, idSet), { code: 'AI_INVALID_RESPONSE' });

    const badImportance = structuredClone(VALID_AI_OUTPUT);
    badImportance.missingInformation[0].importance = 'Urgent';
    assert.throws(() => validateAmbiguityOutput(badImportance, idSet), {
      code: 'AI_INVALID_RESPONSE',
    });

    const badRef = structuredClone(VALID_AI_OUTPUT);
    badRef.ambiguities[0].relatedRequirementIds = ['FR-999'];
    assert.throws(() => validateAmbiguityOutput(badRef, idSet), { code: 'AI_INVALID_RESPONSE' });

    const badIncompleteRef = structuredClone(VALID_AI_OUTPUT);
    badIncompleteRef.incompleteRequirements[0].requirementId = 'FR-999';
    assert.throws(() => validateAmbiguityOutput(badIncompleteRef, idSet), {
      code: 'AI_INVALID_RESPONSE',
    });
  });
});

describe('analyzeProjectAmbiguities & Worker route', () => {
  it('combines Gemini output with deterministic traceability and summary', async () => {
    const fakeFetch = async () =>
      new Response(
        JSON.stringify({
          status: 'completed',
          steps: [
            {
              type: 'model_output',
              content: [{ type: 'text', text: JSON.stringify(VALID_AI_OUTPUT) }],
            },
          ],
        }),
        { status: 200 }
      );

    const res = await analyzeProjectAmbiguities({
      projectName: 'Cake Shop',
      projectDescription:
        'Create a modern e-commerce website with a user-friendly design. Customers place orders online.',
      requirements: SAMPLE_REQUIREMENTS,
      env: { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.5-flash-lite' },
      fetchImpl: fakeFetch,
    });

    assert.equal(res.ambiguityAnalysis.traceability.length, 2);
    assert.equal(res.ambiguityAnalysis.traceability[0].status, 'Fully supported');
    assert.equal(res.ambiguityAnalysis.summary.traceableRequirementCount, 2);
  });

  it('returns 405 on GET, 400 on missing requirements, and 500 without API key', async () => {
    const getRes = await worker.fetch(new Request('http://local/api/analyze-ambiguities'), {}, {});
    assert.equal(getRes.status, 405);
    assert.equal(getRes.headers.get('Allow'), 'POST');

    const badRes = await worker.fetch(
      new Request('http://local/api/analyze-ambiguities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectDescription: 'Create a cake shop website.' }),
      }),
      { APP_ENV: 'test' },
      {}
    );
    assert.equal(badRes.status, 400);

    const noKeyRes = await worker.fetch(
      new Request('http://local/api/analyze-ambiguities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectDescription: 'Create a modern e-commerce website for my homemade cake shop.',
          requirements: SAMPLE_REQUIREMENTS,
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
