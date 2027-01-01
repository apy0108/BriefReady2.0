import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../index.js';
import { generateProjectArchitecture } from '../services/architectureGenerator.js';
import {
  validateArchitectureOutput,
  validateArchitectureRequest,
} from '../validators/architectureSchema.js';
import {
  compileFlowchartFromGraph,
  extractAndSanitizeMermaidSource,
  validateMermaidSyntax,
} from '../validators/mermaidValidator.js';

const VALID_ARCH = {
  status: 'generated',
  title: 'Cake Shop System Architecture',
  summary: 'Web storefront with catalog UI and order endpoint.',
  mermaidSource:
    'flowchart TD\n  U["Customer"] --> UI["Cake Catalog UI"]\n  UI --> API["Order API"]',
  components: [
    {
      name: 'Cake Catalog UI',
      role: 'Browse available cakes.',
      technology: 'React',
      relatedRequirementIds: ['FR-001'],
    },
  ],
  notes: ['Payment provider selection remains pending.'],
};

describe('validateArchitectureRequest & validateArchitectureOutput', () => {
  it('validates generated architecture and rejects unsafe Mermaid directives', () => {
    const req = validateArchitectureRequest({
      projectName: 'Cake Shop',
      projectDescription: 'Create an e-commerce website for my homemade cake shop.',
      requirements: { functional: [{ id: 'FR-001', title: 'Browse Cakes' }] },
    });
    assert.equal(req.knownRequirementIds.has('FR-001'), true);

    const ok = validateArchitectureOutput(VALID_ARCH, {
      knownRequirementIds: new Set(['FR-001']),
    });
    assert.equal(ok.status, 'generated');
    assert.equal(ok.components[0].name, 'Cake Catalog UI');

    // Blocks %%{init} directive
    const initBad = structuredClone(VALID_ARCH);
    initBad.mermaidSource = '%%{init: {"theme": "dark"}}%%\nflowchart TD\n  A --> B';
    assert.throws(() => validateArchitectureOutput(initBad), { code: 'AI_INVALID_RESPONSE' });

    // Blocks <script> tags
    const scriptBad = structuredClone(VALID_ARCH);
    scriptBad.mermaidSource = 'flowchart TD\n  A["<script>alert(1)</script>"] --> B["DB"]';
    assert.throws(() => validateArchitectureOutput(scriptBad), { code: 'AI_INVALID_RESPONSE' });

    // Blocks click callbacks
    const clickBad = structuredClone(VALID_ARCH);
    clickBad.mermaidSource = 'flowchart TD\n  A --> B\n  click A callback';
    assert.throws(() => validateArchitectureOutput(clickBad), { code: 'AI_INVALID_RESPONSE' });

    // Accepts insufficient_information cleanly with empty mermaidSource
    const insufficient = validateArchitectureOutput({
      status: 'insufficient_information',
      title: 'Insufficient Technical Detail',
      summary: 'Input lacks platform and core feature details.',
      mermaidSource: '',
      components: [],
      notes: ['Clarify whether this is a web or mobile app.'],
    });
    assert.equal(insufficient.status, 'insufficient_information');
    assert.equal(insufficient.mermaidSource, '');
  });

  it('rejects truncated/malformed Mermaid and strips markdown fences', () => {
    // Exact real-world failure mode reproduced from Gemini structured output truncation
    const truncated = structuredClone(VALID_ARCH);
    truncated.mermaidSource = 'flowchart TD\n  Teacher[';
    assert.throws(() => validateArchitectureOutput(truncated), { code: 'AI_INVALID_RESPONSE' });

    const unclosedQuote = validateMermaidSyntax('flowchart TD\n  A["Teacher Portal');
    assert.equal(unclosedQuote.valid, false);

    const unclosedEdge = validateMermaidSyntax('flowchart TD\n  A["Teacher"] -->|"Submit B');
    assert.equal(unclosedEdge.valid, false);

    const unquotedParens = validateMermaidSyntax('flowchart TD\n  A[Teacher (Web)] --> B["API"]');
    assert.equal(unquotedParens.valid, false);

    const unclosedSubgraph = validateMermaidSyntax(
      'flowchart TD\n  subgraph G["Layer"]\n    A["Portal"]'
    );
    assert.equal(unclosedSubgraph.valid, false);

    const fenced = '```mermaid\nflowchart TD\n  A["Teacher Portal"] --> B["API"]\n```';
    assert.equal(
      extractAndSanitizeMermaidSource(fenced),
      'flowchart TD\n  A["Teacher Portal"] --> B["API"]'
    );
    const fencedOk = validateArchitectureOutput({ ...VALID_ARCH, mermaidSource: fenced });
    assert.equal(fencedOk.mermaidSource, 'flowchart TD\n  A["Teacher Portal"] --> B["API"]');
  });

  it('compiles structured graph nodes and edges deterministically into valid Mermaid', () => {
    const compiled = compileFlowchartFromGraph({
      direction: 'TD',
      nodes: [
        { id: 'end', label: 'Teacher "Admin" Portal (Web)', shape: 'rect', group: 'Clients' },
        { id: 'student_pwa', label: 'Student PWA', shape: 'rounded', group: 'Clients' },
        { id: 'api', label: 'Exam & Grading API', shape: 'rect', group: '' },
        { id: 'db', label: 'Exams / Users DB', shape: 'database', group: '' },
      ],
      edges: [
        { from: 'end', to: 'api', label: 'Schedule & Grade' },
        { from: 'student_pwa', to: 'api', label: 'Sync Submissions' },
        { from: 'api', to: 'db', label: 'Persist Data' },
        { from: 'api', to: 'db', label: 'Persist Data' }, // duplicate filtered
      ],
    });
    assert.equal(compiled.valid, true);
    assert.match(compiled.mermaidSource, /^flowchart TD/);
    assert.match(compiled.mermaidSource, /node_end\["Teacher #quot;Admin#quot; Portal \(Web\)"\]/);
    assert.match(compiled.mermaidSource, /subgraph group_1\["Clients"\]/);
    assert.match(compiled.mermaidSource, /db\[\("Exams \/ Users DB"\)\]/);
    assert.equal(compiled.edgeCount, 3);
  });
});

