import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../index.js';
import { analyzeProjectScope, buildScopeSummary } from '../services/scopeAnalyzer.js';
import { validateScopeOutput, validateScopeRequest } from '../validators/scopeSchema.js';

const SAMPLE_REQUIREMENTS = {
  functional: [
    {
      id: 'FR-001',
      title: 'Place Orders Online',
      description: 'Customers can place cake orders online.',
      priority: 'Not specified',
      evidenceLevel: 'explicit',
      sourceText: 'place orders online',
    },
  ],
  nonFunctional: [],
  userRoles: [],
  businessObjectives: [],
  platformRequirements: [],
  dataRequirements: [],
  integrationRequirements: [],
};

const SAMPLE_AMBIGUITY = {
  ambiguities: [
    { id: 'AMB-001', ambiguousPhrase: 'modern', impact: 'Low', explanation: 'Subjective style.' },
  ],
  missingInformation: [
    {
      id: 'MISS-001',
      decision: 'Payment methods',
      importance: 'Important',
      explanation: 'Unspecified.',
    },
  ],
  incompleteRequirements: [],
};

const VALID_SCOPE = {
  projectObjectives: [
    {
      id: 'OBJ-001',
      title: 'Enable Online Cake Ordering',
      description: 'Allow customers to place cake orders online.',
      type: 'explicit',
      relatedRequirementIds: ['FR-001'],
    },
  ],
  inScope: [
    {
      id: 'SCP-001',
      featureName: 'Online Ordering Flow',
      description: 'Customers can submit orders online.',
      relatedRequirementIds: ['FR-001'],
      evidenceLevel: 'explicit',
      status: 'Confirmed',
    },
  ],
  outOfScope: [],
  scopeBoundaries: [
    { area: 'Included', description: 'Customer-facing cake ordering website.' },
    { area: 'Undecided', description: 'Payment methods and fulfilment options.' },
  ],
  deliverables: [
    {
      id: 'DEL-001',
      title: 'Order Submission UI',
      description: 'Frontend order placement screens.',
      category: 'Frontend application',
      relatedRequirementIds: ['FR-001'],
      status: 'Confirmed',
      completionDescription: 'Customers can open the ordering screen and submit an order.',
    },
  ],
  acceptanceCriteria: [
    {
      id: 'AC-001',
      criterion: 'Customers can submit an order request from the web page.',
      relatedDeliverableId: 'DEL-001',
      relatedRequirementIds: ['FR-001'],
      status: 'Requires clarification',
    },
  ],
  clarificationQuestions: [
    {
      id: 'Q-001',
      question: 'Which payment methods should customers be able to use?',
      whyItMatters: 'Payment flow affects checkout implementation.',
      relatedFindingIds: ['MISS-001'],
      relatedRequirementIds: ['FR-001'],
      priority: 'Important',
      answerType: 'Multiple choice',
    },
  ],
  dependencies: [
    {
      id: 'DEP-001',
      dependentItem: 'Online payment flow',
      prerequisiteItem: 'Payment method selection',
      explanation: 'Payment integration depends on choosing payment methods.',
      type: 'Business decision dependency',
      status: 'Pending decision',
    },
  ],
};

