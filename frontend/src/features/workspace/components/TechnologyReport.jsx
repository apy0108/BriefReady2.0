import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../../../components/ui/Card.jsx';
import { CollapsibleSection } from '../../../components/ui/CollapsibleSection.jsx';
import { useClassificationSession } from '../context/ClassificationContext.jsx';

const COMPONENT_LABELS = [
  ['frontend', 'Frontend'],
  ['backend', 'Backend'],
  ['database', 'Database'],
  ['authentication', 'Authentication'],
  ['deployment', 'Deployment'],
  ['other', 'Other'],
];

function getRatingTone(rating) {
  if (rating === 'High' || rating === 'Good') return 'active';
  if (rating === 'Moderate') return 'warn';
  if (rating === 'Low') return 'error';
  return 'neutral';
}

function getComplexityLabel(score) {
  if (score <= 3) return 'Low';
  if (score <= 6) return 'Moderate';
  if (score <= 8) return 'High';
  return 'Very high';
}

function getComplexityTone(score) {
  if (score <= 3) return 'active';
  if (score <= 6) return 'warn';
  return 'error';
}

function StackComponentsList({ components }) {
  if (!components) return null;
  const rows = COMPONENT_LABELS.filter(
    ([key]) => Array.isArray(components[key]) && components[key].length > 0
  );
  if (rows.length === 0) return null;
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
      {rows.map(([key, label]) => (
        <div key={key}>
          <dt className="text-slate-500">{label}</dt>
          <dd className="mt-0.5 font-medium text-slate-900">{components[key].join(', ')}</dd>
        </div>
      ))}
    </dl>
  );
}