describe('generateProjectArchitecture & Worker route', () => {
  it('calls shared Gemini provider and validates Mermaid output', async () => {
    const fakeFetch = async () =>
      new Response(
        JSON.stringify({
          status: 'completed',
          steps: [
            {
              type: 'model_output',
              content: [{ type: 'text', text: JSON.stringify(VALID_ARCH) }],
            },
          ],
        }),
        { status: 200 }
      );

    const res = await generateProjectArchitecture({
      projectName: 'Cake Shop',
      projectDescription: 'Create an e-commerce website for my homemade cake shop.',
      requirements: { functional: [{ id: 'FR-001', title: 'Browse Cakes' }] },
      env: { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.5-flash-lite' },
      fetchImpl: fakeFetch,
    });
    assert.equal(res.architecture.status, 'generated');
    assert.match(res.architecture.mermaidSource, /Cake Catalog UI/);
  });

  it('accepts structured Gemini nodes/edges response and outputs valid Mermaid source', async () => {
    const structuredPayload = {
      status: 'generated',
      title: 'Online Examination Platform Architecture',
      summary: 'Teacher portal, offline-capable student PWA, API service, and database.',
      direction: 'TD',
      nodes: [
        { id: 'teacher_portal', label: 'Teacher Portal', shape: 'rect', group: 'Clients' },
        { id: 'student_pwa', label: 'Student PWA (Offline)', shape: 'rect', group: 'Clients' },
        { id: 'local_storage', label: 'Browser IndexedDB', shape: 'database', group: 'Clients' },
        { id: 'api_service', label: 'Exam & Grading API', shape: 'rect', group: 'Backend' },
        { id: 'exam_db', label: 'Relational Database', shape: 'database', group: 'Backend' },
      ],
      edges: [
        { from: 'teacher_portal', to: 'api_service', label: 'Create Exams' },
        { from: 'student_pwa', to: 'local_storage', label: 'Cache Offline' },
        { from: 'student_pwa', to: 'api_service', label: 'Sync Answers' },
        { from: 'api_service', to: 'exam_db', label: 'Store Results' },
      ],
      components: [
        {
          name: 'Teacher Portal',
          role: 'Create questions and schedule exams.',
          technology: 'Web Frontend',
          relatedRequirementIds: [],
        },
      ],
      notes: ['Database vendor selection remains pending.'],
    };

    const fakeFetch = async () =>
      new Response(
        JSON.stringify({
          status: 'completed',
          steps: [
            {
              type: 'model_output',
              content: [{ type: 'text', text: JSON.stringify(structuredPayload) }],
            },
          ],
        }),
        { status: 200 }
      );

    const res = await generateProjectArchitecture({
      projectName: 'Online Examination Platform',
      projectDescription:
        'Build an online examination platform with teacher portal and student PWA.',
      env: { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.5-flash-lite' },
      fetchImpl: fakeFetch,
    });
    assert.equal(res.architecture.status, 'generated');
    assert.match(res.architecture.mermaidSource, /teacher_portal\["Teacher Portal"\]/);
    assert.match(res.architecture.mermaidSource, /student_pwa\["Student PWA \(Offline\)"\]/);
    assert.match(res.architecture.mermaidSource, /exam_db\[\("Relational Database"\)\]/);
  });

  it('returns 405 on GET, 400 on short description, and 500 without API key', async () => {
    const getRes = await worker.fetch(
      new Request('http://local/api/generate-architecture'),
      {},
      {}
    );
    assert.equal(getRes.status, 405);
    assert.equal(getRes.headers.get('Allow'), 'POST');

    const badRes = await worker.fetch(
      new Request('http://local/api/generate-architecture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectDescription: 'short' }),
      }),
      { APP_ENV: 'test' },
      {}
    );
    assert.equal(badRes.status, 400);

    const noKeyRes = await worker.fetch(
      new Request('http://local/api/generate-architecture', {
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
