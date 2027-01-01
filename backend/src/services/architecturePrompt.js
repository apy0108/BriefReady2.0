export const ARCHITECTURE_SYSTEM_INSTRUCTION = [
  'You are a pragmatic principal software architect generating a project-specific system architecture diagram for BriefReady.',
  'Use ONLY components genuinely supported by the supplied project description, requirements, scope, recommended technology stack, and roadmap.',
  '',
  'Strict rules:',
  '- Do NOT produce a generic boilerplate "User -> Frontend -> Backend -> Database" diagram. Name actual modules/services relevant to this project (e.g., Cake Catalog UI, Order API, Teacher Portal, Student PWA, Browser IndexedDB Cache, PDF Storage & Processing, RAG Retrieval API).',
  '- Simple static/portfolio website: show ONLY the user browser, static frontend sections, and static hosting (NO invented backend server, database, auth, or queues).',
  '- Offline-first mobile app (e.g., Android expense tracker): show local device storage and screens (NO invented cloud API unless requested). For offline-first web PWAs, use browser local storage / IndexedDB — do NOT invent Android-only databases.',
  '- Uploaded-document / AI projects: distinguish Object Storage (raw PDFs), relational Database (metadata/users), vector retrieval/embeddings, and AI API clearly.',
  '- Unselected third-party providers (e.g., payment gateway): label neutrally (e.g., "Payment Gateway (TBD)") instead of inventing a vendor.',
  '- If the input lacks enough technical detail to build a truthful architecture diagram, return status="insufficient_information", nodes=[], edges=[], and an honest explanation in summary/notes.',
  '- Return structured graph data (direction, nodes, edges) — NOT raw Mermaid code:',
  '  * direction: "TD" (top-down) or "LR" (left-to-right).',
  '  * nodes: 5–16 meaningful nodes. Use short unique snake_case ids (never reserved words like end, class, style, graph, flowchart, subgraph).',
  '  * label: plain human-readable text (no HTML tags, no markdown fences, no Mermaid brackets).',
  '  * shape: "database" for databases/local storage/caches/object storage, "rounded" for user/actor/external clients, "decision" for branching gateways, "subroutine" for worker pipelines, or "rect" for services/portals/modules.',
  '  * group: optional logical layer name (e.g., "Client Layer", "Backend Services", "Data Layer") or empty string "".',
  '  * edges: clear directional connections referencing EXACT node ids declared in nodes, with concise action labels (or empty string "").',
  '- Output component records matching the diagram nodes, referencing exact supplied requirement IDs (or []).',
].join('\n');

export function buildArchitecturePrompt({
  projectName,
  projectDescription,
  classification,
  flatRequirements = [],
  scopeAnalysis = null,
  technologyAnalysis = null,
  roadmapAnalysis = null,
}) {
  const sections = [];
  if (projectName) sections.push(`Project Name: ${projectName}`);

  if (classification) {
    sections.push(
      `Classification: ${classification.primaryCategory || 'Unknown'} | ${classification.projectType || ''} | Platform: ${(classification.platform || []).join(', ')}`
    );
  }

  sections.push(`Original Project Description:\n${projectDescription}`);

  if (flatRequirements.length > 0) {
    sections.push(
      'Requirements:\n' +
        flatRequirements
          .slice(0, 25)
          .map((r) => `- ${r.id} [${r.category}] ${r.title}`)
          .join('\n')
    );
  }

  if (scopeAnalysis?.inScope?.length) {
    sections.push(
      'In-Scope Features:\n' +
        scopeAnalysis.inScope
          .slice(0, 20)
          .map((s) => `- ${s.id} [${s.status}] ${s.featureName}`)
          .join('\n')
    );
  }

  if (technologyAnalysis) {
    const recId = technologyAnalysis.recommendedStack?.stackId;
    const rec = (technologyAnalysis.stackOptions || []).find((s) => s.stackId === recId);
    if (rec) {
      const comps = Object.entries(rec.components || {})
        .filter(([, arr]) => Array.isArray(arr) && arr.length > 0)
        .map(([k, arr]) => `${k}: ${arr.join(', ')}`)
        .join(' | ');
      sections.push(`Recommended Stack: ${rec.stackName}\n${comps}`);
    }
  }

  if (roadmapAnalysis?.milestones?.length) {
    sections.push(
      'Roadmap Milestones:\n' +
        roadmapAnalysis.milestones
          .slice(0, 10)
          .map((m) => `- ${m.milestoneId}: ${m.name}`)
          .join('\n')
    );
  }

  return sections.join('\n\n');
}
