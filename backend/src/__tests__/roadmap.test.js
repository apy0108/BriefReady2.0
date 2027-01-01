import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../index.js';
import { generateProjectRoadmap } from '../services/roadmapAnalyzer.js';
import {
  detectDependencyCycle,
  finalizeRoadmapSchedule,
  reconcileDecisionsAndDependencies,
} from '../services/roadmapScheduler.js';
import { validateRoadmapOutput, validateRoadmapRequest } from '../validators/roadmapSchema.js';

const SAMPLE_REQUIREMENTS = {
  functional: [
    {
      id: 'FR-001',
      title: 'Browse Cakes',
      description: 'Browse available cakes.',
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
    { id: 'DEL-002', title: 'Deployment Setup', category: 'Deployment', status: 'Confirmed' },
  ],
};

const SAMPLE_TIMELINE = {
  overallEstimate: {
    bestCase: { duration: 2, unit: 'weeks' },
    expected: { duration: 3, unit: 'weeks' },
    conservative: { duration: 4, unit: 'weeks' },
  },
  effortSummary: { totalPersonHours: 64, totalPersonDays: 8 },
  taskEstimates: [
    {
      id: 'TASK-001',
      name: 'Build Storefront UI',
      estimatedHours: 40,
      scopeClassification: 'Confirmed',
    },
    {
      id: 'TASK-002',
      name: 'Deploy Application',
      estimatedHours: 24,
      scopeClassification: 'Directly implied',
    },
  ],
};

const VALID_ROADMAP = {
  projectSummary: {
    projectName: 'Cake Shop',
    recommendedStack: 'Next.js + PostgreSQL',
    overview: 'Two-milestone delivery covering storefront and deployment.',
    sequencingRationale: 'Build storefront before deploying production assets.',
  },
  milestones: [
    {
      milestoneId: 'MS-001',
      name: 'Storefront Implementation',
      objective: 'Complete customer-facing cake browsing.',
      description: 'Implement catalog and layout.',
      sequence: 1,
      startPeriod: 'Week 1',
      endPeriod: 'Week 2',
      duration: 2,
      durationUnit: 'weeks',
      taskIds: ['RD-001'],
      deliverableIds: ['DEL-001'],
      acceptanceCriteria: ['Customers can view available cakes on the catalog page.'],
      completionDefinition: 'Storefront merged and reviewed.',
      dependencies: [],
      notes: '',
    },
    {
      milestoneId: 'MS-002',
      name: 'Deployment & Verification',
      objective: 'Launch storefront to production hosting.',
      description: 'Configure hosting and run smoke checks.',
      sequence: 2,
      startPeriod: 'Week 2',
      endPeriod: 'Week 3',
      duration: 1,
      durationUnit: 'weeks',
      taskIds: ['RD-002'],
      deliverableIds: ['DEL-002'],
      acceptanceCriteria: ['Application loads cleanly at production URL.'],
      completionDefinition: 'Production launch verified.',
      dependencies: ['MS-001'],
      notes: '',
    },
  ],
  tasks: [
    {
      taskId: 'RD-001',
      name: 'Build Storefront UI',
      description: 'Create responsive cake browsing pages.',
      milestoneId: 'MS-001',
      sourceTimelineTaskId: 'TASK-001',
      isAdditionalTask: false,
      additionalTaskReason: '',
      requirementIds: ['FR-001'],
      deliverableIds: ['DEL-001'],
      dependencyIds: [],
      priority: 'High',
      sequence: 1,
      expectedOutput: 'Catalog pages.',
      completionCriteria: ['Catalog displays cakes cleanly on mobile and desktop.'],
    },
    {
      taskId: 'RD-002',
      name: 'Deploy Application',
      description: 'Deploy and verify live site.',
      milestoneId: 'MS-002',
      sourceTimelineTaskId: 'TASK-002',
      isAdditionalTask: false,
      additionalTaskReason: '',
      requirementIds: [],
      deliverableIds: ['DEL-002'],
      dependencyIds: ['RD-001'],
      priority: 'Medium',
      sequence: 2,
      expectedOutput: 'Live deployment.',
      completionCriteria: ['Smoke checks pass.'],
    },
  ],
  parallelWorkGroups: [],
  externalDependencies: [],
  unresolvedDecisions: [
    {
      id: 'DEC-001',
      description: 'Confirm whether online payment gateway is required.',
      affectedMilestoneId: 'MS-002',
      affectedTaskIds: ['RD-002'],
      status: 'Pending decision',
      requiredAction: 'Client confirms payment requirement.',
      scheduleImpact: 'Adds payment integration task if approved.',
    },
  ],
  scheduleNotes: ['Aligned to Phase 8 3-week expected baseline.'],
};

describe('roadmapScheduler', () => {
  it('detects task and milestone circular dependencies', () => {
    const cycle = detectDependencyCycle(
      [
        { taskId: 'RD-1', dependencyIds: ['RD-2'] },
        { taskId: 'RD-2', dependencyIds: ['RD-1'] },
      ],
      'taskId',
      'dependencyIds'
    );
    assert.ok(cycle);

    const noCycle = detectDependencyCycle(
      [
        { taskId: 'RD-1', dependencyIds: [] },
        { taskId: 'RD-2', dependencyIds: ['RD-1'] },
      ],
      'taskId',
      'dependencyIds'
    );
    assert.equal(noCycle, null);

    const cyclicRoadmap = structuredClone(VALID_ROADMAP);
    cyclicRoadmap.tasks[0].dependencyIds = ['RD-002'];
    const validated = validateRoadmapOutput(cyclicRoadmap, {
      knownRequirementIds: new Set(['FR-001']),
      knownDeliverableIds: new Set(['DEL-001', 'DEL-002']),
      knownTimelineTaskIds: new Set(['TASK-001', 'TASK-002']),
    });
    assert.throws(() => finalizeRoadmapSchedule(validated), { code: 'AI_INVALID_RESPONSE' });
  });

  it('preserves Phase 8 baseline estimates, builds Gantt bars, and flags unmapped deliverables', () => {
    const validated = validateRoadmapOutput(VALID_ROADMAP, {
      knownRequirementIds: new Set(['FR-001']),
      knownDeliverableIds: new Set(['DEL-001', 'DEL-002']),
      knownTimelineTaskIds: new Set(['TASK-001', 'TASK-002']),
    });
    const finalized = finalizeRoadmapSchedule(validated, {
      knownRequirementIds: new Set(['FR-001']),
      knownDeliverableIds: new Set(['DEL-001', 'DEL-002', 'DEL-003']),
      timelineAnalysis: SAMPLE_TIMELINE,
    });

    assert.equal(finalized.projectSummary.expectedDuration, 3);
    assert.equal(finalized.projectSummary.totalEffortHours, 64);
    assert.equal(finalized.tasks[0].estimatedHours, 40);
    assert.equal(finalized.gantt.bars.length, 2);
    assert.deepEqual(finalized.validation.unmappedDeliverables, ['DEL-003']);
    assert.equal(finalized.validation.warnings.length, 1);
    assert.equal(finalized.validation.hasCircularDependencies, false);
  });

  it('deduplicates overlapping decisions and external prerequisites into canonical records', () => {
    const reconciled = reconcileDecisionsAndDependencies(
      [
        {
          id: 'DEC-001',
          description: 'Weather Data Provider and Scope Selection',
          category: 'Client decision',
          affectedMilestoneId: 'MS-001',
          affectedTaskIds: ['RD-001'],
          status: 'Pending decision',
          requiredAction: 'Select weather API provider.',
          scheduleImpact: 'Blocks weather integration.',
        },
        {
          id: 'DEC-002',
          description: 'Disease Identification Mechanism Selection',
          category: 'Client decision',
          affectedMilestoneId: 'MS-002',
          affectedTaskIds: ['RD-002'],
          status: 'Pending decision',
          requiredAction: 'Choose ML model or rules approach.',
          scheduleImpact: 'Blocks disease module.',
        },
      ],
      [
        {
          id: 'EXT-001',
          description: 'Weather Data Provider and API Access Setup',
          category: 'External dependency',
          relatedDecisionId: null,
          affectedMilestoneId: 'MS-001',
          affectedTaskIds: ['RD-001', 'RD-003'],
          status: 'External prerequisite',
          requiredAction: 'Provision API credentials.',
          scheduleImpact: 'Delays integration testing.',
        },
        {
          id: 'EXT-002',
          description: 'Disease Identification Mechanism',
          category: 'External dependency',
          relatedDecisionId: 'DEC-002',
          affectedMilestoneId: 'MS-002',
          affectedTaskIds: ['RD-002'],
          status: 'External prerequisite',
          requiredAction: 'Prepare model dataset.',
          scheduleImpact: 'Delays AI validation.',
        },
        {
          id: 'EXT-003',
          description: 'Play Store Developer Account Approval',
          category: 'External dependency',
          relatedDecisionId: null,
          affectedMilestoneId: 'MS-003',
          affectedTaskIds: ['RD-004'],
          status: 'External prerequisite',
          requiredAction: 'Verify store account.',
          scheduleImpact: 'Blocks store submission.',
        },
      ]
    );

    assert.equal(reconciled.unresolvedDecisions.length, 2);
    assert.equal(reconciled.externalDependencies.length, 1);
    assert.equal(reconciled.counts.totalCanonicalItems, 3);
    assert.equal(reconciled.counts.linkedPrerequisiteCount, 2);
    assert.deepEqual(reconciled.unresolvedDecisions[0].affectedTaskIds, ['RD-001', 'RD-003']);
    assert.equal(reconciled.unresolvedDecisions[0].linkedPrerequisites[0].id, 'EXT-001');
    assert.equal(reconciled.unresolvedDecisions[1].linkedPrerequisites[0].id, 'EXT-002');
    assert.equal(reconciled.externalDependencies[0].id, 'EXT-003');
  });
});

describe('validateRoadmapRequest & validateRoadmapOutput', () => {
  it('validates request context and accepts empty optional arrays', () => {
    const req = validateRoadmapRequest({
      projectName: 'Cake Shop',
      projectDescription: 'Create a modern e-commerce website for my homemade cake shop.',
      requirements: SAMPLE_REQUIREMENTS,
      scopeAnalysis: SAMPLE_SCOPE,
      timelineAnalysis: SAMPLE_TIMELINE,
    });
    assert.equal(req.knownDeliverableIds.has('DEL-001'), true);
    assert.equal(req.knownTimelineTaskIds.has('TASK-001'), true);

    const empty = structuredClone(VALID_ROADMAP);
    empty.milestones = [];
    empty.tasks = [];
    empty.unresolvedDecisions = [];
    const validated = validateRoadmapOutput(empty);
    assert.deepEqual(validated.milestones, []);
  });

  it('rejects duplicate IDs, bad refs, self-cycles, and invalid priority/duration', () => {
    const opts = {
      knownRequirementIds: new Set(['FR-001']),
      knownDeliverableIds: new Set(['DEL-001', 'DEL-002']),
      knownTimelineTaskIds: new Set(['TASK-001', 'TASK-002']),
    };

    const dupMs = structuredClone(VALID_ROADMAP);
    dupMs.milestones[1].milestoneId = 'MS-001';
    assert.throws(() => validateRoadmapOutput(dupMs, opts), { code: 'AI_INVALID_RESPONSE' });

    const badTaskRef = structuredClone(VALID_ROADMAP);
    badTaskRef.tasks[0].sourceTimelineTaskId = 'TASK-999';
    assert.throws(() => validateRoadmapOutput(badTaskRef, opts), { code: 'AI_INVALID_RESPONSE' });

    const badDelRef = structuredClone(VALID_ROADMAP);
    badDelRef.milestones[0].deliverableIds = ['DEL-999'];
    assert.throws(() => validateRoadmapOutput(badDelRef, opts), { code: 'AI_INVALID_RESPONSE' });

    const selfDep = structuredClone(VALID_ROADMAP);
    selfDep.tasks[0].dependencyIds = ['RD-001'];
    assert.throws(() => validateRoadmapOutput(selfDep, opts), { code: 'AI_INVALID_RESPONSE' });

    const badPriority = structuredClone(VALID_ROADMAP);
    badPriority.tasks[0].priority = 'Urgent';
    assert.throws(() => validateRoadmapOutput(badPriority, opts), { code: 'AI_INVALID_RESPONSE' });
  });
});

describe('generateProjectRoadmap & Worker route', () => {
  it('calls shared Gemini provider and preserves Phase 8 baseline estimates', async () => {
    const fakeFetch = async () =>
      new Response(
        JSON.stringify({
          status: 'completed',
          steps: [
            {
              type: 'model_output',
              content: [{ type: 'text', text: JSON.stringify(VALID_ROADMAP) }],
            },
          ],
        }),
        { status: 200 }
      );

    const res = await generateProjectRoadmap({
      projectName: 'Cake Shop',
      projectDescription: 'Create a modern e-commerce website for my homemade cake shop.',
      requirements: SAMPLE_REQUIREMENTS,
      scopeAnalysis: SAMPLE_SCOPE,
      timelineAnalysis: SAMPLE_TIMELINE,
      env: { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.5-flash-lite' },
      fetchImpl: fakeFetch,
    });
    assert.equal(res.roadmapAnalysis.summary.milestoneCount, 2);
    assert.equal(res.roadmapAnalysis.projectSummary.totalEffortHours, 64);
  });

  it('returns 405 on GET, 400 on short description, and 500 without API key', async () => {
    const getRes = await worker.fetch(new Request('http://local/api/generate-roadmap'), {}, {});
    assert.equal(getRes.status, 405);
    assert.equal(getRes.headers.get('Allow'), 'POST');

    const badRes = await worker.fetch(
      new Request('http://local/api/generate-roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectDescription: 'short' }),
      }),
      { APP_ENV: 'test' },
      {}
    );
    assert.equal(badRes.status, 400);

    const noKeyRes = await worker.fetch(
      new Request('http://local/api/generate-roadmap', {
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
