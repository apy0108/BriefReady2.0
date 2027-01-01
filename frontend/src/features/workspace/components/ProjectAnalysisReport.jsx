import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Card, CardBody, CardHeader } from '../../../components/ui/Card.jsx';
import { CollapsibleSection } from '../../../components/ui/CollapsibleSection.jsx';

function formatCurrency(amount, currency = 'INR') {
  const num = Number(amount || 0);
  const symbol =
    currency === 'INR' ? '₹' : currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£';
  try {
    return `${symbol}${num.toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US')}`;
  } catch {
    return `${symbol}${num}`;
  }
}

function getSeverityTone(severity) {
  if (severity === 'Critical' || severity === 'High') return 'error';
  if (severity === 'Medium') return 'warn';
  return 'active';
}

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

function RiskMatrix({ matrix }) {
  if (!Array.isArray(matrix) || matrix.length === 0) return null;

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[460px] space-y-1.5">
        <div className="grid grid-cols-[90px_repeat(5,minmax(0,1fr))] gap-1.5 text-[11px] text-slate-500">
          <span className="font-medium">Likelihood \ Impact</span>
          {[1, 2, 3, 4, 5].map((imp) => (
            <span key={imp} className="text-center font-medium">
              I{imp}
            </span>
          ))}
        </div>

        {matrix.map((row) => {
          const likelihood = row[0]?.likelihood;
          return (
            <div key={likelihood} className="grid grid-cols-[90px_repeat(5,minmax(0,1fr))] gap-1.5">
              <div className="flex items-center text-[11px] font-medium text-slate-600">
                L{likelihood}
              </div>
              {row.map((cell) => {
                const bg =
                  cell.severity === 'Critical'
                    ? 'bg-rose-100 border-rose-200 text-rose-900'
                    : cell.severity === 'High'
                      ? 'bg-amber-100 border-amber-200 text-amber-900'
                      : cell.severity === 'Medium'
                        ? 'bg-slate-100 border-slate-200 text-slate-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-900';

                return (
                  <div
                    key={`${cell.likelihood}-${cell.impact}`}
                    className={`min-h-[48px] rounded border p-1.5 text-[10px] ${bg}`}
                  >
                    <div className="flex items-center justify-between font-mono font-medium">
                      <span>{cell.score}</span>
                      <span>{cell.severity[0]}</span>
                    </div>
                    {cell.riskIds.length > 0 && (
                      <div className="mt-1 truncate font-mono text-[9px] opacity-90">
                        {cell.riskIds.join(', ')}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
        <p className="pt-1 text-[10px] text-slate-500">
          L = Likelihood (1–5), I = Impact (1–5), Score = L × I (L: Low, M: Medium, H: High, C:
          Critical).
        </p>
      </div>
    </div>
  );
}

export function ProjectAnalysisReport({ projectAnalysis, projectName, embedded = false }) {
  const [expandedRiskIds, setExpandedRiskIds] = useState(() => new Set());

  if (!projectAnalysis) return null;

  const {
    complexity = {},
    feasibility = {},
    risks = {},
    budget = {},
    baseline = {},
    summary = {},
  } = projectAnalysis;

  const currency = budget.currency || summary.currency || 'INR';
  const toggleRisk = (id) => {
    setExpandedRiskIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const register = risks.register || [];
  const severityCounts = risks.severityCounts || { Critical: 0, High: 0, Medium: 0, Low: 0 };

  return (
    <article className={embedded ? 'space-y-6' : 'mx-auto max-w-5xl space-y-8'}>
      {/* Header (standalone only) */}
      {!embedded && (
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
              Project Analysis
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              {projectName || 'Untitled Project'}
            </h1>
            <p className="text-sm text-slate-600">
              Understand your project&apos;s complexity, feasibility, risks and estimated budget.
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
      <section aria-label="Overall project analysis summary">
        <Card>
          <CardBody className="p-6">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-5">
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
                <div className="mt-0.5">
                  <Badge tone={getFeasibilityTone(feasibility.classification)}>
                    {feasibility.classification}
                  </Badge>
                </div>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Identified risks</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900">
                  {risks.totalRisks ?? register.length}
                </dd>
                <p className="text-[11px] text-slate-500">
                  {summary.criticalAndHighRisks ?? severityCounts.Critical + severityCounts.High}{' '}
                  critical/high
                </p>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Expected budget</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900">
                  {formatCurrency(budget.totals?.expected, currency)}
                </dd>
                <p className="text-[11px] text-slate-500">{budget.confidence} confidence</p>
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

            {(complexity.components || []).length > 0 && (
              <div className="border-t border-slate-100 pt-4">
                <h3 className="mb-2 text-xs font-semibold text-slate-800">
                  Component-Level Complexity
                </h3>
                <ul className="divide-y divide-slate-100 text-xs">
                  {complexity.components.map((c, idx) => (
                    <li key={`${c.name}-${idx}`} className="space-y-1 py-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-slate-900">{c.name}</span>
                        <Badge tone="neutral">
                          {c.score}/100 · {c.category}
                        </Badge>
                      </div>
                      <p className="text-slate-600">{c.explanation}</p>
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
              <li key={dim.key} className="space-y-1.5 py-3.5 first:pt-1 last:pb-1">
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
                {dim.recommendations?.length > 0 && (
                  <p className="text-[11px] text-slate-500">
                    <span className="font-medium text-slate-700">Recommendation:</span>{' '}
                    {dim.recommendations.join(' ')}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </CollapsibleSection>

        {/* Risk Section */}
        <CollapsibleSection
          title="Risk Register & 5×5 Matrix"
          meta={`${severityCounts.Critical}C · ${severityCounts.High}H · ${severityCounts.Medium}M · ${severityCounts.Low}L`}
          defaultOpen
        >
          <div className="space-y-6">
            <RiskMatrix matrix={risks.matrix} />

            {register.length === 0 ? (
              <p className="text-xs text-slate-500">No significant risks flagged.</p>
            ) : (
              <ul className="divide-y divide-slate-100 border-t border-slate-100 pt-2 text-xs">
                {register.map((risk) => {
                  const isOpen = expandedRiskIds.has(risk.id);
                  return (
                    <li key={risk.id} className="py-3">
                      <button
                        type="button"
                        onClick={() => toggleRisk(risk.id)}
                        aria-expanded={isOpen}
                        className="flex w-full flex-wrap items-start justify-between gap-2 text-left focus:outline-none focus-visible:underline"
                      >
                        <div className="space-y-0.5">
                          <span className="font-mono text-[11px] text-slate-500">
                            {isOpen ? '▾' : '▸'} {risk.id}
                          </span>{' '}
                          <span className="font-semibold text-slate-900">{risk.title}</span>
                          <p className="text-[11px] text-slate-500">
                            {risk.category} · L{risk.likelihood} × I{risk.impact} = {risk.riskScore}
                          </p>
                        </div>
                        <Badge tone={getSeverityTone(risk.severity)}>{risk.severity}</Badge>
                      </button>

                      {isOpen && (
                        <div className="mt-2.5 space-y-2 border-l-2 border-slate-200 pl-4 text-slate-700">
                          <p className="leading-5">{risk.description}</p>
                          <p>
                            <span className="font-medium text-slate-800">Mitigation:</span>{' '}
                            {risk.mitigation}
                          </p>
                          <p>
                            <span className="font-medium text-slate-800">Contingency:</span>{' '}
                            {risk.contingencyPlan}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Owner: {risk.ownerRole} · Status: {risk.status}
                          </p>
                          <div className="flex flex-wrap gap-3">
                            <RefTags ids={risk.affectedMilestoneIds} label="Milestones" />
                            <RefTags ids={risk.taskIds} label="Tasks" />
                            <RefTags ids={risk.requirementIds} label="Req" />
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </CollapsibleSection>

        {/* Budget Section */}
        <CollapsibleSection
          title="Estimated Development Budget"
          summary={budget.rateBasis}
          meta={`${formatCurrency(budget.totals?.expected, currency)} expected (${currency})`}
          defaultOpen
        >
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[
                ['Minimum', budget.totals?.minimum, false],
                ['Expected', budget.totals?.expected, true],
                ['Conservative', budget.totals?.conservative, false],
              ].map(([label, value, primary]) => (
                <Card key={label} className={primary ? 'border-slate-900/30' : ''}>
                  <CardHeader className="py-2.5">
                    <span className="text-[11px] font-medium text-slate-500">{label}</span>
                  </CardHeader>
                  <CardBody className="py-3">
                    <p className="text-xl font-semibold text-slate-900">
                      {formatCurrency(value, currency)}
                    </p>
                  </CardBody>
                </Card>
              ))}
            </div>

            {budget.roleAllocations?.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4 font-medium">Role</th>
                      <th className="py-2 pr-4 text-right font-medium">Hours</th>
                      <th className="py-2 pr-4 text-right font-medium">Assumed rate/hr</th>
                      <th className="py-2 text-right font-medium">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {budget.roleAllocations.map((r, idx) => (
                      <tr key={`${r.role}-${idx}`}>
                        <td className="py-2.5 pr-4 font-medium text-slate-900">{r.role}</td>
                        <td className="py-2.5 pr-4 text-right font-mono text-slate-700">
                          {r.hours}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono text-slate-600">
                          {formatCurrency(r.hourlyRate, currency)}
                        </td>
                        <td className="py-2.5 text-right font-mono font-medium text-slate-900">
                          {formatCurrency(r.cost, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-[11px] text-slate-500">
                  Allocated: {budget.allocatedHours} hrs vs Phase 8 baseline:{' '}
                  {budget.phase8BaselineHours} hrs · Contingency ({budget.contingency?.percent}%):{' '}
                  {formatCurrency(budget.contingency?.amount, currency)}
                </p>
              </div>
            )}

            {(budget.oneTimeInfrastructure?.items?.length > 0 ||
              budget.recurringInfrastructure?.items?.length > 0) && (
              <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <div>
                  <h3 className="font-semibold text-slate-900">One-Time Costs</h3>
                  <ul className="mt-1.5 space-y-1 text-slate-600">
                    {(budget.oneTimeInfrastructure?.items || []).map((i, idx) => (
                      <li key={`ot-${idx}`} className="flex justify-between gap-2">
                        <span>{i.service}</span>
                        <span className="font-mono">
                          {formatCurrency(i.expectedAmount, currency)}
                        </span>
                      </li>
                    ))}
                    {(budget.oneTimeInfrastructure?.items || []).length === 0 && (
                      <li className="text-slate-400">None specified</li>
                    )}
                  </ul>
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900">Recurring Operational Costs</h3>
                  <ul className="mt-1.5 space-y-1 text-slate-600">
                    {(budget.recurringInfrastructure?.items || []).map((i, idx) => (
                      <li key={`rec-${idx}`} className="flex justify-between gap-2">
                        <span>
                          {i.service}{' '}
                          <span className="text-[10px] text-slate-400">({i.billingPeriod})</span>
                        </span>
                        <span className="font-mono">
                          {formatCurrency(i.expectedAmount, currency)}
                        </span>
                      </li>
                    ))}
                    {(budget.recurringInfrastructure?.items || []).length === 0 && (
                      <li className="text-slate-400">None specified</li>
                    )}
                  </ul>
                </div>
              </div>
            )}

            {budget.assumptions?.length > 0 && (
              <div className="border-t border-slate-100 pt-3">
                <h3 className="mb-1.5 font-semibold text-slate-900">Budget Assumptions</h3>
                <ul className="list-disc space-y-1 pl-4 text-slate-600">
                  {budget.assumptions.map((a, idx) => (
                    <li key={`ba-${idx}`}>
                      <span className="font-medium text-slate-700">[{a.classification}]</span>{' '}
                      {a.description}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </CollapsibleSection>

        {/* Roadmap & Risk Connection */}
        <CollapsibleSection
          title="Roadmap & Risk Connection"
          meta={`${register.filter((r) => r.affectedMilestoneIds?.length || r.taskIds?.length).length} linked`}
          defaultOpen={false}
        >
          <div className="space-y-3 text-xs">
            <ul className="divide-y divide-slate-100">
              {register
                .filter((r) => r.affectedMilestoneIds?.length || r.taskIds?.length)
                .map((r) => (
                  <li key={`lnk-${r.id}`} className="space-y-1 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-slate-900">
                        {r.id}: {r.title}
                      </span>
                      <Badge tone={getSeverityTone(r.severity)}>{r.severity}</Badge>
                    </div>
                    <p className="text-slate-600">{r.mitigation}</p>
                    <div className="flex flex-wrap gap-3">
                      <RefTags ids={r.affectedMilestoneIds} label="Milestones" />
                      <RefTags ids={r.taskIds} label="Tasks" />
                    </div>
                  </li>
                ))}
            </ul>
            <Link
              to="/workspace/roadmap"
              className="inline-block font-medium text-slate-800 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900"
            >
              View full Development Roadmap →
            </Link>
          </div>
        </CollapsibleSection>
      </div>
    </article>
  );
}
