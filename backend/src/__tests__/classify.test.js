import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getGeminiConfig } from '../config/env.js';
import worker from '../index.js';
import { extractGeminiText, generateStructuredJson } from '../services/geminiProvider.js';
import {
  CLASSIFICATION_LIMITS,
  CLASSIFICATION_RESPONSE_SCHEMA,
  validateClassificationOutput,
  validateClassifyRequest,
} from '../validators/classificationSchema.js';

const VALID_SAMPLE = {
  primaryCategory: 'E-commerce',
  secondaryCategory: 'Web Application',
  projectType: 'Online Store',
  summary: 'An online store for selling cakes with ordering and payments.',
  mainPurpose: 'Enable customers to browse cakes and place orders online.',
  platform: ['Web'],
  confidence: 0.92,
  evidence: ['User requested an e-commerce website with ordering and payment.'],
  uncertainties: [],
};

describe('validateClassifyRequest', () => {
  it('accepts valid request with optional projectName', () => {
    const res = validateClassifyRequest({
      projectName: '  Cake Shop  ',
      projectDescription: '  Create an e-commerce website for selling cakes online.  ',
    });
    assert.equal(res.projectName, 'Cake Shop');
    assert.equal(res.projectDescription, 'Create an e-commerce website for selling cakes online.');
  });

  it('rejects missing, empty, too-short, and oversized descriptions', () => {
    assert.throws(() => validateClassifyRequest(null), { code: 'VALIDATION_ERROR' });
    assert.throws(() => validateClassifyRequest({}), { code: 'VALIDATION_ERROR' });
    assert.throws(() => validateClassifyRequest({ projectDescription: '   ' }), {
      code: 'VALIDATION_ERROR',
    });
    assert.throws(() => validateClassifyRequest({ projectDescription: 'too short' }), {
      code: 'VALIDATION_ERROR',
    });
    assert.throws(
      () =>
        validateClassifyRequest({
          projectDescription: 'x'.repeat(CLASSIFICATION_LIMITS.maxDescriptionChars + 1),
        }),
      { code: 'VALIDATION_ERROR' }
    );
  });

  it('rejects invalid projectName types and excessive length', () => {
    assert.throws(
      () =>
        validateClassifyRequest({
          projectName: 123,
          projectDescription: 'Build a web app for booking local services.',
        }),
      { code: 'VALIDATION_ERROR' }
    );
    assert.throws(
      () =>
        validateClassifyRequest({
          projectName: 'n'.repeat(CLASSIFICATION_LIMITS.maxProjectNameChars + 1),
          projectDescription: 'Build a web app for booking local services.',
        }),
      { code: 'VALIDATION_ERROR' }
    );
  });
});

describe('validateClassificationOutput', () => {
  it('accepts a valid structured classification', () => {
    const result = validateClassificationOutput(VALID_SAMPLE);
    assert.equal(result.primaryCategory, 'E-commerce');
    assert.equal(result.secondaryCategory, 'Web Application');
    assert.equal(result.confidence, 0.92);
  });

  it('nulls out secondaryCategory when equal to primaryCategory', () => {
    const result = validateClassificationOutput({
      ...VALID_SAMPLE,
      secondaryCategory: 'E-commerce',
    });
    assert.equal(result.secondaryCategory, null);
  });

  it('rejects invalid categories, out-of-range confidence, and missing fields', () => {
    assert.throws(
      () => validateClassificationOutput({ ...VALID_SAMPLE, primaryCategory: 'Invented' }),
      { code: 'AI_INVALID_RESPONSE' }
    );
    assert.throws(
      () => validateClassificationOutput({ ...VALID_SAMPLE, secondaryCategory: 'Bad' }),
      { code: 'AI_INVALID_RESPONSE' }
    );
    assert.throws(() => validateClassificationOutput({ ...VALID_SAMPLE, confidence: 1.5 }), {
      code: 'AI_INVALID_RESPONSE',
    });
    assert.throws(() => validateClassificationOutput({ ...VALID_SAMPLE, confidence: -0.1 }), {
      code: 'AI_INVALID_RESPONSE',
    });
    assert.throws(() => validateClassificationOutput({ ...VALID_SAMPLE, platform: [] }), {
      code: 'AI_INVALID_RESPONSE',
    });
    assert.throws(() => validateClassificationOutput({ ...VALID_SAMPLE, summary: '' }), {
      code: 'AI_INVALID_RESPONSE',
    });
    assert.throws(() => validateClassificationOutput(null), { code: 'AI_INVALID_RESPONSE' });
  });
});

