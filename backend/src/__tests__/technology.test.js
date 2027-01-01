import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../index.js';
import {
  buildTechnologySummary,
  recommendProjectTechnology,
} from '../services/technologyAdvisor.js';
import {
  validateTechnologyOutput,
  validateTechnologyRequest,
} from '../validators/technologySchema.js';

const VALID_TECH = {
  projectContext: {
    projectCategory: 'E-commerce',
    projectType: 'Online Store',
    platform: ['Web'],
  },
  technologyRecommendations: [
    {
      id: 'TECH-001',
      name: 'React',
      category: 'Frontend',
      reason: 'Fits interactive catalog and ordering flows.',
      problemSolved: 'Responsive browser storefront UI.',
      advantage: 'Mature component ecosystem.',
      limitation: 'Requires build tooling.',
      necessity: 'required',
      relatedRequirementIds: ['FR-001'],
    },
  ],
  stackOptions: [
    {
      stackId: 'STACK-A',
      stackName: 'JavaScript Stack',
      suitableFor: 'Small to medium web stores',
      components: {
        frontend: ['React'],
        backend: ['Node.js (Express)'],
        database: ['PostgreSQL'],
        authentication: ['Session cookies'],
        deployment: ['Cloudflare Pages + Workers'],
        other: [],
      },
      advantages: ['Single language across stack'],
      disadvantages: ['Requires careful async error handling'],
      keyTradeOffs: ['Simpler team onboarding vs heavy enterprise frameworks'],
      complexityScore: 4,
      feasibilityScore: 9,
      technicalSuitabilityScore: 88,
      scoreBreakdown: {
        requirementCompatibility: 90,
        implementationFeasibility: 90,
        performanceAndScalability: 85,
        securitySuitability: 85,
        maintenanceAndEcosystem: 90,
        operationalComplexity: 80,
      },
      justification: 'Simple, maintainable stack well-suited to online ordering.',
    },
    {
      stackId: 'STACK-B',
      stackName: 'Python Stack',
      suitableFor: 'Teams preferring batteries-included backends',
      components: {
        frontend: ['React'],
        backend: ['Django'],
        database: ['PostgreSQL'],
        authentication: ['Django Auth'],
        deployment: ['Managed Container Host'],
        other: [],
      },
      advantages: ['Built-in admin interface'],
      disadvantages: ['Two languages to maintain'],
      keyTradeOffs: ['Fast admin setup vs dual-language maintenance'],
      complexityScore: 5,
      feasibilityScore: 8,
      technicalSuitabilityScore: 82,
      scoreBreakdown: {
        requirementCompatibility: 85,
        implementationFeasibility: 80,
        performanceAndScalability: 80,
        securitySuitability: 85,
        maintenanceAndEcosystem: 80,
        operationalComplexity: 75,
      },
      justification: 'Strong relational tooling and built-in admin panel.',
    },
  ],
  standardComparison: [
    {
      criterion: 'Development complexity',
      values: [
        { stackId: 'STACK-A', value: 'Low to moderate', rating: 'Good' },
        { stackId: 'STACK-B', value: 'Moderate', rating: 'Moderate' },
      ],
    },
  ],
  advancedComparison: [
    {
      domain: 'Architecture',
      criterion: 'Service layout',
      values: [
        { stackId: 'STACK-A', value: 'Modular monolith API', rating: 'High' },
        { stackId: 'STACK-B', value: 'Monolith with built-in ORM/admin', rating: 'High' },
      ],
    },
  ],
  recommendedStack: {
    stackId: 'STACK-A',
    equallySuitableAlternatives: false,
    reason: 'Matches requirements with the lowest operational overhead.',
    whyOverAlternatives: 'Avoids maintaining two languages for a compact storefront.',
    tradeOffs: ['No built-in admin scaffold out of the box'],
    assumptions: ['Expected traffic is small to moderate initially'],
    decisionsRequiringApproval: ['Confirm hosting region preferences'],
  },
  optionalTechnologies: [
    {
      name: 'Redis',
      provides: 'In-memory caching',
      notNeededReason: 'No high-throughput caching requirement exists yet.',
      whenToIntroduce: 'Introduce only if measured query latency justifies caching.',
    },
  ],
};

