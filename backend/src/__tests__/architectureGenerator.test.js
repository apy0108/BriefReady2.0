import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../index.js';
import { generateProjectArchitecture } from '../services/architectureGenerator.js';
import {
  validateArchitectureOutput,
  validateArchitectureRequest,
} from '../validators/architectureSchema.js';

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
