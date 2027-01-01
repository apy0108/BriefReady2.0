import { Link } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Card, CardBody } from '../../../components/ui/Card.jsx';
import { CollapsibleSection } from '../../../components/ui/CollapsibleSection.jsx';

function getFeasibilityTone(classification) {
  if (classification === 'Feasible') return 'active';
  if (classification === 'Currently not feasible') return 'error';
  return 'warn';
}

function getScoreTone(score) {
  if (score >= 70) return 'active';
  if (score >= 45) return 'warn';
  return 'error';
}

function RefTags({ ids, label }) {
  if (!Array.isArray(ids) || ids.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] text-slate-500">{label}:</span>
      {ids.map((id) => (
        <span
          key={id}
          className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600"
        >
          {id}
        </span>
      ))}
    </div>
  );
}

export function ProjectAnalysisReport({ projectAnalysis, projectName, embedded = false }) {
  if (!projectAnalysis) return null;

  const { complexity = {}, feasibility = {}, considerations = [], baseline = {} } = projectAnalysis;
  const economic = feasibility.economic || null;

  return (
    <article className={embedded ? 'space-y-6' : 'mx-auto max-w-5xl space-y-8'}>
      {/* Header (standalone only) */}
      {!embedded && (
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
              Complexity &amp; Feasibility
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              {projectName || 'Untitled Project'}
            </h1>
            <p className="text-sm text-slate-600">
              Review technical, schedule, resource, and operational feasibility alongside weighted
              project complexity.
            </p>
          </div>

          <Link
            to="/workspace/roadmap"
            className="inline-flex shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            ← Back to Roadmap
          </Link>
        </header>
      )}

      {/* Overall Summary */}
      <section aria-label="Overall complexity and feasibility summary">
        <Card>
          <CardBody className="p-6">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
              <div>
                <dt className="text-xs text-slate-500">Complexity</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900">
                  {complexity.overallScore ?? 0}/100
                </dd>
                <p className="text-[11px] text-slate-500">{complexity.category}</p>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Feasibility</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900">
                  {feasibility.overallScore ?? 0}/100
                </dd>
                <p className="text-[11px] text-slate-500">{feasibility.category}</p>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Assessment</dt>
                <dd className="mt-1.5">
                  <Badge tone={getFeasibilityTone(feasibility.classification)}>
                    {feasibility.classification}
                  </Badge>
                </dd>
                <p className="mt-1 text-[11px] text-slate-500">
                  {considerations.length} consideration{considerations.length === 1 ? '' : 's'}
                </p>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Baseline duration</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900">
                  {baseline.expectedDuration
                    ? `${baseline.expectedDuration} ${baseline.durationUnit}`
                    : '—'}
                </dd>
                <p className="text-[11px] text-slate-500">
                  {baseline.totalPersonHours ? `${baseline.totalPersonHours} hrs` : 'Phase 8'}
                </p>
              </div>
            </dl>
          </CardBody>
        </Card>
      </section>

      <div className="space-y-3">
        {/* Complexity Section */}
        <CollapsibleSection
          title="Project Complexity Analysis"
          summary="Weighted across 10 technical, functional, and operational factors."
          meta={`${complexity.overallScore ?? 0}/100 · ${complexity.category || ''}`}
          defaultOpen
        >
          <div className="space-y-5">
            <ul className="space-y-3">
              {(complexity.factors || []).map((f) => (
                <li key={f.key} className="space-y-1 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">
                      {f.label}{' '}
                      <span className="font-mono text-[11px] font-normal text-slate-500">
                        ({f.weightPercent}%)
                      </span>
                    </span>
                    <span className="font-mono text-slate-700">
                      {f.score}/100 · {f.weightedContribution} pts
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-slate-100" aria-hidden="true">
                    <div
                      className="h-1.5 rounded bg-slate-700"
                      style={{ width: `${Math.max(4, Math.min(100, f.score))}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-600">{f.explanation}</p>
                </li>
              ))}
            </ul>

            {(complexity.mainDrivers?.length > 0 ||
              complexity.couldIncreaseComplexity?.length > 0 ||
              complexity.couldReduceComplexity?.length > 0) && (
              <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 text-xs sm:grid-cols-3">
                {complexity.mainDrivers?.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-slate-800">Main Drivers</h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600">
                      {complexity.mainDrivers.map((item, idx) => (
                        <li key={`md-${idx}`}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {complexity.couldIncreaseComplexity?.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-slate-800">Could Increase Complexity</h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600">
                      {complexity.couldIncreaseComplexity.map((item, idx) => (
                        <li key={`inc-${idx}`}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {complexity.couldReduceComplexity?.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-slate-800">Could Reduce Complexity</h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600">
                      {complexity.couldReduceComplexity.map((item, idx) => (
                        <li key={`dec-${idx}`}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {(complexity.components || []).length > 0 && (
              <div className="border-t border-slate-100 pt-4">
                <h3 className="mb-2 text-xs font-semibold text-slate-800">
                  Component-Level Complexity
                </h3>
                <ul className="divide-y divide-slate-100 text-xs">
                  {complexity.components.map((c, idx) => (
                    <li key={`${c.name}-${idx}`} className="space-y-1.5 py-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-slate-900">{c.name}</span>
                        <Badge tone="neutral">
                          {c.score}/100 · {c.category}
                        </Badge>
                      </div>
                      <p className="text-slate-600">{c.explanation}</p>
                      {c.challenges?.length > 0 && (
                        <p className="text-[11px] text-slate-500">
                          <span className="font-medium text-slate-700">Challenges:</span>{' '}
                          {c.challenges.join('; ')}
                        </p>
                      )}
                      <RefTags ids={c.relatedRequirementIds} label="Requirements" />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </CollapsibleSection>

        {/* Feasibility Section */}
        <CollapsibleSection
          title="Feasibility Assessment"
          summary={feasibility.classificationReason}
          meta={`${feasibility.overallScore ?? 0}/100 · ${feasibility.classification || ''}`}
          defaultOpen
        >
          <ul className="divide-y divide-slate-100 text-xs">
            {(feasibility.dimensions || []).map((dim) => (
              <li key={dim.key} className="space-y-1.5 py-3.5 first:pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {dim.label}{' '}
                    <span className="font-mono text-[11px] font-normal text-slate-500">
                      ({dim.weightPercent}%)
                    </span>
                  </span>
                  <Badge tone={getScoreTone(dim.score)}>
                    {dim.score}/100 · {dim.category}
                  </Badge>
                </div>
                <p className="leading-5 text-slate-700">{dim.explanation}</p>
                {dim.evidence?.length > 0 && (
                  <p className="text-[11px] text-slate-500">
                    <span className="font-medium text-slate-700">Evidence:</span>{' '}
                    {dim.evidence.join(' ')}
                  </p>
                )}
                {dim.limitations?.length > 0 && (
                  <p className="text-[11px] text-slate-500">
                    <span className="font-medium text-slate-700">Limitations:</span>{' '}
                    {dim.limitations.join(' ')}
                  </p>
                )}
                {dim.recommendations?.length > 0 && (
                  <p className="text-[11px] text-slate-500">
                    <span className="font-medium text-slate-700">Recommendation:</span>{' '}
                    {dim.recommendations.join(' ')}
                  </p>
                )}
              </li>
            ))}

            {economic && (
              <li className="space-y-1.5 py-3.5 last:pb-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {economic.label || 'Economic feasibility'}
                  </span>
                  {economic.status === 'assessed' && typeof economic.score === 'number' ? (
                    <Badge tone={getScoreTone(economic.score)}>
                      {economic.score}/100 · {economic.category}
                    </Badge>
                  ) : (
                    <Badge tone="planned">Requires further information</Badge>
                  )}
                </div>
                <p className="leading-5 text-slate-700">{economic.explanation}</p>
                {economic.recommendations?.length > 0 && (
                  <p className="text-[11px] text-slate-500">
                    <span className="font-medium text-slate-700">Recommendation:</span>{' '}
                    {economic.recommendations.join(' ')}
                  </p>
                )}
              </li>
            )}
          </ul>
        </CollapsibleSection>

        {/* Key Feasibility Considerations */}
        {considerations.length > 0 && (
          <CollapsibleSection
            title="Key Feasibility Considerations"
            summary="Important technical, integration, schedule, and dependency factors to keep in view."
            meta={`${considerations.length} item${considerations.length === 1 ? '' : 's'}`}
            defaultOpen
          >
            <ul className="divide-y divide-slate-100 text-xs">
              {considerations.map((item, idx) => (
                <li key={`${item.topic}-${idx}`} className="space-y-1.5 py-3 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{item.topic}</span>
                    <Badge tone="neutral">{item.category}</Badge>
                  </div>
                  <p className="leading-5 text-slate-700">{item.detail}</p>
                  <p className="text-slate-600">
                    <span className="font-medium text-slate-700">Recommendation:</span>{' '}
                    {item.recommendation}
                  </p>
                  <div className="flex flex-wrap gap-3 pt-0.5">
                    <RefTags ids={item.affectedMilestoneIds} label="Milestones" />
                    <RefTags ids={item.taskIds} label="Tasks" />
                    <RefTags ids={item.requirementIds} label="Req" />
                    <RefTags ids={item.deliverableIds} label="Del" />
                  </div>
                </li>
              ))}
            </ul>
          </CollapsibleSection>
        )}

        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
          <Link
            to="/workspace/roadmap"
            className="font-medium text-slate-800 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900"
          >
            View Development Roadmap →
          </Link>
          <Link
            to="/workspace/timeline"
            className="font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-slate-900 hover:decoration-slate-900"
          >
            View Timeline &amp; Effort →
          </Link>
        </div>
      </div>
    </article>
  );
}