function ComparisonTable({ rows, stackOptions, showDomain = false }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return <p className="text-xs text-slate-500">No comparison criteria applicable.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-xs">
        <thead>
          <tr className="border-b border-slate-200 text-slate-500">
            {showDomain && <th className="py-2 pr-4 font-medium">Domain</th>}
            <th className="py-2 pr-4 font-medium">Criteria</th>
            {stackOptions.map((stack) => (
              <th key={stack.stackId} className="py-2 pr-4 font-medium text-slate-800">
                {stack.stackName}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, idx) => {
            const byId = new Map((row.values || []).map((v) => [v.stackId, v]));
            return (
              <tr key={`${row.domain || 'std'}-${row.criterion}-${idx}`} className="align-top">
                {showDomain && (
                  <td className="py-3 pr-4 font-medium whitespace-nowrap text-slate-500">
                    {row.domain}
                  </td>
                )}
                <td className="py-3 pr-4 font-medium text-slate-900">{row.criterion}</td>
                {stackOptions.map((stack) => {
                  const cell = byId.get(stack.stackId);
                  const isComplexityRow = /^(development\s+)?complexity$/i.test(row.criterion);
                  const badgeTone = isComplexityRow
                    ? getComplexityTone(stack.complexityScore)
                    : getRatingTone(cell?.rating);
                  const badgeLabel = isComplexityRow
                    ? getComplexityLabel(stack.complexityScore)
                    : cell?.rating;
                  const cellText = isComplexityRow
                    ? `${getComplexityLabel(stack.complexityScore)} (${stack.complexityScore}/10)`
                    : cell?.value;
                  return (
                    <td key={stack.stackId} className="py-3 pr-4 text-slate-700">
                      {cell || isComplexityRow ? (
                        <div className="space-y-1">
                          <Badge tone={badgeTone}>{badgeLabel}</Badge>
                          <p className="leading-5">{cellText}</p>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const SCORE_CRITERIA = [
  ['requirementCompatibility', 'Requirement compatibility', 0.3],
  ['implementationFeasibility', 'Implementation feasibility', 0.25],
  ['performanceAndScalability', 'Performance & scalability', 0.15],
  ['securitySuitability', 'Security suitability', 0.1],
  ['maintenanceAndEcosystem', 'Maintenance & ecosystem', 0.1],
  ['operationalComplexity', 'Operational simplicity', 0.1],
];

function ScoreBreakdownTable({ stackOptions, summaryWeights }) {
  if (!Array.isArray(stackOptions) || stackOptions.length === 0) return null;
  const hasAny = stackOptions.some((s) => s.scoreBreakdown && typeof s.scoreBreakdown === 'object');
  if (!hasAny) return null;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[600px] text-left text-xs">
        <thead>
          <tr className="border-b border-slate-200 text-slate-500">
            <th className="py-2 pr-4 font-medium">Evaluation criteria</th>
            <th className="py-2 pr-4 font-medium">Weight</th>
            {stackOptions.map((stack) => (
              <th key={stack.stackId} className="py-2 pr-4 font-medium text-slate-800">
                {stack.stackName}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {SCORE_CRITERIA.map(([key, label, defaultWeight]) => {
            const weight = summaryWeights?.[key] ?? defaultWeight;
            return (
              <tr key={key}>
                <td className="py-2.5 pr-4 font-medium text-slate-800">{label}</td>
                <td className="py-2.5 pr-4 font-mono text-slate-500">
                  {Math.round(weight * 100)}%
                </td>
                {stackOptions.map((stack) => {
                  const rawScore = stack.scoreBreakdown?.[key];
                  const weighted =
                    typeof rawScore === 'number' ? Math.round(rawScore * weight * 10) / 10 : null;
                  return (
                    <td key={stack.stackId} className="py-2.5 pr-4 font-mono text-slate-700">
                      {typeof rawScore === 'number' ? (
                        <span>
                          {rawScore}
                          <span className="text-slate-400"> ({weighted} pts)</span>
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
          <tr className="border-t border-slate-200 bg-slate-50/70 font-semibold text-slate-900">
            <td className="py-2.5 pr-4">Calculated suitability score</td>
            <td className="py-2.5 pr-4 font-mono text-slate-500">100%</td>
            {stackOptions.map((stack) => (
              <td key={stack.stackId} className="py-2.5 pr-4 font-mono">
                {stack.technicalSuitabilityScore}/100
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function TechnologyReport({ technologyAnalysis, projectName, embedded = false }) {
  const navigate = useNavigate();
  const { runStage, stageStates } = useClassificationSession();
  const [standaloneRunning, setStandaloneRunning] = useState(false);

  if (!technologyAnalysis) return null;

  const isEstimating = standaloneRunning || stageStates?.timeline?.status === 'in_progress';
  const handleContinueToTimeline = async () => {
    if (isEstimating) return;
    setStandaloneRunning(true);
    try {
      const res = await runStage('timeline', { force: true });
      if (res.ok) navigate('/workspace/timeline');
    } finally {
      setStandaloneRunning(false);
    }
  };

  const {
    stackOptions = [],
    standardComparison = [],
    advancedComparison = [],
    recommendedStack = null,
    optionalTechnologies = [],
    technologyRecommendations = [],
  } = technologyAnalysis;

  const preferred =
    stackOptions.find((s) => s.stackId === recommendedStack?.stackId) || stackOptions[0] || null;
  const alternatives = preferred ? stackOptions.filter((s) => s.stackId !== preferred.stackId) : [];

  return (
    <article className={embedded ? 'space-y-6' : 'mx-auto max-w-5xl space-y-8'}>
      {/* Header (standalone only) */}
      {!embedded && (
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
              Technology Recommendations
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              {projectName || 'Untitled Project'}
            </h1>
          </div>

          <Link
            to="/workspace/scope"
            className="inline-flex shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            ← Back to Project Scope
          </Link>
        </header>
      )}

      {/* Section 1: Recommended Stack */}
      {preferred && (
        <section aria-labelledby="recommended-stack-heading">
          <Card className="border-slate-900/20">
            <CardHeader className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="active">Recommended Stack</Badge>
                  {recommendedStack?.equallySuitableAlternatives && (
                    <Badge tone="warn">Alternatives equally suitable</Badge>
                  )}
                </div>
                <h2 id="recommended-stack-heading" className="text-xl font-semibold text-slate-900">
                  {preferred.stackName}
                </h2>
                <p className="text-xs text-slate-500">{preferred.suitableFor}</p>
              </div>

              <dl className="flex flex-wrap gap-5 text-right">
                <div>
                  <dt className="text-[11px] text-slate-500">Suitability</dt>
                  <dd className="text-lg font-semibold text-slate-900">
                    {preferred.technicalSuitabilityScore}/100
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">Complexity</dt>
                  <dd className="text-lg font-semibold text-slate-900">
                    {preferred.complexityScore}/10
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">Feasibility</dt>
                  <dd className="text-lg font-semibold text-slate-900">
                    {preferred.feasibilityScore}/10
                  </dd>
                </div>
              </dl>
            </CardHeader>

            <CardBody className="space-y-5 p-6">
              <StackComponentsList components={preferred.components} />

              <div className="border-t border-slate-100 pt-4">
                <h3 className="text-xs font-medium text-slate-500">
                  Why this stack is recommended
                </h3>
                <p className="mt-1 text-sm leading-6 text-slate-800">
                  {recommendedStack?.reason || preferred.justification}
                </p>
              </div>

              {recommendedStack?.tradeOffs?.length > 0 && (
                <div className="border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-medium text-slate-500">Key trade-offs</h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-5 text-slate-700">
                    {recommendedStack.tradeOffs.map((item, idx) => (
                      <li key={`to-${idx}`}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardBody>
          </Card>
        </section>
      )}

      {/* Section 2: Alternative Stacks */}
      {alternatives.length > 0 && (
        <section aria-labelledby="alternatives-heading" className="space-y-3">
          <h2
            id="alternatives-heading"
            className="text-xs font-semibold tracking-wide text-slate-500 uppercase"
          >
            Alternative Stack Options
          </h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {alternatives.map((stack) => (
              <Card key={stack.stackId}>
                <CardHeader className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{stack.stackName}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">{stack.suitableFor}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-mono text-slate-600">
                    <span>{stack.technicalSuitabilityScore}/100</span>
                    <span>·</span>
                    <span>C:{stack.complexityScore}</span>
                    <span>·</span>
                    <span>F:{stack.feasibilityScore}</span>
                  </div>
                </CardHeader>
                <CardBody className="space-y-4">
                  <StackComponentsList components={stack.components} />

                  <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2">
                    <div>
                      <p className="font-medium text-slate-700">Advantages</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600">
                        {stack.advantages.map((adv, idx) => (
                          <li key={`adv-${idx}`}>{adv}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-medium text-slate-700">Disadvantages</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600">
                        {stack.disadvantages.map((dis, idx) => (
                          <li key={`dis-${idx}`}>{dis}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Complexity: {getComplexityLabel(stack.complexityScore)} ({stack.complexityScore}
                    /10)
                  </p>
                </CardBody>
              </Card>
            ))}
          </div>
        </section>
      )}

      <div className="space-y-3">
        {/* Section 3: Standard Comparison */}
        <CollapsibleSection
          title="Standard Technology Stack Comparison"
          summary="Plain-language comparison across suitability, speed, security, maintenance, and cost drivers."
          meta={`${standardComparison.length} criteria`}
          defaultOpen
        >
          <ComparisonTable rows={standardComparison} stackOptions={stackOptions} />
        </CollapsibleSection>

        {/* Section 4: Advanced Comparison */}
        <CollapsibleSection
          title="Advanced Technology Stack Comparison"
          summary="Deeper technical trade-offs covering domains relevant to this project."
          meta={`${advancedComparison.length} criteria`}
          defaultOpen={false}
        >
          <ComparisonTable rows={advancedComparison} stackOptions={stackOptions} showDomain />
        </CollapsibleSection>

        {/* Section 5: Individual Technology Recommendations */}
        {technologyRecommendations.length > 0 && (
          <CollapsibleSection
            title="Technology Breakdown"
            meta={`${technologyRecommendations.length} items`}
            defaultOpen={false}
          >
            <ul className="divide-y divide-slate-100">
              {technologyRecommendations.map((tech) => (
                <li key={tech.id} className="space-y-1.5 py-3.5 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-500">{tech.id}</span>
                      <h4 className="text-sm font-semibold text-slate-900">{tech.name}</h4>
                      <span className="text-xs text-slate-500">{tech.category}</span>
                    </div>
                    <Badge tone={tech.necessity === 'required' ? 'active' : 'neutral'}>
                      {tech.necessity === 'required' ? 'Required' : 'Optional'}
                    </Badge>
                  </div>
                  <p className="text-xs leading-5 text-slate-700">{tech.reason}</p>
                  <p className="text-xs text-slate-500">
                    <span className="font-medium text-slate-600">Limitation:</span>{' '}
                    {tech.limitation}
                  </p>
                </li>
              ))}
            </ul>
          </CollapsibleSection>
        )}

        {/* Section 6: Optional Technologies */}
        <CollapsibleSection
          title="Optional Technologies"
          meta={`${optionalTechnologies.length} items`}
          defaultOpen={optionalTechnologies.length > 0}
        >
          {optionalTechnologies.length === 0 ? (
            <p className="text-xs text-slate-500">No optional add-on technologies identified.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {optionalTechnologies.map((opt, idx) => (
                <li key={`${opt.name}-${idx}`} className="space-y-1 py-3 first:pt-1 last:pb-1">
                  <h4 className="text-sm font-semibold text-slate-900">{opt.name}</h4>
                  <p className="text-xs text-slate-700">{opt.provides}</p>
                  <p className="text-xs text-slate-500">
                    <span className="font-medium text-slate-600">Why deferred:</span>{' '}
                    {opt.notNeededReason}
                  </p>
                  <p className="text-xs text-slate-500">
                    <span className="font-medium text-slate-600">When to introduce:</span>{' '}
                    {opt.whenToIntroduce}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CollapsibleSection>

        {/* Section 7: Recommendation Explanation & Scoring Transparency */}
        {recommendedStack && (
          <CollapsibleSection title="Recommendation Rationale & Scoring Breakdown" defaultOpen>
            <div className="space-y-4 text-xs leading-5 text-slate-700">
              <p>{recommendedStack.whyOverAlternatives}</p>
              <ScoreBreakdownTable
                stackOptions={stackOptions}
                summaryWeights={technologyAnalysis.summary?.weights}
              />
              {recommendedStack.assumptions?.length > 0 && (
                <div>
                  <p className="font-medium text-slate-800">Assumptions</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600">
                    {recommendedStack.assumptions.map((a, idx) => (
                      <li key={`ass-${idx}`}>{a}</li>
                    ))}
                  </ul>
                </div>
              )}
              {recommendedStack.decisionsRequiringApproval?.length > 0 && (
                <div>
                  <p className="font-medium text-slate-800">Decisions requiring client approval</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600">
                    {recommendedStack.decisionsRequiringApproval.map((d, idx) => (
                      <li key={`dec-${idx}`}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                Scores are unweighted 0–100 AI-assisted comparative evaluations multiplied by the
                listed weights on the server so displayed totals match the exact calculation.
              </p>
            </div>
          </CollapsibleSection>
        )}
      </div>

      {/* Footer Navigation (standalone only) */}
      {!embedded && (
        <footer className="flex flex-col gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <Link
            to="/workspace/scope"
            className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            Back to Project Scope
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="primary"
              disabled={isEstimating}
              onClick={handleContinueToTimeline}
            >
              {isEstimating ? 'Estimating…' : 'Continue to Timeline and Effort Estimation'}
            </Button>
          </div>
        </footer>
      )}
    </article>
  );
}
