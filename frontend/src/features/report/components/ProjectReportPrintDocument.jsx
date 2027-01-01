import { useEffect, useRef } from 'react';
import { REPORT_SECTIONS } from '../utils/reportBuilder.js';

function PrintSvgDiagram({ svg }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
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
    svgEl.style.maxHeight = '145mm';
    svgEl.style.display = 'block';
    const imported = document.importNode(svgEl, true);
    el.replaceChildren(imported);
    return () => el.replaceChildren();
  }, [svg]);

  return <div ref={containerRef} className="w-full" />;
}

/**
 * Dedicated print-only (`hidden print:block`) PDF layout containing cover page,
 * table of contents, all available sections, and vector SVG architecture diagram
 * placed on a landscape page so diagrams never clip.
 */
export function ProjectReportPrintDocument({ report, architectureSvg }) {
  if (!report) return null;
  const { metadata = {}, sections = {} } = report;
  const formattedDate = metadata.generatedAt
    ? new Date(metadata.generatedAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  return (
    <div className="print-document hidden print:block">
      {/* Cover Page */}
      <section className="print-page-break flex min-h-[240mm] flex-col justify-between p-12">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-slate-500 uppercase">
            BriefReady 2.0
          </p>
          <h1 className="mt-8 text-4xl font-semibold tracking-tight text-slate-900">
            Project Planning &amp; Analysis Report
          </h1>
          <p className="mt-3 text-xl font-medium text-slate-700">{metadata.projectName}</p>
        </div>

        <dl className="grid grid-cols-2 gap-6 border-t border-slate-300 pt-6 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Category</dt>
            <dd className="font-medium text-slate-900">{metadata.category || 'Unspecified'}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Project Type</dt>
            <dd className="font-medium text-slate-900">{metadata.projectType || 'Unspecified'}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Report Date</dt>
            <dd className="font-medium text-slate-900">{formattedDate}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Report Status</dt>
            <dd className="font-medium text-slate-900">{metadata.status}</dd>
          </div>
        </dl>
      </section>

      {/* Table of Contents */}
      <section className="print-page-break p-8">
        <h2 className="border-b border-slate-300 pb-2 text-lg font-semibold text-slate-900">
          Table of Contents
        </h2>
        <ol className="mt-4 space-y-2 text-sm text-slate-700">
          {REPORT_SECTIONS.map((s) => (
            <li
              key={s.id}
              className="flex justify-between border-b border-dotted border-slate-200 pb-1"
            >
              <span>
                {s.number}. {s.title}
              </span>
              <span className="text-xs text-slate-500">
                {sections[s.id]?.available || (s.id === 'architecture' && architectureSvg)
                  ? 'Included'
                  : 'Not available'}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* Report Body Sections */}
      <div className="space-y-8 p-8 text-xs text-slate-800">
        {sections.executiveSummary?.available && (
          <section className="print-section">
            <h2 className="print-heading">1. Executive Summary</h2>
            <p className="mt-2 leading-5">{sections.executiveSummary.overview}</p>
            {sections.executiveSummary.problemStatement && (
              <p className="mt-2 leading-5">
                <strong>Purpose:</strong> {sections.executiveSummary.problemStatement}
              </p>
            )}
            {sections.executiveSummary.objectives?.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {sections.executiveSummary.objectives.map((o, i) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
            )}
          </section>
        )}

        {sections.classification?.available && (
          <section className="print-section">
            <h2 className="print-heading">2. Project Classification</h2>
            <p className="mt-2">
              <strong>Category:</strong> {sections.classification.primaryCategory} ·{' '}
              <strong>Type:</strong> {sections.classification.projectType} ·{' '}
              <strong>Platform:</strong> {sections.classification.platform?.join(', ')} ·{' '}
              <strong>Confidence:</strong>{' '}
              {typeof sections.classification.confidence === 'number'
                ? `${Math.round(sections.classification.confidence * 100)}%`
                : '—'}
            </p>
          </section>
        )}

        {sections.requirements?.available && (
          <section className="print-section">
            <h2 className="print-heading">3. Requirements Analysis</h2>
            <table className="mt-2 w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-slate-400">
                  <th className="py-1 pr-2">ID</th>
                  <th className="py-1 pr-2">Type</th>
                  <th className="py-1 pr-2">Requirement</th>
                  <th className="py-1">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sections.requirements.items.map((r) => (
                  <tr key={r.id}>
                    <td className="py-1.5 pr-2 font-mono">{r.id}</td>
                    <td className="py-1.5 pr-2">{r.group}</td>
                    <td className="py-1.5 pr-2">
                      <strong>{r.title}</strong> — {r.description}
                    </td>
                    <td className="py-1.5">{r.priority}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {sections.ambiguities?.available &&
          (sections.ambiguities.ambiguities?.length > 0 ||
            sections.ambiguities.missingInformation?.length > 0) && (
            <section className="print-section">
              <h2 className="print-heading">4. Ambiguities &amp; Missing Information</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {sections.ambiguities.ambiguities.map((a) => (
                  <li key={a.id}>
                    <strong>
                      {a.id} ({a.impact}):
                    </strong>{' '}
                    “{a.ambiguousPhrase}” — {a.explanation}
                  </li>
                ))}
                {sections.ambiguities.missingInformation.map((m) => (
                  <li key={m.id}>
                    <strong>
                      {m.id} ({m.importance}):
                    </strong>{' '}
                    {m.decision} — {m.explanation}
                  </li>
                ))}
              </ul>
            </section>
          )}

        {sections.scope?.available && (
          <section className="print-section">
            <h2 className="print-heading">5. Project Scope</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {sections.scope.inScope.map((s) => (
                <li key={s.id}>
                  <strong>
                    {s.id} — {s.featureName} ({s.status}):
                  </strong>{' '}
                  {s.description}
                </li>
              ))}
            </ul>
          </section>
        )}

        {sections.deliverables?.available && (
          <section className="print-section">
            <h2 className="print-heading">6. Deliverables &amp; Acceptance Criteria</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {sections.deliverables.items.map((d) => (
                <li key={d.id}>
                  <strong>
                    {d.id} — {d.title} ({d.category}):
                  </strong>{' '}
                  {d.description}
                </li>
              ))}
            </ul>
          </section>
        )}

        {sections.clarificationQuestions?.available &&
          sections.clarificationQuestions.items.length > 0 && (
            <section className="print-section">
              <h2 className="print-heading">7. Client Clarification Questions</h2>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                {sections.clarificationQuestions.items.map((q) => (
                  <li key={q.id}>
                    <strong>[{q.priority}]</strong> {q.question}
                  </li>
                ))}
              </ol>
            </section>
          )}

        {sections.dependencies?.available &&
          (sections.dependencies.unresolvedDecisions?.length > 0 ||
            sections.dependencies.externalDependencies?.length > 0 ||
            sections.dependencies.scopeDependencies?.length > 0) && (
            <section className="print-section">
              <h2 className="print-heading">8. Dependencies &amp; Pending Decisions</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {(sections.dependencies.unresolvedDecisions || []).map((d) => (
                  <li key={d.id}>
                    <strong>
                      {d.id} ({d.category || 'Client decision'}):
                    </strong>{' '}
                    {d.description}
                  </li>
                ))}
                {(sections.dependencies.externalDependencies || []).map((d) => (
                  <li key={d.id}>
                    <strong>
                      {d.id} ({d.category || 'External dependency'}):
                    </strong>{' '}
                    {d.description}
                  </li>
                ))}
                {(sections.dependencies.scopeDependencies || []).map((d) => (
                  <li key={d.id}>
                    <strong>{d.id}:</strong> {d.dependentItem} depends on {d.prerequisiteItem}
                  </li>
                ))}
              </ul>
            </section>
          )}

        {sections.technology?.available && (
          <section className="print-section">
            <h2 className="print-heading">9. Technology Recommendations</h2>
            <p className="mt-2">
              <strong>Recommended Stack:</strong> {sections.technology.recommendedStackName}
            </p>
            <p className="mt-1 leading-5">{sections.technology.recommendationReason}</p>
          </section>
        )}

        {sections.timeline?.available && (
          <section className="print-section">
            <h2 className="print-heading">10. Timeline &amp; Effort Estimation</h2>
            <p className="mt-2">
              <strong>Best case:</strong>{' '}
              {sections.timeline.bestCase
                ? `${sections.timeline.bestCase.duration} ${sections.timeline.bestCase.unit}`
                : '—'}{' '}
              · <strong>Expected:</strong>{' '}
              {sections.timeline.expected
                ? `${sections.timeline.expected.duration} ${sections.timeline.expected.unit}`
                : '—'}{' '}
              · <strong>Conservative:</strong>{' '}
              {sections.timeline.conservative
                ? `${sections.timeline.conservative.duration} ${sections.timeline.conservative.unit}`
                : '—'}{' '}
              · <strong>Effort:</strong> {sections.timeline.totalPersonHours ?? 0} hrs (
              {sections.timeline.totalPersonDays ?? 0} person-days)
            </p>
          </section>
        )}

        {sections.roadmap?.available && (
          <section className="print-section">
            <h2 className="print-heading">11. Development Roadmap</h2>
            <table className="mt-2 w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-slate-400">
                  <th className="py-1 pr-2">Milestone</th>
                  <th className="py-1 pr-2">Period</th>
                  <th className="py-1">Objective</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sections.roadmap.milestones.map((m) => (
                  <tr key={m.milestoneId}>
                    <td className="py-1.5 pr-2 font-medium">
                      {m.milestoneId} — {m.name}
                    </td>
                    <td className="py-1.5 pr-2 font-mono">
                      {m.startPeriod}–{m.endPeriod}
                    </td>
                    <td className="py-1.5">{m.objective}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {sections.feasibility?.available && (
          <section className="print-section">
            <h2 className="print-heading">12. Complexity &amp; Feasibility Analysis</h2>
            <p className="mt-2">
              <strong>Complexity:</strong> {sections.feasibility.complexityScore}/100 (
              {sections.feasibility.complexityCategory}) · <strong>Feasibility:</strong>{' '}
              {sections.feasibility.feasibilityScore}/100 ({sections.feasibility.classification})
            </p>
            <p className="mt-1">{sections.feasibility.classificationReason}</p>
          </section>
        )}
      </div>

      {/* Section 13: Landscape Architecture Diagram Page */}
      <section className="print-landscape-page p-8">
        <h2 className="print-heading">13. System Architecture</h2>
        <p className="mt-1 text-xs text-slate-600">{sections.architecture?.summary}</p>
        <div className="mt-4">
          {architectureSvg ? (
            <PrintSvgDiagram svg={architectureSvg} />
          ) : (
            <p className="text-xs text-slate-500">
              No architecture diagram was generated for this report.
            </p>
          )}
        </div>
      </section>

      {/* Section 14: Final Summary */}
      {sections.finalSummary?.available && (
        <section className="print-section p-8 text-xs text-slate-800">
          <h2 className="print-heading">14. Final Project Summary</h2>
          <p className="mt-2 leading-5">{sections.finalSummary.overallAssessment}</p>
          {sections.finalSummary.recommendedNextSteps?.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {sections.finalSummary.recommendedNextSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
