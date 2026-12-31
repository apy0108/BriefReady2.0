export const DIAGRAM_LIMITS = Object.freeze({
  maxChars: 32768,
  maxLines: 500,
  maxEdges: 250,
  maxCacheEntries: 20,
  renderDebounceMs: 300,
  maxExportDimensionPx: 8192,
  pngScale: 2,
  pngPaddingPx: 24,
});

export const DIAGRAM_TYPES = Object.freeze([
  {
    id: 'system',
    label: 'System Architecture',
    shortLabel: 'System',
    description:
      'High-level view of clients, frontend, backend API, authentication, database, and external services.',
    preferredSyntax: 'flowchart LR',
    allowedHeaders: ['flowchart', 'graph'],
  },
  {
    id: 'component',
    label: 'Component Diagram',
    shortLabel: 'Component',
    description:
      'Internal application modules, domain services, and interactions inside the backend or frontend.',
    preferredSyntax: 'flowchart TD',
    allowedHeaders: ['flowchart', 'graph', 'stateDiagram-v2', 'stateDiagram'],
  },
  {
    id: 'er',
    label: 'Database ER Diagram',
    shortLabel: 'ER Diagram',
    description: 'Entities, attributes, primary keys, foreign keys, and relational cardinalities.',
    preferredSyntax: 'erDiagram',
    allowedHeaders: ['erDiagram'],
  },
  {
    id: 'dataflow',
    label: 'Data Flow Diagram',
    shortLabel: 'Data Flow',
    description:
      'How requests, events, and persisted data move across actors, services, and data stores.',
    preferredSyntax: 'flowchart LR',
    allowedHeaders: ['flowchart', 'graph', 'sequenceDiagram'],
  },
  {
    id: 'deployment',
    label: 'Deployment Diagram',
    shortLabel: 'Deployment',
    description:
      'Hosting environments, edge/runtime servers, database infrastructure, cloud services, and external APIs.',
    preferredSyntax: 'flowchart TB',
    allowedHeaders: ['flowchart', 'graph'],
  },
]);

export const DIAGRAM_TYPE_MAP = Object.freeze(
  Object.fromEntries(DIAGRAM_TYPES.map((type) => [type.id, type]))
);

export const SUPPORTED_MERMAID_HEADERS = Object.freeze([
  'flowchart',
  'graph',
  'erDiagram',
  'sequenceDiagram',
  'stateDiagram-v2',
  'stateDiagram',
]);
