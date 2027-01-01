import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getGeminiConfig } from '../config/env.js';
import { generateStructuredJson } from '../services/geminiProvider.js';

describe('geminiProvider coordinated timeout and retry budget', () => {
  it('parses GEMINI_TOTAL_TIMEOUT_MS with safe bounds and default 50000ms', () => {
    const def = getGeminiConfig({ GEMINI_API_KEY: 'k', GEMINI_MODEL: 'gemini-3.5-flash-lite' });
    assert.equal(def.timeoutMs, 20000);
    assert.equal(def.totalTimeoutMs, 50000);
    assert.equal(def.maxRetries, 2);

    const custom = getGeminiConfig({
      GEMINI_API_KEY: 'k',
      GEMINI_MODEL: 'gemini-3.5-flash-lite',
      GEMINI_TIMEOUT_MS: '15000',
      GEMINI_TOTAL_TIMEOUT_MS: '42000',
    });
    assert.equal(custom.timeoutMs, 15000);
    assert.equal(custom.totalTimeoutMs, 42000);
  });

  it('retries temporary HTTP 503 failure and succeeds within total budget', async () => {
    let calls = 0;
    const fakeFetch = async () => {
      calls += 1;
      if (calls === 1) {
        return new Response('temporary outage', { status: 503 });
      }
      return new Response(
        JSON.stringify({
          status: 'completed',
          steps: [{ type: 'model_output', content: [{ type: 'text', text: '{"ok":true}' }] }],
        }),
        { status: 200 }
      );
    };

    const res = await generateStructuredJson({
      geminiConfig: {
        apiKey: 'k',
        model: 'gemini-3.5-flash-lite',
        endpointUrl: 'https://example.test/interactions',
        timeoutMs: 5000,
        totalTimeoutMs: 12000,
        maxRetries: 2,
      },
      systemInstruction: 'Return JSON',
      input: 'ping',
      schema: { type: 'object' },
      fetchImpl: fakeFetch,
    });

    assert.equal(calls, 2);
    assert.equal(res.data.ok, true);
    assert.equal(res.meta.attempts, 2);
  });

  it('fails fast without retrying when Retry-After exceeds remaining total budget', async () => {
    let calls = 0;
    const fakeFetch = async () => {
      calls += 1;
      return new Response('rate limit', { status: 429, headers: { 'retry-after': '10' } });
    };

    await assert.rejects(
      () =>
        generateStructuredJson({
          geminiConfig: {
            apiKey: 'k',
            model: 'gemini-3.5-flash-lite',
            endpointUrl: 'https://example.test/interactions',
            timeoutMs: 5000,
            totalTimeoutMs: 8000,
            maxRetries: 2,
          },
          systemInstruction: 'Return JSON',
          input: 'ping',
          schema: { type: 'object' },
          fetchImpl: fakeFetch,
        }),
      (err) => {
        assert.equal(err.code, 'AI_RATE_LIMIT');
        assert.equal(err.status, 429);
        return true;
      }
    );
    assert.equal(calls, 1);
  });

  it('does not retry non-recoverable HTTP 400 errors', async () => {
    let calls = 0;
    const fakeFetch = async () => {
      calls += 1;
      return new Response('bad schema', { status: 400 });
    };

    await assert.rejects(
      () =>
        generateStructuredJson({
          geminiConfig: {
            apiKey: 'k',
            model: 'gemini-3.5-flash-lite',
            endpointUrl: 'https://example.test/interactions',
            timeoutMs: 5000,
            totalTimeoutMs: 12000,
            maxRetries: 2,
          },
          systemInstruction: 'Return JSON',
          input: 'ping',
          schema: { type: 'object' },
          fetchImpl: fakeFetch,
        }),
      (err) => {
        assert.equal(err.code, 'AI_INVALID_RESPONSE');
        return true;
      }
    );
    assert.equal(calls, 1);
  });

  it('enforces per-request timeout and returns AI_TIMEOUT cleanly', async () => {
    let calls = 0;
    const fakeFetch = (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        calls += 1;
        signal.addEventListener('abort', () => {
          const abortErr = new Error('aborted');
          abortErr.name = 'AbortError';
          reject(abortErr);
        });
      });

    await assert.rejects(
      () =>
        generateStructuredJson({
          geminiConfig: {
            apiKey: 'k',
            model: 'gemini-3.5-flash-lite',
            endpointUrl: 'https://example.test/interactions',
            timeoutMs: 600,
            totalTimeoutMs: 1000,
            maxRetries: 2,
          },
          systemInstruction: 'Return JSON',
          input: 'ping',
          schema: { type: 'object' },
          fetchImpl: fakeFetch,
        }),
      (err) => {
        assert.equal(err.code, 'AI_TIMEOUT');
        assert.equal(err.status, 504);
        return true;
      }
    );
    // Remaining budget after 600ms is < MIN_ATTEMPT_BUDGET_MS, so it stops cleanly after 1 attempt.
    assert.equal(calls, 1);
  });
});