describe('validateScopeRequest & validateScopeOutput', () => {
  it('validates request shape and collects known IDs', () => {
    assert.throws(() => validateScopeRequest({ projectDescription: 'Valid description text.' }), {
      code: 'VALIDATION_ERROR',
    });

    const req = validateScopeRequest({
      projectName: 'Cake Shop',
      projectDescription: 'Create an e-commerce website for my homemade cake shop.',
      requirements: SAMPLE_REQUIREMENTS,
      ambiguityAnalysis: SAMPLE_AMBIGUITY,
    });
    assert.equal(req.knownRequirementIds.has('FR-001'), true);
    assert.equal(req.knownFindingIds.has('MISS-001'), true);
  });

  it('accepts valid output and empty arrays', () => {
    const res = validateScopeOutput(VALID_SCOPE, {
      knownRequirementIds: new Set(['FR-001']),
      knownFindingIds: new Set(['AMB-001', 'MISS-001']),
    });
    const summary = buildScopeSummary(res);
    assert.equal(summary.deliverableCount, 1);
    assert.equal(summary.clarificationQuestionCount, 1);

    const empty = validateScopeOutput({
      projectObjectives: [],
      inScope: [],
      outOfScope: [],
      scopeBoundaries: [],
      deliverables: [],
      acceptanceCriteria: [],
      clarificationQuestions: [],
      dependencies: [],
    });
    assert.deepEqual(empty.deliverables, []);
  });

  it('rejects duplicate IDs, bad refs, bad enums, and bad deliverable links', () => {
    const opts = {
      knownRequirementIds: new Set(['FR-001']),
      knownFindingIds: new Set(['AMB-001', 'MISS-001']),
    };

    const dup = structuredClone(VALID_SCOPE);
    dup.deliverables[0].id = 'OBJ-001';
    assert.throws(() => validateScopeOutput(dup, opts), { code: 'AI_INVALID_RESPONSE' });

    const badReqRef = structuredClone(VALID_SCOPE);
    badReqRef.inScope[0].relatedRequirementIds = ['FR-999'];
    assert.throws(() => validateScopeOutput(badReqRef, opts), { code: 'AI_INVALID_RESPONSE' });

    const badFindingRef = structuredClone(VALID_SCOPE);
    badFindingRef.clarificationQuestions[0].relatedFindingIds = ['MISS-999'];
    assert.throws(() => validateScopeOutput(badFindingRef, opts), { code: 'AI_INVALID_RESPONSE' });

    const badDelRef = structuredClone(VALID_SCOPE);
    badDelRef.acceptanceCriteria[0].relatedDeliverableId = 'DEL-999';
    assert.throws(() => validateScopeOutput(badDelRef, opts), { code: 'AI_INVALID_RESPONSE' });

    const badAnswerType = structuredClone(VALID_SCOPE);
    badAnswerType.clarificationQuestions[0].answerType = 'Dropdown';
    assert.throws(() => validateScopeOutput(badAnswerType, opts), { code: 'AI_INVALID_RESPONSE' });

    const threeExclusions = structuredClone(VALID_SCOPE);
    threeExclusions.outOfScope = [
      {
        id: 'OOS-001',
        featureName: 'Word Document Support',
        description: 'Only PDF uploads were requested; non-PDF formats are deferred.',
        exclusionType: 'proposed_exclusion',
      },
      {
        id: 'OOS-002',
        featureName: 'Public Sharing',
        description: 'Confirm whether users should share documents externally.',
        exclusionType: 'requires_clarification',
      },
      {
        id: 'OOS-003',
        featureName: 'On-premise Hosting',
        description: 'Explicitly rejected by client.',
        exclusionType: 'explicit',
      },
    ];
    const validatedEx = validateScopeOutput(threeExclusions, opts);
    assert.equal(validatedEx.outOfScope.length, 3);

    const badExclusion = structuredClone(threeExclusions);
    badExclusion.outOfScope[0].exclusionType = 'suggested_for_approval';
    assert.throws(() => validateScopeOutput(badExclusion, opts), { code: 'AI_INVALID_RESPONSE' });
  });
});

describe('analyzeProjectScope & Worker route', () => {
  it('calls shared Gemini provider and attaches summary counts', async () => {
    const fakeFetch = async () =>
      new Response(
        JSON.stringify({
          status: 'completed',
          steps: [
            {
              type: 'model_output',
              content: [{ type: 'text', text: JSON.stringify(VALID_SCOPE) }],
            },
          ],
        }),
        { status: 200 }
      );

    const res = await analyzeProjectScope({
      projectName: 'Cake Shop',
      projectDescription: 'Create an e-commerce website for my homemade cake shop.',
      requirements: SAMPLE_REQUIREMENTS,
      ambiguityAnalysis: SAMPLE_AMBIGUITY,
      env: { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.5-flash-lite' },
      fetchImpl: fakeFetch,
    });
    assert.equal(res.scopeAnalysis.summary.inScopeCount, 1);
    assert.equal(res.scopeAnalysis.summary.dependencyCount, 1);
  });

  it('returns 405 on GET, 400 on missing requirements, and 500 without API key', async () => {
    const getRes = await worker.fetch(new Request('http://local/api/analyze-scope'), {}, {});
    assert.equal(getRes.status, 405);
    assert.equal(getRes.headers.get('Allow'), 'POST');

    const badRes = await worker.fetch(
      new Request('http://local/api/analyze-scope', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectDescription: 'Create a cake shop website.' }),
      }),
      { APP_ENV: 'test' },
      {}
    );
    assert.equal(badRes.status, 400);

    const noKeyRes = await worker.fetch(
      new Request('http://local/api/analyze-scope', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectDescription: 'Create an e-commerce website for my homemade cake shop.',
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