describe('extractGeminiText', () => {
  it('extracts text from modern Interactions steps payload', () => {
    const text = extractGeminiText({
      status: 'completed',
      steps: [
        { type: 'user_input', content: [{ type: 'text', text: 'prompt' }] },
        { type: 'thought', content: [{ type: 'thought', text: 'reasoning' }] },
        { type: 'model_output', content: [{ type: 'text', text: '{"ok":true}' }] },
      ],
    });
    assert.equal(text, '{"ok":true}');
  });

  it('rejects incomplete or empty payloads', () => {
    assert.throws(() => extractGeminiText({ status: 'failed', steps: [] }), {
      code: 'AI_INVALID_RESPONSE',
    });
    assert.throws(() => extractGeminiText({ status: 'completed', steps: [] }), {
      code: 'AI_INVALID_RESPONSE',
    });
  });
});

describe('geminiProvider request & error handling', () => {
  const baseConfig = {
    apiKey: 'secret-test-key-never-leak',
    model: 'gemini-3.5-flash-lite',
    endpointUrl: 'https://generativelanguage.googleapis.com/v1beta/interactions',
    timeoutMs: 5000,
    maxRetries: 1,
  };

  it('sends x-goog-api-key header, store: false, no deprecated sampling params', async () => {
    let capturedUrl = '';
    let capturedOptions = null;

    const fakeFetch = async (url, options) => {
      capturedUrl = url;
      capturedOptions = options;
      return new Response(
        JSON.stringify({
          status: 'completed',
          steps: [
            {
              type: 'model_output',
              content: [{ type: 'text', text: JSON.stringify(VALID_SAMPLE) }],
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const res = await generateStructuredJson({
      geminiConfig: baseConfig,
      systemInstruction: 'Classify strictly.',
      input: 'Build a cake shop website.',
      schema: CLASSIFICATION_RESPONSE_SCHEMA,
      fetchImpl: fakeFetch,
    });

    assert.equal(capturedUrl, baseConfig.endpointUrl);
    assert.equal(capturedOptions.headers['x-goog-api-key'], baseConfig.apiKey);
    const parsedBody = JSON.parse(capturedOptions.body);
    assert.equal(parsedBody.model, 'gemini-3.5-flash-lite');
    assert.equal(parsedBody.store, false);
    assert.equal(parsedBody.generation_config.temperature, undefined);
    assert.equal(parsedBody.generation_config.top_p, undefined);
    assert.equal(parsedBody.generation_config.top_k, undefined);
    assert.equal(parsedBody.response_format.type, 'text');
    assert.equal(parsedBody.response_format.mime_type, 'application/json');
    assert.equal(res.data.primaryCategory, 'E-commerce');
  });

  it('retries transient 503 once and succeeds on second attempt', async () => {
    let calls = 0;
    const fakeFetch = async () => {
      calls += 1;
      if (calls === 1) {
        return new Response('temporary outage', {
          status: 503,
          headers: { 'Retry-After': '0' },
        });
      }
      return new Response(
        JSON.stringify({
          status: 'completed',
          steps: [
            {
              type: 'model_output',
              content: [{ type: 'text', text: JSON.stringify(VALID_SAMPLE) }],
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const res = await generateStructuredJson({
      geminiConfig: baseConfig,
      systemInstruction: 'Classify strictly.',
      input: 'Build a cake shop website.',
      schema: CLASSIFICATION_RESPONSE_SCHEMA,
      fetchImpl: fakeFetch,
    });
    assert.equal(calls, 2);
    assert.equal(res.meta.attempts, 2);
  });

  it('does NOT retry non-retryable 401 and never leaks the API key', async () => {
    let calls = 0;
    const fakeFetch = async () => {
      calls += 1;
      return new Response(`Invalid key ${baseConfig.apiKey}`, { status: 401 });
    };

    await assert.rejects(
      () =>
        generateStructuredJson({
          geminiConfig: baseConfig,
          systemInstruction: 'Classify strictly.',
          input: 'Build a cake shop website.',
          schema: CLASSIFICATION_RESPONSE_SCHEMA,
          fetchImpl: fakeFetch,
        }),
      (err) => {
        assert.equal(err.code, 'AI_AUTH_ERROR');
        assert.equal(err.message.includes(baseConfig.apiKey), false);
        return true;
      }
    );
    assert.equal(calls, 1);
  });

  it('maps quota exhaustion 429 cleanly', async () => {
    const fakeFetch = async () =>
      new Response('Resource exhausted: quota exceeded', { status: 429 });

    await assert.rejects(
      () =>
        generateStructuredJson({
          geminiConfig: { ...baseConfig, maxRetries: 0 },
          systemInstruction: 'Classify strictly.',
          input: 'Build a cake shop website.',
          schema: CLASSIFICATION_RESPONSE_SCHEMA,
          fetchImpl: fakeFetch,
        }),
      { code: 'AI_QUOTA_EXCEEDED', status: 429 }
    );
  });

  it('maps HTTP 404 to AI_MODEL_NOT_FOUND without retrying', async () => {
    let calls = 0;
    const fakeFetch = async () => {
      calls += 1;
      return new Response('Model not found', { status: 404 });
    };

    await assert.rejects(
      () =>
        generateStructuredJson({
          geminiConfig: baseConfig,
          systemInstruction: 'Classify strictly.',
          input: 'Build a cake shop website.',
          schema: CLASSIFICATION_RESPONSE_SCHEMA,
          fetchImpl: fakeFetch,
        }),
      { code: 'AI_MODEL_NOT_FOUND', status: 502 }
    );
    assert.equal(calls, 1);
  });

  it('rejects malformed JSON output from Gemini', async () => {
    const fakeFetch = async () =>
      new Response(
        JSON.stringify({
          status: 'completed',
          steps: [{ type: 'model_output', content: [{ type: 'text', text: '{not valid json' }] }],
        }),
        { status: 200 }
      );

    await assert.rejects(
      () =>
        generateStructuredJson({
          geminiConfig: baseConfig,
          systemInstruction: 'Classify strictly.',
          input: 'Build a cake shop website.',
          schema: CLASSIFICATION_RESPONSE_SCHEMA,
          fetchImpl: fakeFetch,
        }),
      { code: 'AI_INVALID_RESPONSE' }
    );
  });
});

describe('getGeminiConfig & Worker routing', () => {
  it('fails fast when GEMINI_API_KEY or GEMINI_MODEL is missing', () => {
    assert.throws(() => getGeminiConfig({ GEMINI_MODEL: 'gemini-3.5-flash-lite' }), {
      code: 'CONFIGURATION_ERROR',
    });
    assert.throws(() => getGeminiConfig({ GEMINI_API_KEY: 'abc' }), {
      code: 'CONFIGURATION_ERROR',
    });
  });

  it('returns 405 for GET /api/classify and 500 CONFIGURATION_ERROR when key is unset', async () => {
    const getRes = await worker.fetch(new Request('http://local/api/classify'), {}, {});
    assert.equal(getRes.status, 405);
    assert.equal(getRes.headers.get('Allow'), 'POST');

    const postRes = await worker.fetch(
      new Request('http://local/api/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectDescription: 'Create a modern online cake shop website with payments.',
        }),
      }),
      { APP_ENV: 'test', GEMINI_MODEL: 'gemini-3.5-flash-lite' },
      {}
    );
    assert.equal(postRes.status, 500);
    const json = await postRes.json();
    assert.equal(json.success, false);
    assert.equal(json.error.code, 'CONFIGURATION_ERROR');
  });

  it('returns 400 VALIDATION_ERROR on invalid POST /api/classify payload', async () => {
    const postRes = await worker.fetch(
      new Request('http://local/api/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectDescription: 'short' }),
      }),
      { APP_ENV: 'test' },
      {}
    );
    assert.equal(postRes.status, 400);
    const json = await postRes.json();
    assert.equal(json.error.code, 'VALIDATION_ERROR');
  });

  it('preserves GET /api/health operational response', async () => {
    const res = await worker.fetch(new Request('http://local/api/health'), { APP_ENV: 'test' }, {});
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.data.status, 'ok');
    assert.equal(json.data.config.aiConfigured, false);
  });
});