describe('validateTechnologyRequest & validateTechnologyOutput', () => {
  it('validates request and computes weighted suitability score deterministically', () => {
    const req = validateTechnologyRequest({
      projectName: 'Cake Shop',
      projectDescription: 'Create a modern e-commerce website for my homemade cake shop.',
      requirements: {
        functional: [
          {
            id: 'FR-001',
            title: 'Browse Cakes',
            description: 'Browse cakes.',
            evidenceLevel: 'explicit',
            sourceText: 'browse cakes',
          },
        ],
      },
    });
    assert.equal(req.knownRequirementIds.has('FR-001'), true);

    const validated = validateTechnologyOutput(VALID_TECH, {
      knownRequirementIds: req.knownRequirementIds,
    });
    // 90*0.3 + 90*0.25 + 85*0.15 + 85*0.1 + 90*0.1 + 80*0.1 = 27+22.5+12.75+8.5+9+8 = 87.75 -> 88
    assert.equal(validated.stackOptions[0].technicalSuitabilityScore, 88);
    // Single source of truth: complexity labels in standardComparison always match stackOptions[].complexityScore
    const complexityRow = validated.standardComparison.find(
      (r) => r.criterion === 'Development complexity'
    );
    assert.equal(complexityRow.values[0].value, 'Moderate (4/10)');
    assert.equal(complexityRow.values[1].value, 'Moderate (5/10)');
    assert.equal(complexityRow.values[0].rating, 'Moderate');
    assert.equal(complexityRow.values[1].rating, 'Moderate');
    const summary = buildTechnologySummary(validated);
    assert.equal(summary.stackCount, 2);
    assert.equal(summary.recommendedStackId, 'STACK-A');
  });

  it('rejects duplicate stack IDs, out-of-range scores, bad refs, and bad comparison stackIds', () => {
    const opts = { knownRequirementIds: new Set(['FR-001']) };

    const dupStack = structuredClone(VALID_TECH);
    dupStack.stackOptions[1].stackId = 'STACK-A';
    assert.throws(() => validateTechnologyOutput(dupStack, opts), { code: 'AI_INVALID_RESPONSE' });

    const badScore = structuredClone(VALID_TECH);
    badScore.stackOptions[0].complexityScore = 12;
    assert.throws(() => validateTechnologyOutput(badScore, opts), { code: 'AI_INVALID_RESPONSE' });

    const badRec = structuredClone(VALID_TECH);
    badRec.recommendedStack.stackId = 'STACK-Z';
    assert.throws(() => validateTechnologyOutput(badRec, opts), { code: 'AI_INVALID_RESPONSE' });

    const badComp = structuredClone(VALID_TECH);
    badComp.standardComparison[0].values[0].stackId = 'STACK-X';
    assert.throws(() => validateTechnologyOutput(badComp, opts), { code: 'AI_INVALID_RESPONSE' });

    const badReqRef = structuredClone(VALID_TECH);
    badReqRef.technologyRecommendations[0].relatedRequirementIds = ['FR-999'];
    assert.throws(() => validateTechnologyOutput(badReqRef, opts), { code: 'AI_INVALID_RESPONSE' });

    // Conflicting model text in standardComparison is deterministically overwritten from complexityScore.
    const conflict = structuredClone(VALID_TECH);
    conflict.stackOptions[1].complexityScore = 5;
    conflict.standardComparison[0].values[1] = {
      stackId: 'STACK-B',
      value: 'Very high complexity',
      rating: 'Low',
    };
    const normalized = validateTechnologyOutput(conflict, opts);
    assert.equal(normalized.standardComparison[0].values[1].value, 'Moderate (5/10)');
    assert.equal(normalized.standardComparison[0].values[1].rating, 'Moderate');

    // Object Storage is supported as a dedicated category separate from relational/vector storage.
    const withStorage = structuredClone(VALID_TECH);
    withStorage.technologyRecommendations.push({
      id: 'TECH-002',
      name: 'Cloudflare R2',
      category: 'Object Storage',
      reason: 'Stores original uploaded PDF binaries separately from database metadata.',
      problemSolved: 'Durable binary file storage.',
      advantage: 'Zero egress fees.',
      limitation: 'Requires signed URL access logic.',
      necessity: 'required',
      relatedRequirementIds: [],
    });
    const validatedStorage = validateTechnologyOutput(withStorage, opts);
    assert.equal(validatedStorage.technologyRecommendations[1].category, 'Object Storage');
  });
});

describe('recommendProjectTechnology & Worker route', () => {
  it('calls shared Gemini provider and attaches summary', async () => {
    const fakeFetch = async () =>
      new Response(
        JSON.stringify({
          status: 'completed',
          steps: [
            { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(VALID_TECH) }] },
          ],
        }),
        { status: 200 }
      );

    const res = await recommendProjectTechnology({
      projectName: 'Cake Shop',
      projectDescription: 'Create a modern e-commerce website for my homemade cake shop.',
      env: { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.5-flash-lite' },
      fetchImpl: fakeFetch,
    });
    assert.equal(res.technologyAnalysis.summary.recommendedStackId, 'STACK-A');
    assert.equal(res.technologyAnalysis.optionalTechnologies.length, 1);
  });

  it('returns 405 on GET, 400 on short description, and 500 without API key', async () => {
    const getRes = await worker.fetch(new Request('http://local/api/recommend-technology'), {}, {});
    assert.equal(getRes.status, 405);
    assert.equal(getRes.headers.get('Allow'), 'POST');

    const badRes = await worker.fetch(
      new Request('http://local/api/recommend-technology', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectDescription: 'short' }),
      }),
      { APP_ENV: 'test' },
      {}
    );
    assert.equal(badRes.status, 400);

    const noKeyRes = await worker.fetch(
      new Request('http://local/api/recommend-technology', {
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
