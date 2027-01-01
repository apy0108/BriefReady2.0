import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../index.js';
import {
  calculateCriticalPathHours,
  calculatePertHours,
  calculateTimelineMetrics,
  durationToWorkingDays,
} from '../services/timelineCalculator.js';
import { estimateProjectTimeline } from '../services/timelineEstimator.js';
import { validateTimelineOutput, validateTimelineRequest } from '../validators/timelineSchema.js';

const SAMPLE_REQUIREMENTS = {
  functional: [
    {
      id: 'FR-001',
      title: 'Browse Cakes',
      description: 'Customers browse available cakes.',
      evidenceLevel: 'explicit',
      sourceText: 'browse cakes',
    },
  ],
};

const SAMPLE_SCOPE = {
  deliverables: [
    {
      id: 'DEL-001',
      title: 'Storefront UI',
      category: 'Frontend application',
      status: 'Confirmed',
    },
  ],
  dependencies: [
    {
      id: 'DEP-001',
      dependentItem: 'Checkout',
      prerequisiteItem: 'Payment provider choice',
      status: 'Pending decision',
    },
  ],
};

const VALID_TIMELINE = {
  projectSummary: {
    projectName: 'Cake Shop',
    recommendedStack: 'Next.js + PostgreSQL',
    estimationBasis: 'Baseline assumes 1 full-stack developer working 8 hours/day, 5 days/week.',
    calendarTimeNote: 'Calendar duration reflects working weeks excluding client wait delays.',
  },
  overallEstimate: {
    bestCase: {
      duration: 2,
      unit: 'weeks',
      assumptions: ['Requirements confirmed before kickoff.'],
      keyFactors: ['Clear core scope'],
    },
    expected: {
      duration: 3,
      unit: 'weeks',
      assumptions: ['Normal feedback cadence.'],
      keyFactors: ['Catalog and ordering flows'],
    },
    conservative: {
      duration: 4,
      unit: 'weeks',
      assumptions: ['Additional revisions or integration delays.'],
      keyFactors: ['Unresolved payment decision'],
    },
  },
  effortSummary: {
    totalPersonHours: 100,
    totalPersonDays: 12.5,
    workingHoursPerDay: 8,
    workingDaysPerWeek: 5,
  },
  taskEstimates: [
    {
      id: 'TASK-001',
      name: 'Catalog & Storefront UI',
      category: 'Frontend development',
      description: 'Build responsive browsing pages.',
      minimumHours: 16,
      estimatedHours: 24,
      maximumHours: 40,
      relatedRequirementIds: ['FR-001'],
      relatedDeliverableIds: ['DEL-001'],
      dependencyIds: [],
      complexity: 'Moderate',
      confidence: 'Medium',
      scopeClassification: 'Confirmed',
      scopeNote: 'Directly tied to FR-001.',
    },
    {
      id: 'TASK-002',
      name: 'Testing & Deployment',
      category: 'Testing',
      description: 'End-to-end verification and production deploy.',
      minimumHours: 10,
      estimatedHours: 14,
      maximumHours: 24,
      relatedRequirementIds: ['FR-001'],
      relatedDeliverableIds: ['DEL-001'],
      dependencyIds: ['TASK-001'],
      complexity: 'Low',
      confidence: 'Medium',
      scopeClassification: 'Conditional',
      scopeNote: 'Includes optional hosted payment verification pending provider selection.',
    },
  ],
  stageEstimates: [
    {
      stageName: 'Core Development',
      duration: 2,
      unit: 'weeks',
      effortHours: 20,
      taskIds: ['TASK-001'],
      dependencies: [],
      explanation: 'Implements storefront browsing.',
    },
    {
      stageName: 'Testing & Deployment',
      duration: 1,
      unit: 'weeks',
      effortHours: 10,
      taskIds: ['TASK-002'],
      dependencies: ['Core Development'],
      explanation: 'Verifies and deploys storefront.',
    },
  ],
  dependencies: [
    {
      id: 'SCHDEP-001',
      relatedPhase6DependencyId: 'DEP-001',
      description: 'Payment choice blocks final checkout integration.',
      affectedTaskIds: ['TASK-002'],
      timelineImpact: 'Could add 3-5 working days if delayed.',
      status: 'Pending decision',
      requiredAction: 'Confirm payment provider before checkout work.',
    },
  ],
  teamScenarios: [
    {
      teamSize: 1,
      label: '1 Developer',
      duration: 3,
      unit: 'weeks',
      assumedAvailability: '40 hrs/week',
      parallelizationOpportunities: 'Minimal overlap within a single stream.',
      sequentialTasks: 'Database setup precedes UI and testing.',
      coordinationOverhead: 'None.',
      blockingDependencies: 'Payment decision blocks checkout testing.',
    },
    {
      teamSize: 2,
      label: '2 Developers',
      duration: 2,
      unit: 'weeks',
      assumedAvailability: '40 hrs/week per developer',
      parallelizationOpportunities: 'Frontend UI and backend setup run concurrently.',
      sequentialTasks: 'Integration testing follows implementation.',
      coordinationOverhead: 'Daily sync and PR review.',
      blockingDependencies: 'Sequential testing still follows implementation.',
    },
  ],
  assumptions: [
    {
      id: 'ASM-001',
      description: 'Client responds to clarification questions within 2 business days.',
      impactIfIncorrect: 'Delays downstream tasks waiting on decisions.',
      relatedItems: ['DEP-001'],
      confirmed: false,
    },
  ],
  scheduleConcerns: [
    {
      description: 'Unresolved payment provider selection',
      affectedTarget: 'TASK-002',
      impactLevel: 'Medium',
      scheduleImpact: 'May extend final delivery by 3-5 days.',
      mitigation: 'Confirm payment method before checkout development begins.',
    },
  ],
  confidence: {
    level: 'Medium',
    explanation: 'Core browsing is clear, but payment and delivery choices remain open.',
  },
};

