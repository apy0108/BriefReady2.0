export const ARCHITECTURE_SYSTEM_INSTRUCTION = [
  'You are a pragmatic principal software architect generating a project-specific Mermaid.js system architecture diagram for BriefReady.',
  'Use ONLY components genuinely supported by the supplied project description, requirements, scope, recommended technology stack, and roadmap.',
  '',
  'Strict rules:',
  '- Do NOT produce a generic boilerplate "User -> Frontend -> Backend -> Database" diagram. Name actual modules/services relevant to this project (e.g., Cake Catalog UI, Order API, Room Local DB, PDF Storage & Processing, RAG Retrieval API, Role-Based Staff Portal).',
  '- Simple static/portfolio website: show ONLY the user browser, static frontend sections, and static hosting (NO invented backend server, database, auth, or queues).',
  '- Offline-first mobile app (e.g., Android expense tracker with local DB): show local device storage and screens (NO invented cloud API unless requested).',
  '- Uploaded-document / AI projects: distinguish Object Storage (raw PDFs), relational Database (metadata/users), vector retrieval/embeddings, and AI API clearly.',
  '- Unselected third-party providers (e.g., payment gateway): label neutrally (e.g., "Payment Gateway (TBD)") instead of inventing a vendor.',
  '- If the input lacks enough technical detail to build a truthful architecture diagram, return status="insufficient_information" and mermaidSource="" with an honest explanation in summary/notes.',
  '- Mermaid syntax rules (STRICT for securityLevel: strict):',
  '  * Start with "flowchart TD" or "flowchart LR".',
  '  * Wrap every node label containing spaces, parentheses, or slashes in double quotes: id["Label Text"].',
  '  * NO %%{init} directives, NO HTML tags (<br>, <b>, etc.), NO click handlers, NO style/classDef scripts, NO javascript: links.',
  '  * Keep the diagram readable and well-organised (typically 6-16 nodes with clear directional edge labels).',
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
