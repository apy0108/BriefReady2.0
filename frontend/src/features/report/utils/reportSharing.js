/**
 * Safe WhatsApp sharing helpers for Phase 13 reports.
 * Never fabricates unprotected public URLs or exposes secrets.
 * Uses the official WhatsApp share URL (`https://wa.me/?text=...`) and Web Share API when supported.
 */

export function buildWhatsAppSummaryMessage(report) {
  if (!report) return '';
  const meta = report.metadata || {};
  const tech = report.sections?.technology;
  const timeline = report.sections?.timeline;
  const feas = report.sections?.feasibility;
  const reqCount = report.sections?.requirements?.items?.length || 0;
  const delCount = report.sections?.deliverables?.items?.length || 0;

  const lines = [
    `Hello, please review the project planning report for *${meta.projectName || 'Untitled Project'}*.`,
    '',
  ];

  if (meta.category || meta.projectType) {
    lines.push(`Project: ${[meta.category, meta.projectType].filter(Boolean).join(' — ')}`);
  }
  if (reqCount > 0 || delCount > 0) {
    lines.push(`Scope: ${reqCount} requirement(s), ${delCount} deliverable(s)`);
  }
  if (tech?.recommendedStackName) {
    lines.push(`Recommended Stack: ${tech.recommendedStackName}`);
  }
  if (timeline?.expected?.duration) {
    lines.push(
      `Estimated Timeline: ${timeline.expected.duration} ${timeline.expected.unit}${
        timeline.totalPersonHours ? ` (${timeline.totalPersonHours} hrs)` : ''
      }`
    );
  }
  if (typeof feas?.complexityScore === 'number' && typeof feas?.feasibilityScore === 'number') {
    lines.push(
      `Complexity: ${feas.complexityScore}/100 (${feas.complexityCategory}) | Feasibility: ${feas.feasibilityScore}/100 (${feas.classification})`
    );
  }

  lines.push(
    '',
    'This summary was prepared with BriefReady. Attach the exported PDF to share the full report, including the system architecture diagram.'
  );

  return lines.join('\n');
}

export function buildWhatsAppShareUrl(message) {
  return `https://wa.me/?text=${encodeURIComponent(String(message || '').trim())}`;
}

export function isWebShareSupported() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}
