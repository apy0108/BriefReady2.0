import { Fragment, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../../../components/ui/Card.jsx';
import { CollapsibleSection } from '../../../components/ui/CollapsibleSection.jsx';
import { useClassificationSession } from '../context/ClassificationContext.jsx';

function getConfidenceTone(level) {
  if (level === 'High') return 'active';
  if (level === 'Medium') return 'warn';
  return 'error';
}

function getComplexityTone(level) {
  if (level === 'Low') return 'active';
  if (level === 'Moderate') return 'warn';
  return 'error';
}

function getDepStatusTone(status) {
  if (status === 'Confirmed') return 'active';
  if (status === 'Blocked') return 'error';
  return 'warn';
}

function getScopeBadge(scope) {
  if (scope === 'Confirmed') return { tone: 'active', label: 'Confirmed' };
  if (scope === 'Directly implied') return { tone: 'neutral', label: 'Directly implied' };
  if (scope === 'Conditional') return { tone: 'warn', label: 'Conditional' };
  return { tone: 'planned', label: 'Optional' };
}

function formatDuration(duration, unit) {
  const label = duration === 1 && unit?.endsWith('s') ? unit.slice(0, -1) : unit;
  return `${duration} ${label}`;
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

export function TimelineReport({ timelineAnalysis, projectName, embedded = false }) {
  const navigate = useNavigate();
  const { runStage, stageStates } = useClassificationSession();
  const [expandedTaskIds, setExpandedTaskIds] = useState(() => new Set());
  const [standaloneRunning, setStandaloneRunning] = useState(false);

  if (!timelineAnalysis) return null;

  const isGeneratingRoadmap = standaloneRunning || stageStates?.roadmap?.status === 'in_progress';
  const handleContinueToRoadmap = async () => {
    if (isGeneratingRoadmap) return;
    setStandaloneRunning(true);
    try {
      const res = await runStage('roadmap', { force: true });
      if (res.ok) navigate('/workspace/roadmap');
    } finally {
      setStandaloneRunning(false);
    }
  };

  const {
    projectSummary = {},
    overallEstimate = {},
    effortSummary = {},
    taskEstimates = [],
    stageEstimates = [],
    dependencies = [],
    teamScenarios = [],
    assumptions = [],
    scheduleConcerns = [],
    confidence = {},
    summary = {},
  } = timelineAnalysis;

  const toggleTask = (id) => {
    setExpandedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const maxStageHours = Math.max(
    1,
    ...stageEstimates.map((stage) => Number(stage.effortHours || 0))
  );

  const scenarios = [
    { key: 'bestCase', label: 'Best case', data: overallEstimate.bestCase, primary: false },
    { key: 'expected', label: 'Expected', data: overallEstimate.expected, primary: true },
    {
      key: 'conservative',
      label: 'Conservative',
      data: overallEstimate.conservative,
      primary: false,
    },
  ];

  return (
    <article className={embedded ? 'space-y-6' : 'mx-auto max-w-5xl space-y-8'}>
      {/* Header (standalone only) */}
      {!embedded && (
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
              Timeline and Effort Estimation
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              {projectName || projectSummary.projectName || 'Untitled Project'}
            </h1>
          </div>

          <Link
            to="/workspace/technology"
            className="inline-flex shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            ← Back to Technology Recommendations
          </Link>
        </header>
      )}

      {/* Section 1: Overall Project Estimate */}
      <section aria-labelledby="overall-estimate-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="overall-estimate-heading"
            className="text-xs font-semibold tracking-wide text-slate-500 uppercase"
          >
            Overall Project Estimate
          </h2>
          {confidence.level && (
            <Badge tone={getConfidenceTone(confidence.level)}>{confidence.level} confidence</Badge>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {scenarios.map(({ key, label, data, primary }) => (
            <Card key={key} className={primary ? 'border-slate-900/30 bg-white' : 'bg-white'}>
              <CardBody className="space-y-2 p-5">
                <p className="text-xs font-medium text-slate-500">{label}</p>
                <p
                  className={
                    primary
                      ? 'text-2xl font-semibold tracking-tight text-slate-900'
                      : 'text-xl font-semibold tracking-tight text-slate-800'
                  }
                >
                  {data ? formatDuration(data.duration, data.unit) : '—'}
                </p>
                {data?.assumptions?.length > 0 && (
                  <p className="text-xs leading-5 text-slate-500">
                    {data.assumptions.slice(0, 2).join(' ')}
                  </p>
                )}
                {data?.keyFactors?.length > 0 && (
                  <p className="text-[11px] leading-4 text-slate-400">
                    Factors: {data.keyFactors.slice(0, 2).join(' · ')}
                  </p>
                )}
              </CardBody>
            </Card>
          ))}
        </div>

        {projectSummary.calendarTimeNote && (
          <p className="text-xs text-slate-500">{projectSummary.calendarTimeNote}</p>
        )}
      </section>

      {/* Section 2: Total Development Effort */}
      <section aria-labelledby="effort-summary-heading">
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="effort-summary-heading"
              className="text-xs font-semibold tracking-wide text-slate-500 uppercase"
            >
              Total Development Effort
            </h2>
            <span className="text-[11px] text-slate-500">
              {projectSummary.recommendedStack || 'Recommended stack'}
            </span>
          </CardHeader>
          <CardBody className="space-y-4">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
              <div>
                <dt className="text-xs text-slate-500">Total person-hours</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900">
                  {effortSummary.totalPersonHours ?? 0} hrs
                </dd>
                {typeof effortSummary.totalMinimumHours === 'number' && (
                  <p className="text-[11px] text-slate-500">
                    Range: {effortSummary.totalMinimumHours}–{effortSummary.totalMaximumHours} hrs
                  </p>
                )}
              </div>
              <div>
                <dt className="text-xs text-slate-500">Total person-days</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900">
                  {effortSummary.totalPersonDays ?? 0} days
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Calendar working days</dt>
                <dd className="mt-1 text-lg font-medium text-slate-800">
                  {effortSummary.reconciliation?.expectedWorkingDays ??
                    (overallEstimate.expected
                      ? overallEstimate.expected.duration * (effortSummary.workingDaysPerWeek ?? 5)
                      : '—')}{' '}
                  days
                </dd>
                <p className="text-[11px] text-slate-500">
                  {effortSummary.workingDaysPerWeek ?? 5} days/wk elapsed
                </p>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Direct effort basis</dt>
                <dd className="mt-1 text-lg font-medium text-slate-800">
                  {effortSummary.workingHoursPerDay ?? 8} hrs/day
                </dd>
                <p className="text-[11px] text-slate-500">
                  {effortSummary.reconciliation?.criticalPathHours
                    ? `Critical path: ${effortSummary.reconciliation.criticalPathHours} hrs`
                    : `${effortSummary.workingDaysPerWeek ?? 5} days/week`}
                </p>
              </div>
            </dl>
            {effortSummary.scopeBreakdown && (
              <div className="space-y-2 border-t border-slate-100 pt-4">
                <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-slate-500">Explicitly confirmed</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                      {effortSummary.scopeBreakdown.confirmedOnlyHours ??
                        effortSummary.scopeBreakdown.confirmedScopeHours}{' '}
                      hrs
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Directly implied</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-slate-800">
                      {effortSummary.scopeBreakdown.directlyImpliedHours ?? 0} hrs
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Conditional effort</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-amber-800">
                      {effortSummary.scopeBreakdown.conditionalEffortHours} hrs
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Optional effort</dt>
                    <dd className="mt-0.5 font-mono font-medium text-slate-700">
                      {effortSummary.scopeBreakdown.optionalEffortHours} hrs
                    </dd>
                  </div>
                </dl>
                <p className="text-[11px] text-slate-500">
                  Directly implied work is included in the main scope estimate (
                  {effortSummary.scopeBreakdown.confirmedScopeHours} hrs confirmed + directly
                  implied; {effortSummary.scopeBreakdown.totalWithConditionalHours} hrs including
                  conditional tasks).
                </p>
              </div>
            )}
            <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-600">
              <p>
                {effortSummary.reconciliation?.explanation ||
                  `Effort measures total hands-on work across tasks (person-hours/person-days). Calendar duration reflects elapsed working time accounting for task dependencies and parallel work. ${projectSummary.estimationBasis || ''}`}
              </p>
              {effortSummary.reconciliation && (
                <p className="text-[11px] text-slate-500">
                  Stage/task reconciliation: {effortSummary.reconciliation.stageEffortSum} hrs vs{' '}
                  {effortSummary.reconciliation.taskEffortSum} hrs (
                  {effortSummary.reconciliation.balanced ? 'balanced' : 'adjusted'}).{' '}
                  {effortSummary.reconciliation.roundingNote}
                </p>
              )}
              {effortSummary.reconciliation?.teamScenarioWarnings?.length > 0 && (
                <p className="text-[11px] text-amber-800">
                  Dependency warning: {effortSummary.reconciliation.teamScenarioWarnings.join(' ')}
                </p>
              )}
            </div>
          </CardBody>
        </Card>
      </section>

      <div className="space-y-3">
        {/* Section 3: Task-Level Breakdown */}
        <CollapsibleSection
          title="Task-Level Effort Breakdown"
          meta={`${summary.taskCount ?? taskEstimates.length} tasks`}
          defaultOpen
        >
          {taskEstimates.length === 0 ? (
            <p className="text-xs text-slate-500">No task estimates returned.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Task</th>
                    <th className="py-2 pr-4 font-medium">Scope</th>
                    <th className="py-2 pr-4 text-right font-medium">Estimated effort</th>
                    <th className="py-2 pr-4 font-medium">Range</th>
                    <th className="py-2 pr-4 font-medium">Complexity</th>
                    <th className="py-2 font-medium">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {taskEstimates.map((task) => {
                    const isOpen = expandedTaskIds.has(task.id);
                    const scopeBadge = getScopeBadge(task.scopeClassification);
                    return (
                      <Fragment key={task.id}>
                        <tr className="align-top hover:bg-slate-50/70">
                          <td className="py-3 pr-4">
                            <button
                              type="button"
                              onClick={() => toggleTask(task.id)}
                              aria-expanded={isOpen}
                              className="flex items-start gap-2 text-left focus:outline-none focus-visible:underline"
                            >
                              <span
                                className="mt-0.5 font-mono text-[10px] text-slate-400"
                                aria-hidden="true"
                              >
                                {isOpen ? '▾' : '▸'}
                              </span>
                              <span>
                                <span className="font-mono text-[11px] text-slate-500">
                                  {task.id}
                                </span>{' '}
                                <span className="font-medium text-slate-900">{task.name}</span>
                                <span className="block text-[11px] text-slate-500">
                                  {task.category}
                                </span>
                              </span>
                            </button>
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap">
                            <Badge tone={scopeBadge.tone}>{scopeBadge.label}</Badge>
                          </td>
                          <td className="py-3 pr-4 text-right font-mono font-medium whitespace-nowrap text-slate-900">
                            {task.estimatedHours} hrs
                          </td>
                          <td className="py-3 pr-4 font-mono whitespace-nowrap text-slate-600">
                            {task.minimumHours}–{task.maximumHours} hrs
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap">
                            <Badge tone={getComplexityTone(task.complexity)}>
                              {task.complexity}
                            </Badge>
                          </td>
                          <td className="py-3 whitespace-nowrap">
                            <Badge tone={getConfidenceTone(task.confidence)}>
                              {task.confidence}
                            </Badge>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-slate-50/60">
                            <td colSpan={6} className="space-y-2 px-6 py-3 text-xs text-slate-700">
                              <p className="leading-5">{task.description}</p>
                              {task.scopeNote && (
                                <p className="text-[11px] text-slate-600">
                                  <span className="font-medium text-slate-700">Scope note:</span>{' '}
                                  {task.scopeNote}
                                </p>
                              )}
                              <div className="flex flex-wrap gap-4">
                                <RefTags ids={task.relatedRequirementIds} label="Requirements" />
                                <RefTags ids={task.relatedDeliverableIds} label="Deliverables" />
                                <RefTags ids={task.dependencyIds} label="Depends on" />
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CollapsibleSection>

        {/* Section 4: Development Stage Estimates */}
        <CollapsibleSection
          title="Development Stage Estimates"
          summary="Time-estimation grouping (not a milestone roadmap)."
          meta={`${stageEstimates.length} stages`}
          defaultOpen
        >
          {stageEstimates.length === 0 ? (
            <p className="text-xs text-slate-500">No stage estimates available.</p>
          ) : (
            <>
              <ul className="divide-y divide-slate-100">
                {stageEstimates.map((stage, idx) => {
                  const widthPct = Math.max(
                    6,
                    Math.round((Number(stage.effortHours || 0) / maxStageHours) * 100)
                  );
                  return (
                    <li key={`${stage.stageName}-${idx}`} className="space-y-2 py-3.5 first:pt-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">{stage.stageName}</span>
                        <span className="font-mono text-slate-600">
                          {formatDuration(stage.duration, stage.unit)} · {stage.effortHours} hrs
                        </span>
                      </div>
                      <div className="h-2 w-full rounded bg-slate-100" aria-hidden="true">
                        <div
                          className="h-2 rounded bg-slate-700"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                      <p className="text-xs leading-5 text-slate-600">{stage.explanation}</p>
                      <RefTags ids={stage.taskIds} label="Tasks" />
                    </li>
                  );
                })}
              </ul>
              {effortSummary.reconciliation?.stageDurationExplanation && (
                <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                  {effortSummary.reconciliation.stageDurationExplanation}
                </p>
              )}
            </>
          )}
        </CollapsibleSection>

        {/* Section 5: Schedule Dependencies */}
        <CollapsibleSection
          title="Schedule Dependencies"
          meta={`${dependencies.length} items`}
          defaultOpen={dependencies.length > 0}
        >
          {dependencies.length === 0 ? (
            <p className="text-xs text-slate-500">No schedule-affecting dependencies flagged.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {dependencies.map((dep) => (
                <li key={dep.id} className="space-y-1.5 py-3.5 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-500">{dep.id}</span>
                      {dep.relatedPhase6DependencyId && (
                        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                          {dep.relatedPhase6DependencyId}
                        </span>
                      )}
                    </div>
                    <Badge tone={getDepStatusTone(dep.status)}>{dep.status}</Badge>
                  </div>
                  <p className="text-xs font-medium text-slate-900">{dep.description}</p>
                  <p className="text-xs text-slate-600">
                    <span className="font-medium text-slate-700">Impact:</span> {dep.timelineImpact}
                  </p>
                  <p className="text-xs text-slate-600">
                    <span className="font-medium text-slate-700">Action:</span> {dep.requiredAction}
                  </p>
                  <RefTags ids={dep.affectedTaskIds} label="Affected tasks" />
                </li>
              ))}
            </ul>
          )}
        </CollapsibleSection>

        {/* Section 6: Team Size Scenarios */}
        {teamScenarios.length > 0 && (
          <CollapsibleSection
            title="Team Size Scenarios"
            summary="Illustrative calendar duration shifts while total person-hours stay constant."
            meta={`${teamScenarios.length} scenarios`}
            defaultOpen={false}
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {teamScenarios.map((sc) => (
                <div
                  key={`${sc.teamSize}-${sc.label}`}
                  className="space-y-2 rounded-md border border-slate-200 bg-slate-50/50 p-4 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{sc.label}</span>
                    <span className="font-mono font-semibold text-slate-800">
                      {formatDuration(sc.duration, sc.unit)}
                    </span>
                  </div>
                  {sc.assumedAvailability && (
                    <p className="text-slate-600">
                      <span className="font-medium text-slate-700">Availability:</span>{' '}
                      {sc.assumedAvailability}
                    </p>
                  )}
                  <p className="text-slate-600">
                    <span className="font-medium text-slate-700">Parallel work:</span>{' '}
                    {sc.parallelizationOpportunities}
                  </p>
                  {sc.sequentialTasks && (
                    <p className="text-slate-600">
                      <span className="font-medium text-slate-700">Sequential work:</span>{' '}
                      {sc.sequentialTasks}
                    </p>
                  )}
                  <p className="text-slate-600">
                    <span className="font-medium text-slate-700">Overhead:</span>{' '}
                    {sc.coordinationOverhead}
                  </p>
                  <p className="text-slate-600">
                    <span className="font-medium text-slate-700">Blocking deps:</span>{' '}
                    {sc.blockingDependencies}
                  </p>
                </div>
              ))}
            </div>
          </CollapsibleSection>
        )}

        {/* Section 7: Assumptions, Confidence & Schedule Concerns */}
        <CollapsibleSection title="Assumptions, Confidence & Schedule Concerns" defaultOpen>
          <div className="space-y-5 text-xs leading-5 text-slate-700">
            <div className="rounded-md border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-900">Estimation Confidence:</span>
                <Badge tone={getConfidenceTone(confidence.level)}>{confidence.level}</Badge>
              </div>
              <p className="mt-1.5 text-slate-700">{confidence.explanation}</p>
            </div>

            {assumptions.length > 0 && (
              <div>
                <h3 className="mb-2 font-semibold text-slate-900">Timeline Assumptions</h3>
                <ul className="divide-y divide-slate-100">
                  {assumptions.map((ass) => (
                    <li key={ass.id} className="space-y-1 py-2.5 first:pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-slate-900">
                          <span className="mr-1.5 font-mono text-[11px] font-normal text-slate-500">
                            {ass.id}
                          </span>
                          {ass.description}
                        </span>
                        <Badge tone={ass.confirmed ? 'active' : 'planned'}>
                          {ass.confirmed ? 'Confirmed' : 'Assumption'}
                        </Badge>
                      </div>
                      <p className="text-slate-600">
                        <span className="font-medium text-slate-700">If incorrect:</span>{' '}
                        {ass.impactIfIncorrect}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {scheduleConcerns.length > 0 && (
              <div>
                <h3 className="mb-2 font-semibold text-slate-900">Schedule Concerns</h3>
                <ul className="divide-y divide-slate-100">
                  {scheduleConcerns.map((concern, idx) => (
                    <li key={`sc-${idx}`} className="space-y-1 py-2.5 first:pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-slate-900">{concern.description}</span>
                        <Badge tone={getComplexityTone(concern.impactLevel)}>
                          {concern.impactLevel} impact
                        </Badge>
                      </div>
                      <p className="text-slate-600">
                        <span className="font-medium text-slate-700">Affects:</span>{' '}
                        {concern.affectedTarget} — {concern.scheduleImpact}
                      </p>
                      <p className="text-slate-600">
                        <span className="font-medium text-slate-700">Mitigation:</span>{' '}
                        {concern.mitigation}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
              {summary.estimationMethod ||
                'Task-level estimates use PERT ranges (Optimistic + 4 × Likely + Pessimistic) / 6 and are AI-assisted planning guidance, not historical measurements.'}
            </p>
          </div>
        </CollapsibleSection>
      </div>

      {/* Footer Navigation (standalone only) */}
      {!embedded && (
        <footer className="flex flex-col gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <Link
            to="/workspace/technology"
            className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            Back to Technology Recommendations
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="primary"
              disabled={isGeneratingRoadmap}
              onClick={handleContinueToRoadmap}
            >
              {isGeneratingRoadmap ? 'Generating…' : 'Continue to Development Roadmap'}
            </Button>
          </div>
        </footer>
      )}
    </article>
  );
}