describe('timelineCalculator', () => {
  it('computes PERT effort and aggregates person-hours, person-days, and stage rollups', () => {
    // (16 + 4*24 + 40) / 6 = 152 / 6 = 25.33 -> 25.3
    assert.equal(calculatePertHours(16, 24, 40), 25.3);
    // (10 + 4*14 + 24) / 6 = 90 / 6 = 15
    assert.equal(calculatePertHours(10, 14, 24), 15);
    assert.equal(durationToWorkingDays(2, 'weeks'), 10);

    const validated = validateTimelineOutput(VALID_TIMELINE, {
      knownRequirementIds: new Set(['FR-001']),
      knownDeliverableIds: new Set(['DEL-001']),
      knownPhase6DepIds: new Set(['DEP-001']),
    });
    const metrics = calculateTimelineMetrics(validated);

    assert.equal(metrics.effortSummary.totalPersonHours, 40.3);
    assert.equal(metrics.effortSummary.totalMinimumHours, 26);
    assert.equal(metrics.effortSummary.totalMaximumHours, 64);
    assert.equal(metrics.effortSummary.totalPersonDays, 5);
    assert.equal(metrics.effortSummary.scopeBreakdown.confirmedScopeHours, 25.3);
    assert.equal(metrics.effortSummary.scopeBreakdown.conditionalEffortHours, 15);
    assert.equal(metrics.effortSummary.scopeBreakdown.totalWithConditionalHours, 40.3);
    assert.equal(metrics.effortSummary.reconciliation.balanced, true);
    assert.equal(metrics.effortSummary.reconciliation.directEffortWeeks, 1);
    assert.equal(metrics.effortSummary.reconciliation.expectedWorkingDays, 15);
    assert.equal(metrics.effortSummary.reconciliation.expectedCalendarWeeks, 3);
    assert.equal(metrics.effortSummary.reconciliation.scheduleBufferWeeks, 2);
    assert.equal(calculateCriticalPathHours(metrics.taskEstimates), 40.3);
    assert.equal(metrics.effortSummary.reconciliation.criticalPathHours, 40.3);
    assert.equal(metrics.effortSummary.reconciliation.teamScenariosRespectCriticalPath, true);
    assert.equal(metrics.stageEstimates[0].effortHours, 25.3);
    assert.equal(metrics.stageEstimates[1].effortHours, 15);
    assert.equal(metrics.summary.taskCount, 2);
    assert.equal(metrics.summary.conditionalTaskCount, 1);
    assert.equal(metrics.summary.pendingDependencyCount, 1);

    // Verify duplicate stage allocations are deduplicated and unallocated tasks are reassigned.
    const dupStage = structuredClone(VALID_TIMELINE);
    dupStage.stageEstimates[0].taskIds = ['TASK-001', 'TASK-002'];
    dupStage.stageEstimates[1].taskIds = ['TASK-002'];
    const dupMetrics = calculateTimelineMetrics(
      validateTimelineOutput(dupStage, {
        knownRequirementIds: new Set(['FR-001']),
        knownDeliverableIds: new Set(['DEL-001']),
        knownPhase6DepIds: new Set(['DEP-001']),
      })
    );
    assert.equal(dupMetrics.effortSummary.reconciliation.duplicateTasksDeduplicated, 1);
    assert.equal(dupMetrics.effortSummary.reconciliation.balanced, true);
    assert.equal(dupMetrics.effortSummary.reconciliation.taskCountMatches, true);
    assert.equal(dupMetrics.effortSummary.reconciliation.stageEffortSum, 40.3);
    assert.equal(dupMetrics.effortSummary.scopeBreakdown.scopeTotalMatches, true);
    assert.equal(dupMetrics.effortSummary.reconciliation.stageDurationSumWeeks, 3);
    assert.equal(dupMetrics.effortSummary.reconciliation.teamScenariosConsistent, true);

    // Unrequested payment integration tasks are deterministically reclassified to Conditional.
    const unrequestedPay = structuredClone(VALID_TIMELINE);
    unrequestedPay.taskEstimates[0].name = 'Online Payment Gateway Integration';
    unrequestedPay.taskEstimates[0].description = 'Integrate hosted payment gateway.';
    unrequestedPay.taskEstimates[0].scopeClassification = 'Confirmed';
    const reclassified = calculateTimelineMetrics(
      validateTimelineOutput(unrequestedPay, {
        knownRequirementIds: new Set(['FR-001']),
        knownDeliverableIds: new Set(['DEL-001']),
        knownPhase6DepIds: new Set(['DEP-001']),
      }),
      { projectDescription: 'Create a website where customers browse cakes and place orders.' }
    );
    assert.equal(reclassified.taskEstimates[0].scopeClassification, 'Conditional');
    assert.equal(reclassified.effortSummary.scopeBreakdown.confirmedOnlyHours, 0);
    assert.equal(reclassified.effortSummary.scopeBreakdown.conditionalEffortHours, 40.3);
  });

  it('normalizes inverted overall scenario ordering monotonically', () => {
    const inverted = structuredClone(VALID_TIMELINE);
    inverted.overallEstimate.bestCase.duration = 5;
    inverted.overallEstimate.expected.duration = 3;
    inverted.overallEstimate.conservative.duration = 2;

    const validated = validateTimelineOutput(inverted, {
      knownRequirementIds: new Set(['FR-001']),
      knownDeliverableIds: new Set(['DEL-001']),
      knownPhase6DepIds: new Set(['DEP-001']),
    });
    const metrics = calculateTimelineMetrics(validated);
    assert.ok(
      metrics.overallEstimate.bestCase.duration <= metrics.overallEstimate.expected.duration
    );
    assert.ok(
      metrics.overallEstimate.expected.duration <= metrics.overallEstimate.conservative.duration
    );
  });
});

