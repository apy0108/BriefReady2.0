import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../index.js';
import {
  calculateProjectAnalysis,
  getComplexityCategory,
  getFeasibilityCategory,
} from '../services/projectAnalysisCalculator.js';
import { analyzeProjectComprehensive } from '../services/projectAnalysisService.js';
import {
  COMPLEXITY_WEIGHTS,
  FEASIBILITY_WEIGHTS,
  validateProjectAnalysisOutput,
  validateProjectAnalysisRequest,
} from '../validators/projectAnalysisSchema.js';

const SAMPLE_REQUIREMENTS = {
  functional: [{ id: 'FR-001', title: 'Browse Cakes', description: 'Browse cakes.' }],
};

const SAMPLE_SCOPE = {
  deliverables: [{ id: 'DEL-001', title: 'Storefront UI', status: 'Confirmed' }],
};

const SAMPLE_TIMELINE = {
  overallEstimate: { expected: { duration: 4, unit: 'weeks' } },
  effortSummary: { totalPersonHours: 100, totalMinimumHours: 80, totalMaximumHours: 120 },
  taskEstimates: [{ id: 'TASK-001', name: 'Storefront Build' }],
};

const SAMPLE_ROADMAP = {
  milestones: [{ milestoneId: 'MS-001', name: 'Core Build' }],
  tasks: [{ taskId: 'RD-001', name: 'Storefront UI' }],
};

const VALID_OUTPUT = {
  complexity: {
    factors: {
      functional: { score: 40, explanation: 'Standard catalog and ordering.' },
      nonFunctional: { score: 30, explanation: 'Basic responsiveness.' },
      architecture: { score: 35, explanation: 'Monolith web app.' },
      technology: { score: 30, explanation: 'Mature JS stack.' },
      integration: { score: 25, explanation: 'Minimal external integrations.' },
      dataAndDatabase: { score: 30, explanation: 'Simple relational schema.' },
      security: { score: 35, explanation: 'Standard auth if needed.' },
      userAndRole: { score: 25, explanation: 'Single customer actor.' },
      infrastructure: { score: 20, explanation: 'Managed hosting.' },
      developmentAndTesting: { score: 35, explanation: 'Moderate UI testing.' },
    },
    components: [
      {
        name: 'Product Catalog',
        relatedRequirementIds: ['FR-001'],
        score: 30,
        explanation: 'Listing pages.',
        challenges: ['Mobile layout'],
        dependencies: [],
      },
    ],
    mainDrivers: ['Catalog browsing'],
    couldIncreaseComplexity: ['Adding online payments'],
    couldReduceComplexity: ['Launching static catalog first'],
  },
  feasibility: {
    dimensions: {
      technical: {
        score: 85,
        explanation: 'Mature stack.',
        evidence: ['Standard web stack'],
        limitations: [],
        recommendations: ['Use managed hosting'],
      },
      schedule: {
        score: 75,
        explanation: '4-week target realistic.',
        evidence: ['Phase 8 baseline'],
        limitations: ['Client feedback turnaround'],
        recommendations: ['Lock scope early'],
      },
      resource: {
        score: 80,
        explanation: 'Single full-stack developer feasible.',
        evidence: ['100 hrs total'],
        limitations: [],
        recommendations: [],
      },
      operational: {
        score: 85,
        explanation: 'Low ongoing ops.',
        evidence: ['Managed services'],
        limitations: [],
        recommendations: [],
      },
    },
    economic: {
      status: 'requires_further_information',
      score: null,
      explanation: 'No project budget or developer cost constraints were provided.',
      evidence: [],
      limitations: ['Cost profile depends on team location, experience, and hosting selection.'],
      recommendations: ['Confirm client budget envelope and preferred hosting provider.'],
    },
    classification: 'Feasible with conditions',
    classificationReason: 'Technically straightforward; scope decisions remain open.',
  },
  considerations: [
    {
      topic: 'Open client decisions on checkout flow',
      category: 'Requirement clarity',
      detail: 'Unresolved checkout preferences could shift implementation scope.',
      recommendation: 'Confirm ordering workflow before starting backend work.',
      requirementIds: ['FR-001'],
      deliverableIds: ['DEL-001'],
      taskIds: ['RD-001'],
      affectedMilestoneIds: ['MS-001'],
    },
  ],
};

