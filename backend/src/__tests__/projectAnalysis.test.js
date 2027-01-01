import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../index.js';
import {
  calculateProjectAnalysis,
  getComplexityCategory,
  getFeasibilityCategory,
  getRiskSeverity,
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
      economic: {
        score: 80,
        explanation: 'Modest cost profile.',
        evidence: ['Compact scope'],
        limitations: ['Assumed developer rate'],
        recommendations: ['Confirm rate'],
      },
    },
    classification: 'Feasible with conditions',
    classificationReason: 'Technically straightforward; scope decisions remain open.',
  },
  risks: [
    {
      id: 'RSK-001',
      title: 'Requirement clarification delay',
      description: 'Open decisions could delay development.',
      category: 'Requirement uncertainty',
      likelihood: 3,
      impact: 3,
      scoreExplanation: 'Moderate probability and schedule impact.',
      requirementIds: ['FR-001'],
      deliverableIds: ['DEL-001'],
      taskIds: ['RD-001'],
      affectedMilestoneIds: ['MS-001'],
      evidence: 'Pending Phase 5 decisions.',
      mitigation: 'Resolve key decisions before build.',
      contingencyPlan: 'Proceed with catalog first.',
      ownerRole: 'Project Manager',
      status: 'Requires client decision',
    },
  ],
  budget: {
    currency: 'INR',
    rateBasis: 'Illustrative assumed rates; varies by location and experience.',
    roleAllocations: [
      { role: 'Full-Stack Developer', hours: 100, hourlyRate: 600, isAssumedRate: true, notes: '' },
    ],
    infrastructureCosts: [
      {
        service: 'Domain Registration',
        purpose: 'Custom domain',
        costType: 'One-time',
        billingPeriod: 'One-time',
        minAmount: 800,
        expectedAmount: 1000,
        maxAmount: 1500,
        isIndicative: true,
        assumptions: 'Standard .com/.in domain.',
      },
      {
        service: 'Managed Hosting',
        purpose: 'Web app hosting',
        costType: 'Recurring',
        billingPeriod: 'Monthly',
        minAmount: 500,
        expectedAmount: 1500,
        maxAmount: 3000,
        isIndicative: true,
        assumptions: 'Low initial traffic.',
      },
    ],
    contingencyPercent: 15,
    contingencyRationale: 'Covers minor clarification revisions.',
    confidence: 'Medium',
    confidenceExplanation: 'Developer rates and provider pricing are indicative assumptions.',
    assumptions: [{ description: 'Rates are assumed in INR.', classification: 'Assumption' }],
    costDrivers: ['Development hours'],
  },
};

describe('projectAnalysisCalculator', () => {
  it('ensures factor and feasibility weights total exactly 100% and computes scores accurately', () => {
    const cSum = Object.values(COMPLEXITY_WEIGHTS).reduce((a, b) => a + b, 0);
    const fSum = Object.values(FEASIBILITY_WEIGHTS).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(cSum - 1) < 1e-9);
    assert.ok(Math.abs(fSum - 1) < 1e-9);

    assert.equal(getComplexityCategory(20), 'Very Low');
    assert.equal(getComplexityCategory(45), 'Moderate');
    assert.equal(getComplexityCategory(90), 'Very High');
    assert.equal(getFeasibilityCategory(85), 'Very Good');
    assert.equal(getRiskSeverity(4), 'Low');
    assert.equal(getRiskSeverity(9), 'Medium');
    assert.equal(getRiskSeverity(12), 'High');
    assert.equal(getRiskSeverity(20), 'Critical');

    const validated = validateProjectAnalysisOutput(VALID_OUTPUT, {
      knownRequirementIds: new Set(['FR-001']),
      knownDeliverableIds: new Set(['DEL-001']),
      knownMilestoneIds: new Set(['MS-001']),
      knownTaskIds: new Set(['TASK-001', 'RD-001']),
    });
    const result = calculateProjectAnalysis(validated, { timelineAnalysis: SAMPLE_TIMELINE });

    // Feasibility: 85*0.3 + 75*0.25 + 80*0.2 + 85*0.15 + 80*0.1 = 25.5+18.75+16+12.75+8 = 81
    assert.equal(result.feasibility.overallScore, 81);
    assert.equal(result.risks.register[0].riskScore, 9);
    assert.equal(result.risks.register[0].severity, 'Medium');
    assert.equal(result.risks.matrix.length, 5);
    assert.equal(result.risks.matrix[0].length, 5);

    // Budget INR: dev=60000, oneTime=1000, base=61000, contingency 15%=9150 -> expected=70150
    assert.equal(result.budget.developmentCost.expected, 60000);
    assert.equal(result.budget.oneTimeInfrastructure.expected, 1000);
    assert.equal(result.budget.recurringInfrastructure.monthlyExpected, 1500);
    assert.equal(result.budget.contingency.amount, 9150);
    assert.equal(result.budget.totals.expected, 70150);
    assert.equal(result.budget.hoursMatchPhase8, true);
    assert.equal(result.baseline.expectedDuration, 4);
  });
});

describe('validateProjectAnalysisRequest & validateProjectAnalysisOutput', () => {
  it('rejects duplicate risk IDs, bad refs, negative costs, and bad enums', () => {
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
    assert.equal(req.currency, 'INR');
    assert.equal(req.knownMilestoneIds.has('MS-001'), true);

    const dupRisk = structuredClone(VALID_OUTPUT);
    dupRisk.risks.push(structuredClone(VALID_OUTPUT.risks[0]));
    assert.throws(() => validateProjectAnalysisOutput(dupRisk, opts), {
      code: 'AI_INVALID_RESPONSE',
    });

    const badRef = structuredClone(VALID_OUTPUT);
    badRef.risks[0].affectedMilestoneIds = ['MS-999'];
    assert.throws(() => validateProjectAnalysisOutput(badRef, opts), {
      code: 'AI_INVALID_RESPONSE',
    });

    const negCost = structuredClone(VALID_OUTPUT);
    negCost.budget.infrastructureCosts[0].minAmount = -100;
    assert.throws(() => validateProjectAnalysisOutput(negCost, opts), {
      code: 'AI_INVALID_RESPONSE',
    });

    const badLikelihood = structuredClone(VALID_OUTPUT);
    badLikelihood.risks[0].likelihood = 6;
    assert.throws(() => validateProjectAnalysisOutput(badLikelihood, opts), {
      code: 'AI_INVALID_RESPONSE',
    });
  });
});

describe('analyzeProjectComprehensive & Worker route', () => {
  it('calls shared Gemini provider and computes deterministic scores & INR budget', async () => {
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
    assert.equal(res.projectAnalysis.summary.currency, 'INR');
    assert.equal(res.projectAnalysis.summary.expectedBudget, 70150);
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