describe('validateTimelineRequest & validateTimelineOutput', () => {
  it('validates request context and accepts empty optional arrays', () => {
    const req = validateTimelineRequest({
      projectName: 'Cake Shop',
      projectDescription: 'Create a modern e-commerce website for my homemade cake shop.',
      requirements: SAMPLE_REQUIREMENTS,
      scopeAnalysis: SAMPLE_SCOPE,
    });
    assert.equal(req.knownRequirementIds.has('FR-001'), true);
    assert.equal(req.knownDeliverableIds.has('DEL-001'), true);
    assert.equal(req.knownPhase6DepIds.has('DEP-001'), true);

    const empty = structuredClone(VALID_TIMELINE);
    empty.taskEstimates = [];
    empty.stageEstimates = [];
    empty.dependencies = [];
    empty.teamScenarios = [];
    empty.assumptions = [];
    empty.scheduleConcerns = [];
    const validated = validateTimelineOutput(empty);
    const metrics = calculateTimelineMetrics(validated);
    assert.equal(metrics.effortSummary.totalPersonHours, 0);
  });

  it('rejects duplicate IDs, invalid ranges, self-cycles, bad refs, and bad enums', () => {
    const opts = {
      knownRequirementIds: new Set(['FR-001']),
      knownDeliverableIds: new Set(['DEL-001']),
      knownPhase6DepIds: new Set(['DEP-001']),
    };

    const dupTask = structuredClone(VALID_TIMELINE);
    dupTask.taskEstimates[1].id = 'TASK-001';
    assert.throws(() => validateTimelineOutput(dupTask, opts), { code: 'AI_INVALID_RESPONSE' });

    const badRange = structuredClone(VALID_TIMELINE);
    badRange.taskEstimates[0].minimumHours = 30;
    assert.throws(() => validateTimelineOutput(badRange, opts), { code: 'AI_INVALID_RESPONSE' });

    const selfDep = structuredClone(VALID_TIMELINE);
    selfDep.taskEstimates[0].dependencyIds = ['TASK-001'];
    assert.throws(() => validateTimelineOutput(selfDep, opts), { code: 'AI_INVALID_RESPONSE' });

    const badReqRef = structuredClone(VALID_TIMELINE);
    badReqRef.taskEstimates[0].relatedRequirementIds = ['FR-999'];
    assert.throws(() => validateTimelineOutput(badReqRef, opts), { code: 'AI_INVALID_RESPONSE' });

    const badDelRef = structuredClone(VALID_TIMELINE);
    badDelRef.taskEstimates[0].relatedDeliverableIds = ['DEL-999'];
    assert.throws(() => validateTimelineOutput(badDelRef, opts), { code: 'AI_INVALID_RESPONSE' });

    const badP6Dep = structuredClone(VALID_TIMELINE);
    badP6Dep.dependencies[0].relatedPhase6DependencyId = 'DEP-999';
    assert.throws(() => validateTimelineOutput(badP6Dep, opts), { code: 'AI_INVALID_RESPONSE' });

    const badConfidence = structuredClone(VALID_TIMELINE);
    badConfidence.confidence.level = 'Very High';
    assert.throws(() => validateTimelineOutput(badConfidence, opts), {
      code: 'AI_INVALID_RESPONSE',
    });

    const badUnit = structuredClone(VALID_TIMELINE);
    badUnit.overallEstimate.expected.unit = 'months';
    assert.throws(() => validateTimelineOutput(badUnit, opts), { code: 'AI_INVALID_RESPONSE' });

    const badScope = structuredClone(VALID_TIMELINE);
    badScope.taskEstimates[0].scopeClassification = 'Assumed';
    assert.throws(() => validateTimelineOutput(badScope, opts), { code: 'AI_INVALID_RESPONSE' });
  });
});

