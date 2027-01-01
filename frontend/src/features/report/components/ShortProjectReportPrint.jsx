import { useEffect, useRef } from 'react';

function ShortPrintSvgDiagram({ svg }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (!svg) {
      el.replaceChildren();
      return undefined;
    }
    const parser = new DOMParser();
    const doc = parser.parseFromString(svg, 'image/svg+xml');
    const svgEl = doc.documentElement;
    if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') {
      el.replaceChildren();
      return undefined;
    }
    svgEl.style.width = '100%';
    svgEl.style.height = 'auto';
    svgEl.style.maxHeight = '115mm';
    svgEl.style.display = 'block';
    const imported = document.importNode(svgEl, true);
    el.replaceChildren(imported);
    return () => el.replaceChildren();
  }, [svg]);

  return <div ref={ref} className="w-full" />;
}

/**
 * Genuinely concise Short Project Report PDF (3–5 pages) built strictly from
 * existing merged report data (including saved user edits). Never fabricates content
 * and never simply truncates the full report.
 */
export function ShortProjectReportPrint({ report, architectureSvg }) {
  if (!report) return null;

  const { metadata = {}, sections = {} } = report;
  const formattedDate = metadata.generatedAt
    ? new Date(metadata.generatedAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  const allReqs = sections.requirements?.items || [];
  const keyConfirmedReqs = allReqs.filter((r) => r.priority === 'High').slice(0, 6);
  const displayReqs = keyConfirmedReqs.length > 0 ? keyConfirmedReqs : allReqs.slice(0, 6);
  const unresolvedItems = [
    ...(sections.ambiguities?.missingInformation || []).slice(0, 4).map((m) => m.decision),
    ...(sections.ambiguities?.incompleteRequirements || [])
      .slice(0, 3)
      .map((i) => `${i.requirementId}: ${i.whyClarificationNeeded}`),
  ];

  const mainFeatures = (sections.scope?.inScope || []).slice(0, 6);
  const keyDeliverables = (sections.deliverables?.items || []).slice(0, 6);
  const techComps = sections.technology?.recommendedComponents || null;
  const milestones = (sections.roadmap?.milestones || []).slice(0, 5);
  const pendingDecisions = sections.finalSummary?.unresolvedDecisions?.slice(0, 5) || [];
  const nextSteps = sections.finalSummary?.recommendedNextSteps?.slice(0, 4) || [];

  return (
    <div className="print-document hidden print:block">
      <div className="space-y-6 p-8 text-xs text-slate-800">
        {/* Compact Header */}
        <header className="border-b-2 border-slate-900 pb-4">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-slate-500 uppercase">
            BriefReady 2.0 · Short Project Report
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            {metadata.projectName}
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            {[metadata.category, metadata.projectType].filter(Boolean).join(' · ') ||
              'Uncategorised'}
            {formattedDate ? ` · ${formattedDate}` : ''} · Status: {metadata.status}
          </p>
        </header>

        {/* 1. Project Overview */}
        <section className="print-section">
          <h2 className="print-heading">1. Project Overview</h2>
          <p className="mt-2 leading-5">
            {sections.executiveSummary?.overview || 'No project overview available.'}
          </p>
          {sections.executiveSummary?.problemStatement && (
            <p className="mt-1.5 leading-5">
              <strong>Problem / Purpose:</strong> {sections.executiveSummary.problemStatement}
            </p>
          )}
          {sections.executiveSummary?.proposedSolution && (
            <p className="mt-1.5 leading-5">
              <strong>Proposed Solution:</strong> {sections.executiveSummary.proposedSolution}
            </p>
          )}
        </section>

        {/* 2. Key Requirements */}
        {sections.requirements?.available && (
          <section className="print-section">
            <h2 className="print-heading">2. Key Requirements</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {displayReqs.map((r) => (
                <li key={r.id}>
                  <strong>
                    {r.id} — {r.title} ({r.priority}):
                  </strong>{' '}
                  {r.description}
                </li>
              ))}
            </ul>
            {unresolvedItems.length > 0 && (
              <div className="mt-2">
                <p className="font-semibold text-slate-900">Important Unresolved Items:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-700">
                  {unresolvedItems.map((item, idx) => (
                    <li key={`ur-${idx}`}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* 3. Project Scope */}
        {(sections.scope?.available || sections.deliverables?.available) && (
          <section className="print-section">
            <h2 className="print-heading">3. Project Scope &amp; Key Deliverables</h2>
            {mainFeatures.length > 0 && (
              <ul className="mt-2 list-disc space-y-0.5 pl-5">
                {mainFeatures.map((s) => (
                  <li key={s.id}>
                    <strong>{s.featureName}</strong> ({s.status})
                  </li>
                ))}
              </ul>
            )}
            {keyDeliverables.length > 0 && (
              <div className="mt-2">
                <p className="font-semibold text-slate-900">Key Deliverables:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {keyDeliverables.map((d) => (
                    <li key={d.id}>
                      <strong>
                        {d.id} — {d.title}
                      </strong>{' '}
                      ({d.category})
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* 4. Recommended Technology Stack */}
        {sections.technology?.available && (
          <section className="print-section">
            <h2 className="print-heading">4. Recommended Technology Stack</h2>
            <p className="mt-2">
              <strong>Preferred Stack:</strong> {sections.technology.recommendedStackName}
            </p>
            {techComps && (
              <dl className="mt-2 grid grid-cols-2 gap-2">
                {['frontend', 'backend', 'database', 'deployment', 'authentication', 'other'].map(
                  (key) => {
                    const arr = techComps[key];
                    if (!Array.isArray(arr) || arr.length === 0) return null;
                    return (
                      <div key={key}>
                        <dt className="font-medium text-slate-600 capitalize">
                          {key === 'deployment' ? 'Infrastructure' : key}:
                        </dt>
                        <dd className="text-slate-900">{arr.join(', ')}</dd>
                      </div>
                    );
                  }
                )}
              </dl>
            )}
          </section>
        )}

        {/* 5. Timeline */}
        {(sections.timeline?.available || sections.roadmap?.available) && (
          <section className="print-section">
            <h2 className="print-heading">5. Timeline &amp; Main Milestones</h2>
            {sections.timeline?.available && (
              <p className="mt-2">
                <strong>Expected Duration:</strong>{' '}
                {sections.timeline.expected
                  ? `${sections.timeline.expected.duration} ${sections.timeline.expected.unit}`
                  : '—'}{' '}
                · <strong>Total Effort:</strong> {sections.timeline.totalPersonHours ?? 0} hrs (
                {sections.timeline.totalPersonDays ?? 0} person-days)
              </p>
            )}
            {milestones.length > 0 && (
              <ul className="mt-2 list-disc space-y-0.5 pl-5">
                {milestones.map((m) => (
                  <li key={m.milestoneId}>
                    <strong>
                      {m.milestoneId} — {m.name}
                    </strong>{' '}
                    ({m.startPeriod}–{m.endPeriod})
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* 6. Feasibility */}
        {sections.feasibility?.available && (
          <section className="print-section">
            <h2 className="print-heading">6. Complexity &amp; Feasibility</h2>
            <p className="mt-2">
              <strong>Complexity:</strong> {sections.feasibility.complexityScore}/100 (
              {sections.feasibility.complexityCategory}) · <strong>Feasibility:</strong>{' '}
              {sections.feasibility.feasibilityScore}/100 ({sections.feasibility.classification})
            </p>
            <p className="mt-1 leading-5">{sections.feasibility.classificationReason}</p>
            {sections.feasibility.economic?.status === 'requires_further_information' && (
              <p className="mt-1 text-[11px] text-slate-600">
                Economic feasibility requires further cost information before assessment.
              </p>
            )}
          </section>
        )}

        {/* 7. System Architecture */}
        <section className="print-section">
          <h2 className="print-heading">7. System Architecture</h2>
          {architectureSvg ? (
            <div className="mt-2">
              <ShortPrintSvgDiagram svg={architectureSvg} />
            </div>
          ) : (
            <p className="mt-2 text-slate-500">
              Architecture diagram not yet generated. Generate it from the Architecture workspace or
              Project Report.
            </p>
          )}
        </section>

        {/* 8. Next Steps */}
        <section className="print-section">
          <h2 className="print-heading">8. Next Steps &amp; Pending Decisions</h2>
          {pendingDecisions.length > 0 && (
            <div className="mt-2">
              <p className="font-semibold text-slate-900">Pending Decisions:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {pendingDecisions.map((d, idx) => (
                  <li key={`pd-${idx}`}>{d}</li>
                ))}
              </ul>
            </div>
          )}
          {nextSteps.length > 0 && (
            <div className="mt-2">
              <p className="font-semibold text-slate-900">Immediate Recommended Actions:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {nextSteps.map((step, idx) => (
                  <li key={`ns-${idx}`}>{step}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
