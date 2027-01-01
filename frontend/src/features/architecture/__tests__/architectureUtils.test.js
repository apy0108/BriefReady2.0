import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DIAGRAM_LIMITS } from '../constants/diagramTypes.js';
import { ARCHITECTURE_TEST_FIXTURES } from '../constants/testFixtures.js';
import {
  buildExportFilename,
  extractDiagramHeader,
  getSourceStats,
  normalizeMermaidSource,
} from '../utils/diagramFormatter.js';
import { validateDiagramSource } from '../utils/diagramValidator.js';

describe('diagramFormatter', () => {
  it('normalizes line endings and trims trailing whitespace', () => {
    const input = '  flowchart LR   \r\n  A --> B\t\r\n\r\n';
    assert.equal(normalizeMermaidSource(input), 'flowchart LR\n  A --> B');
  });

  it('extracts diagram header while skipping comments', () => {
    const input = '%% comment\n\n  erDiagram\n  A ||--o{ B : links';
    assert.equal(extractDiagramHeader(input), 'erDiagram');
  });

  it('computes source stats accurately', () => {
    const stats = getSourceStats('%% header\nflowchart LR\n  A --> B\n');
    assert.equal(stats.nonEmptyLines, 2);
    assert.ok(stats.chars > 0);
    assert.equal(stats.lines, 4);
  });

  it('builds safe export filenames', () => {
    const filename = buildExportFilename({
      projectName: 'Acme E-Commerce / v2!',
      diagramType: 'system',
      extension: 'svg',
    });
    assert.match(filename, /^acme-e-commerce-v2-system-\d{4}-\d{2}-\d{2}\.svg$/);
  });
});

describe('diagramValidator', () => {
  it('accepts all five renderer test fixtures for their declared diagram types', () => {
    assert.equal(ARCHITECTURE_TEST_FIXTURES.length, 5);
    for (const fixture of ARCHITECTURE_TEST_FIXTURES) {
      const result = validateDiagramSource(fixture.source, fixture.diagramType);
      assert.equal(result.valid, true, `Fixture ${fixture.id} failed: ${result.message}`);
    }
  });

  it('rejects empty and whitespace-only input', () => {
    assert.equal(validateDiagramSource('').code, 'EMPTY_INPUT');
    assert.equal(validateDiagramSource('   \n  ').code, 'EMPTY_INPUT');
  });

  it('rejects unsupported control characters', () => {
    const result = validateDiagramSource('flowchart LR\n  A\u0000 --> B');
    assert.equal(result.valid, false);
    assert.equal(result.code, 'INVALID_CHARACTERS');
  });

  it('rejects oversized input', () => {
    const oversized = `flowchart LR\n  A["${'x'.repeat(DIAGRAM_LIMITS.maxChars)}"]`;
    const result = validateDiagramSource(oversized);
    assert.equal(result.valid, false);
    assert.equal(result.code, 'SIZE_LIMIT_EXCEEDED');
  });

  it('rejects input exceeding max lines', () => {
    const tooManyLines = [
      'flowchart LR',
      ...Array.from({ length: DIAGRAM_LIMITS.maxLines + 1 }, (_, i) => `  N${i}["Node ${i}"]`),
    ].join('\n');
    const result = validateDiagramSource(tooManyLines);
    assert.equal(result.valid, false);
    assert.equal(result.code, 'LINE_LIMIT_EXCEEDED');
  });

  it('rejects input exceeding max edges', () => {
    const tooManyEdges = [
      'flowchart LR',
      ...Array.from({ length: DIAGRAM_LIMITS.maxEdges + 1 }, (_, i) => `  A${i} --> B${i}`),
    ].join('\n');
    const result = validateDiagramSource(tooManyEdges);
    assert.equal(result.valid, false);
    assert.equal(result.code, 'COMPLEXITY_LIMIT_EXCEEDED');
  });

  it('blocks Mermaid init directives', () => {
    const input = '%%{init: {"securityLevel": "loose"}}%%\nflowchart LR\n  A --> B';
    const result = validateDiagramSource(input);
    assert.equal(result.valid, false);
    assert.equal(result.code, 'BLOCKED_DIRECTIVE');
  });

  it('blocks raw HTML tags, inline event handlers, javascript URIs, and click callbacks', () => {
    assert.equal(
      validateDiagramSource('flowchart LR\n  A["<script>alert(1)</script>"] --> B').code,
      'UNSAFE_CONTENT'
    );
    assert.equal(
      validateDiagramSource('flowchart LR\n  A["<foreignObject></foreignObject>"] --> B').code,
      'UNSAFE_CONTENT'
    );
    assert.equal(
      validateDiagramSource('flowchart LR\n  A["text onclick=alert(1)"] --> B').code,
      'UNSAFE_CONTENT'
    );
    assert.equal(
      validateDiagramSource('flowchart LR\n  A["javascript:alert(1)"] --> B').code,
      'UNSAFE_URI'
    );
    assert.equal(
      validateDiagramSource('flowchart LR\n  A --> B\n  click A href "https://example.com"').code,
      'BLOCKED_INTERACTION'
    );
    assert.equal(
      validateDiagramSource('flowchart LR\n  A --> B\n  click A call myFn()').code,
      'BLOCKED_INTERACTION'
    );
  });

  it('rejects unsupported Mermaid diagram headers', () => {
    const result = validateDiagramSource('pie\n  "A": 50\n  "B": 50');
    assert.equal(result.valid, false);
    assert.equal(result.code, 'UNSUPPORTED_DIAGRAM_TYPE');
  });

  it('flags mismatched syntax header for selected architecture diagram type', () => {
    const result = validateDiagramSource('erDiagram\n  USER ||--o{ ORDER : places', 'system');
    assert.equal(result.valid, false);
    assert.equal(result.code, 'DIAGRAM_TYPE_MISMATCH');
  });

  it('strips accidental markdown code fences before validation', () => {
    const fenced = '```mermaid\nflowchart TD\n  A["Teacher Portal"] --> B["API Service"]\n```';
    const result = validateDiagramSource(fenced, 'system');
    assert.equal(result.valid, true);
    assert.equal(
      result.normalizedSource,
      'flowchart TD\n  A["Teacher Portal"] --> B["API Service"]'
    );
  });

  it('rejects truncated node labels, unclosed quotes, unclosed edge labels, and unquoted parens', () => {
    assert.equal(validateDiagramSource('flowchart TD\n  Teacher[', 'system').code, 'SYNTAX_ERROR');
    assert.equal(
      validateDiagramSource('flowchart TD\n  A["Teacher Portal', 'system').code,
      'SYNTAX_ERROR'
    );
    assert.equal(
      validateDiagramSource('flowchart TD\n  A["Teacher"] -->|"Send B', 'system').code,
      'SYNTAX_ERROR'
    );
    assert.equal(
      validateDiagramSource('flowchart TD\n  A[Teacher (Web)] --> B["API"]', 'system').code,
      'SYNTAX_ERROR'
    );
    assert.equal(validateDiagramSource('flowchart TD', 'system').code, 'SYNTAX_ERROR');
  });
});