describe('projectAnalysisCalculator', () => {
  it('ensures factor and core feasibility weights total 100% and excludes budget and risk register', () => {
    const cSum = Object.values(COMPLEXITY_WEIGHTS).reduce((a, b) => a + b, 0);
    const fSum = Object.values(FEASIBILITY_WEIGHTS).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(cSum - 1) < 1e-9);
    assert.ok(Math.abs(fSum - 1) < 1e-9);

    assert.equal(getComplexityCategory(20), 'Very Low');
    assert.equal(getComplexityCategory(45), 'Moderate');
    assert.equal(getComplexityCategory(90), 'Very High');
    assert.equal(getFeasibilityCategory(85), 'Very Good');

    const validated = validateProjectAnalysisOutput(VALID_OUTPUT, {
      knownRequirementIds: new Set(['FR-001']),
      knownDeliverableIds: new Set(['DEL-001']),
      knownMilestoneIds: new Set(['MS-001']),
      knownTaskIds: new Set(['TASK-001', 'RD-001']),
    });
    const result = calculateProjectAnalysis(validated, { timelineAnalysis: SAMPLE_TIMELINE });

    // Feasibility (4 core dims): 85*0.35 + 75*0.25 + 80*0.2 + 85*0.2 = 29.75+18.75+16+17 = 81.5 -> 82
    assert.equal(result.feasibility.overallScore, 82);
    assert.equal(result.feasibility.economic.status, 'requires_further_information');
    assert.equal(result.feasibility.economic.score, null);
    assert.equal(result.feasibility.economic.category, 'Requires further information');
    assert.equal(result.considerations.length, 1);
    assert.equal('budget' in result, false);
    assert.equal('risks' in result, false);
    assert.equal(result.baseline.expectedDuration, 4);
  });
});

describe('validateProjectAnalysisRequest & validateProjectAnalysisOutput', () => {
  it('rejects bad refs, invalid categories, invalid scores, and strips unassessed economic scores', () => {
    const opts = {
      knownRequirementIds: new Set(['FR-001']),
      knownDeliverableIds: new Set(['DEL-001']),
      knownMilestoneIds: new Set(['MS-001']),
      knownTaskIds: new Set(['TASK-001', 'RD-001']),
    };

    const req = validateProjectAnalysisRequest({
      projectName: 'Cake Shop',
      projectDescription: 'Create a modern e-commerce website for my homemade cake shop.',
      requirements: SAMPLE_REQUIREMENTS,
      scopeAnalysis: SAMPLE_SCOPE,
      timelineAnalysis: SAMPLE_TIMELINE,
      roadmapAnalysis: SAMPLE_ROADMAP,
    });
    assert.equal(req.knownMilestoneIds.has('MS-001'), true);
    assert.equal('currency' in req, false);

    const badRef = structuredClone(VALID_OUTPUT);
    badRef.considerations[0].affectedMilestoneIds = ['MS-999'];
    assert.throws(() => validateProjectAnalysisOutput(badRef, opts), {
      code: 'AI_INVALID_RESPONSE',
    });

    const badCat = structuredClone(VALID_OUTPUT);
    badCat.considerations[0].category = 'Budget risk';
    assert.throws(() => validateProjectAnalysisOutput(badCat, opts), {
      code: 'AI_INVALID_RESPONSE',
    });

    const badEcon = structuredClone(VALID_OUTPUT);
    badEcon.feasibility.economic.status = 'assessed';
    badEcon.feasibility.economic.score = null;
    assert.throws(() => validateProjectAnalysisOutput(badEcon, opts), {
      code: 'AI_INVALID_RESPONSE',
    });

    const unassessedWithScore = structuredClone(VALID_OUTPUT);
    unassessedWithScore.feasibility.economic.status = 'requires_further_information';
    unassessedWithScore.feasibility.economic.score = 75;
    const cleaned = validateProjectAnalysisOutput(unassessedWithScore, opts);
    assert.equal(cleaned.feasibility.economic.score, null);
  });
});

describe('analyzeProjectComprehensive & Worker route', () => {
  it('calls shared Gemini provider and returns complexity, feasibility & considerations only', async () => {
    const fakeFetch = async () =>
      new Response(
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

    const res = await analyzeProjectComprehensive({
      projectName: 'Cake Shop',
      projectDescription: 'Create a modern e-commerce website for my homemade cake shop.',
      requirements: SAMPLE_REQUIREMENTS,
      scopeAnalysis: SAMPLE_SCOPE,
      timelineAnalysis: SAMPLE_TIMELINE,
      roadmapAnalysis: SAMPLE_ROADMAP,
      env: { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.5-flash-lite' },
      fetchImpl: fakeFetch,
    });
    assert.equal(res.projectAnalysis.summary.feasibilityScore, 82);
    assert.equal(
      res.projectAnalysis.summary.economicFeasibilityStatus,
      'requires_further_information'
    );
    assert.equal('budget' in res.projectAnalysis, false);
    assert.equal('risks' in res.projectAnalysis, false);
  });

  it('returns 405 on GET, 400 on short description, and 500 without API key', async () => {
    const getRes = await worker.fetch(new Request('http://local/api/analyze-project'), {}, {});
    assert.equal(getRes.status, 405);
    assert.equal(getRes.headers.get('Allow'), 'POST');

    const badRes = await worker.fetch(
      new Request('http://local/api/analyze-project', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectDescription: 'short' }),
      }),
      { APP_ENV: 'test' },
      {}
    );
    assert.equal(badRes.status, 400);

    const noKeyRes = await worker.fetch(
      new Request('http://local/api/analyze-project', {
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