describe('estimateProjectTimeline & Worker route', () => {
  it('calls shared Gemini provider and attaches deterministic PERT metrics', async () => {
    const fakeFetch = async () =>
      new Response(
        JSON.stringify({
          status: 'completed',
          steps: [
            {
              type: 'model_output',
              content: [{ type: 'text', text: JSON.stringify(VALID_TIMELINE) }],
            },
          ],
        }),
        { status: 200 }
      );

    const res = await estimateProjectTimeline({
      projectName: 'Cake Shop',
      projectDescription: 'Create a modern e-commerce website for my homemade cake shop.',
      requirements: SAMPLE_REQUIREMENTS,
      scopeAnalysis: SAMPLE_SCOPE,
      env: { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.5-flash-lite' },
      fetchImpl: fakeFetch,
    });
    assert.equal(res.timelineAnalysis.effortSummary.totalPersonHours, 40.3);
    assert.equal(res.timelineAnalysis.summary.confidenceLevel, 'Medium');
  });

  it('returns 405 on GET, 400 on short description, and 500 without API key', async () => {
    const getRes = await worker.fetch(new Request('http://local/api/estimate-timeline'), {}, {});
    assert.equal(getRes.status, 405);
    assert.equal(getRes.headers.get('Allow'), 'POST');

    const badRes = await worker.fetch(
      new Request('http://local/api/estimate-timeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectDescription: 'short' }),
      }),
      { APP_ENV: 'test' },
      {}
    );
    assert.equal(badRes.status, 400);

    const noKeyRes = await worker.fetch(
      new Request('http://local/api/estimate-timeline', {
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
