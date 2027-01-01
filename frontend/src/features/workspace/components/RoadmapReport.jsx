import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../../../components/ui/Card.jsx';
import { CollapsibleSection } from '../../../components/ui/CollapsibleSection.jsx';
import { useClassificationSession } from '../context/ClassificationContext.jsx';

function getPriorityTone(priority) {
  if (priority === 'Critical') return 'error';
  if (priority === 'High') return 'warn';
  if (priority === 'Medium') return 'neutral';
  return 'planned';
}

function getStatusTone(status) {
  if (status === 'Resolved') return 'active';
  if (status === 'Blocked') return 'error';
  return 'warn';
}

function getCategoryTone(category) {
  if (category === 'Client decision') return 'warn';
  if (category === 'Technical prerequisite') return 'neutral';
  return 'planned';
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

function GanttTimeline({ gantt }) {
  if (!gantt || !Array.isArray(gantt.bars) || gantt.bars.length === 0) return null;
  const maxWeek = Math.max(
    1,
    Math.ceil(gantt.totalWeeks || 1),
    ...gantt.bars.map((b) => Math.ceil(b.endWeek || 1))
  );
  const weekLabels = Array.from({ length: Math.min(maxWeek, 16) }, (_, idx) => idx + 1);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[580px] space-y-2.5">
        <div className="grid grid-cols-[180px_1fr] items-center gap-4 border-b border-slate-200 pb-2 text-[11px] font-medium text-slate-500">
          <span>Milestone</span>
          <div
            className="grid gap-1 text-center"
            style={{ gridTemplateColumns: `repeat(${weekLabels.length}, minmax(0, 1fr))` }}
          >
            {weekLabels.map((wk) => (
              <span key={wk}>W{wk}</span>
            ))}
          </div>
        </div>

        {gantt.bars.map((bar) => {
          const spanTotal = weekLabels.length;
          const leftPct = Math.max(0, Math.min(100, ((bar.startWeek - 1) / spanTotal) * 100));
          const rawWidth = Math.max(
            0.35,
            Math.min(spanTotal, Math.max(bar.endWeek - bar.startWeek, 0.5))
          );
          const widthPct = Math.min(100 - leftPct, (rawWidth / spanTotal) * 100);

          return (
            <div
              key={bar.milestoneId}
              className="grid grid-cols-[180px_1fr] items-center gap-4 text-xs"
            >
              <div className="truncate">
                <span className="font-mono text-[10px] text-slate-400">{bar.milestoneId}</span>{' '}
                <span className="font-medium text-slate-800">{bar.name}</span>
              </div>
              <div className="relative h-6 rounded bg-slate-100">
                <div
                  className="absolute top-1 bottom-1 rounded bg-slate-800 px-2 text-[10px] leading-4 font-medium whitespace-nowrap text-white"
                  style={{ left: `${leftPct}%`, width: `${Math.max(widthPct, 8)}%` }}
                  title={`${bar.name}: Week ${bar.startWeek}–${bar.endWeek} (${bar.durationLabel})`}
                >
                  <span className="truncate block">{bar.durationLabel}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RoadmapReport({ roadmapAnalysis, projectName, embedded = false }) {
  const navigate = useNavigate();
  const { runStage, stageStates } = useClassificationSession();
  const [expandedMsIds, setExpandedMsIds] = useState(() => {
    const first = roadmapAnalysis?.milestones?.[0]?.milestoneId;
    return new Set(first ? [first] : []);
  });
  const [standaloneRunning, setStandaloneRunning] = useState(false);

  if (!roadmapAnalysis) return null;

  const isAnalyzingProject =
    standaloneRunning || stageStates?.projectAnalysis?.status === 'in_progress';
  const handleContinueToProjectAnalysis = async () => {
    if (isAnalyzingProject) return;
    setStandaloneRunning(true);
    try {
      const res = await runStage('projectAnalysis', { force: true });
      if (res.ok) navigate('/workspace/project-analysis');
    } finally {
      setStandaloneRunning(false);
    }
  };

  const {
    projectSummary = {},
    milestones = [],
    tasks = [],
    parallelWorkGroups = [],
    externalDependencies = [],
    unresolvedDecisions = [],
    scheduleNotes = [],
    gantt = null,
    validation = {},
    summary = {},
  } = roadmapAnalysis;

  const tasksByMilestone = new Map();
  for (const task of tasks) {
    const list = tasksByMilestone.get(task.milestoneId) || [];
    list.push(task);
    tasksByMilestone.set(task.milestoneId, list);
  }

  const toggleMilestone = (id) => {
    setExpandedMsIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <article className={embedded ? 'space-y-6' : 'mx-auto max-w-5xl space-y-8'}>
      {/* Header (standalone only) */}
      {!embedded && (
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
              Development Roadmap
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              {projectName || projectSummary.projectName || 'Untitled Project'}
            </h1>
          </div>

          <Link
            to="/workspace/timeline"
            className="inline-flex shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            ← Back to Timeline &amp; Effort
          </Link>
        </header>
      )}

      {/* Section A: Roadmap Summary */}
      <section aria-labelledby="roadmap-summary-heading">
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="roadmap-summary-heading"
              className="text-xs font-semibold tracking-wide text-slate-500 uppercase"
            >
              Roadmap Summary
            </h2>
            <span className="text-[11px] text-slate-500">
              {projectSummary.recommendedStack || 'Recommended stack'}
            </span>
          </CardHeader>
          <CardBody className="space-y-4">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-5">
              <div>
                <dt className="text-xs text-slate-500">Milestones</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900">
                  {summary.milestoneCount ?? milestones.length}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Tasks</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900">
                  {summary.taskCount ?? tasks.length}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Expected duration</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900">
                  {projectSummary.expectedDuration ?? '—'} {projectSummary.durationUnit || 'weeks'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Total effort</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900">
                  {projectSummary.totalEffortHours ?? 0} hrs
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Unresolved decisions</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900">
                  {summary.unresolvedDecisionCount ?? unresolvedDecisions.length}
                </dd>
                {externalDependencies.length > 0 && (
                  <p className="text-[11px] text-slate-500">
                    +{externalDependencies.length} external dep
                    {externalDependencies.length === 1 ? '' : 's'}
                  </p>
                )}
              </div>
            </dl>
            <p className="border-t border-slate-100 pt-3 text-xs leading-5 text-slate-600">
              {projectSummary.overview} {projectSummary.sequencingRationale}
            </p>
          </CardBody>
        </Card>
      </section>

      <div className="space-y-3">
        {/* Section B: Relative Gantt-Style Timeline */}
        {gantt && gantt.bars?.length > 0 && (
          <CollapsibleSection
            title="Relative Schedule Timeline"
            summary="Relative working weeks aligned with Phase 8 estimates (no fixed calendar dates)."
            meta={`${gantt.totalWeeks} wks baseline`}
            defaultOpen
          >
            <GanttTimeline gantt={gantt} />
          </CollapsibleSection>
        )}

        {/* Section C: Milestones & Detailed Task Views */}
        <CollapsibleSection
          title="Milestones & Development Tasks"
          meta={`${milestones.length} milestones`}
          defaultOpen
        >
          {milestones.length === 0 ? (
            <p className="text-xs text-slate-500">No milestones generated.</p>
          ) : (
            <ol className="divide-y divide-slate-200">
              {milestones.map((ms) => {
                const isOpen = expandedMsIds.has(ms.milestoneId);
                const msTasks = tasksByMilestone.get(ms.milestoneId) || [];

                return (
                  <li key={ms.milestoneId} className="py-4 first:pt-1 last:pb-1">
                    <button
                      type="button"
                      onClick={() => toggleMilestone(ms.milestoneId)}
                      aria-expanded={isOpen}
                      className="flex w-full flex-wrap items-start justify-between gap-3 text-left focus:outline-none focus-visible:underline"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-slate-400">
                            {isOpen ? '▾' : '▸'} {ms.milestoneId}
                          </span>
                          <span className="text-sm font-semibold text-slate-900">
                            {ms.sequence}. {ms.name}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">{ms.objective}</p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span className="font-mono">
                          {ms.startPeriod} – {ms.endPeriod}
                        </span>
                        <Badge tone="neutral">
                          {ms.duration} {ms.durationUnit}
                        </Badge>
                        <Badge tone="planned">{msTasks.length} tasks</Badge>
                      </div>
                    </button>

                    {isOpen && (
                      <div className="mt-4 space-y-4 border-l-2 border-slate-200 pl-4 text-xs">
                        <p className="leading-5 text-slate-700">{ms.description}</p>

                        <div className="flex flex-wrap gap-4">
                          <RefTags ids={ms.deliverableIds} label="Deliverables" />
                          <RefTags ids={ms.dependencies} label="Depends on milestones" />
                        </div>

                        {msTasks.length > 0 && (
                          <div className="space-y-2">
                            <h4 className="font-semibold text-slate-800">Tasks</h4>
                            <ul className="divide-y divide-slate-100 rounded-md border border-slate-200 bg-white">
                              {msTasks.map((task) => (
                                <li key={task.taskId} className="space-y-1.5 p-3">
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                      <span className="font-mono text-[11px] text-slate-500">
                                        {task.taskId}
                                      </span>{' '}
                                      <span className="font-medium text-slate-900">
                                        {task.name}
                                      </span>
                                      {task.sourceTimelineTaskId && (
                                        <span className="ml-2 font-mono text-[10px] text-slate-400">
                                          ({task.sourceTimelineTaskId}
                                          {typeof task.estimatedHours === 'number'
                                            ? ` · ${task.estimatedHours}h`
                                            : ''}
                                          )
                                        </span>
                                      )}
                                      {task.isAdditionalTask && (
                                        <Badge tone="warn" className="ml-2">
                                          Needs estimate review
                                        </Badge>
                                      )}
                                    </div>
                                    <Badge tone={getPriorityTone(task.priority)}>
                                      {task.priority}
                                    </Badge>
                                  </div>
                                  <p className="leading-5 text-slate-600">{task.description}</p>
                                  <p className="text-[11px] text-slate-500">
                                    <span className="font-medium text-slate-600">Output:</span>{' '}
                                    {task.expectedOutput}
                                  </p>
                                  <div className="flex flex-wrap gap-3 pt-0.5">
                                    <RefTags ids={task.requirementIds} label="Req" />
                                    <RefTags ids={task.deliverableIds} label="Del" />
                                    <RefTags ids={task.dependencyIds} label="After" />
                                  </div>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {ms.acceptanceCriteria?.length > 0 && (
                          <div>
                            <h4 className="font-semibold text-slate-800">Acceptance Criteria</h4>
                            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-700">
                              {ms.acceptanceCriteria.map((ac, idx) => (
                                <li key={`${ms.milestoneId}-ac-${idx}`}>{ac}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <p className="text-[11px] text-slate-500">
                          <span className="font-medium text-slate-700">Completion definition:</span>{' '}
                          {ms.completionDefinition}
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </CollapsibleSection>

        {/* Section D: Parallel Work Groups */}
        {parallelWorkGroups.length > 0 && (
          <CollapsibleSection
            title="Parallel Work Groups"
            meta={`${parallelWorkGroups.length} groups`}
            defaultOpen={false}
          >
            <ul className="divide-y divide-slate-100 text-xs">
              {parallelWorkGroups.map((group) => (
                <li key={group.groupId} className="space-y-1.5 py-3 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-slate-500">{group.groupId}</span>
                    <span className="font-semibold text-slate-900">{group.name}</span>
                  </div>
                  <RefTags ids={group.taskIds} label="Parallel tasks" />
                  <p className="text-slate-600">
                    <span className="font-medium text-slate-700">Prerequisites:</span>{' '}
                    {group.startingConditions}
                  </p>
                  <p className="text-slate-600">
                    <span className="font-medium text-slate-700">Integration point:</span>{' '}
                    {group.integrationDependencies}
                  </p>
                  <p className="text-slate-500">{group.coordinationNotes}</p>
                </li>
              ))}
            </ul>
          </CollapsibleSection>
        )}

        {/* Section E: Unresolved Decisions & External Dependencies (canonical, deduplicated) */}
        {(unresolvedDecisions.length > 0 || externalDependencies.length > 0) && (
          <CollapsibleSection
            title="Unresolved Decisions & External Dependencies"
            meta={`${unresolvedDecisions.length + externalDependencies.length} canonical item${
              unresolvedDecisions.length + externalDependencies.length === 1 ? '' : 's'
            }`}
            defaultOpen
          >
            <ul className="divide-y divide-slate-100 text-xs">
              {[...unresolvedDecisions, ...externalDependencies].map((item) => (
                <li key={item.id} className="space-y-1.5 py-3 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-slate-500">{item.id}</span>
                      <Badge tone={getCategoryTone(item.category)}>
                        {item.category || 'Client decision'}
                      </Badge>
                      {(item.affectedMilestoneIds?.length > 0
                        ? item.affectedMilestoneIds
                        : item.affectedMilestoneId
                          ? [item.affectedMilestoneId]
                          : []
                      ).map((msId) => (
                        <span
                          key={msId}
                          className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600"
                        >
                          {msId}
                        </span>
                      ))}
                    </div>
                    <Badge tone={getStatusTone(item.status)}>{item.status}</Badge>
                  </div>
                  <p className="font-medium text-slate-900">{item.description}</p>
                  <p className="text-slate-600">
                    <span className="font-medium text-slate-700">Action:</span>{' '}
                    {item.requiredAction}
                  </p>
                  <p className="text-slate-600">
                    <span className="font-medium text-slate-700">Impact:</span>{' '}
                    {item.scheduleImpact}
                  </p>
                  <RefTags ids={item.affectedTaskIds} label="Tasks" />

                  {item.linkedPrerequisites?.length > 0 && (
                    <div className="mt-2 space-y-1.5 rounded-md border border-slate-200 bg-slate-50/60 p-2.5">
                      <p className="text-[11px] font-medium text-slate-600">
                        Linked prerequisite{item.linkedPrerequisites.length === 1 ? '' : 's'}
                      </p>
                      <ul className="space-y-1.5">
                        {item.linkedPrerequisites.map((pre) => (
                          <li
                            key={pre.id}
                            className="space-y-0.5 border-l-2 border-slate-300 pl-2.5"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] text-slate-500">{pre.id}</span>
                              <span className="font-medium text-slate-800">{pre.description}</span>
                              <Badge tone="neutral">{pre.category}</Badge>
                            </div>
                            <p className="text-[11px] text-slate-600">{pre.requiredAction}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </CollapsibleSection>
        )}

        {/* Section F: Validation & Notes */}
        <CollapsibleSection title="Validation & Schedule Notes" defaultOpen={false}>
          <div className="space-y-2.5 text-xs text-slate-700">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="active">No circular dependencies</Badge>
              {projectSummary.estimationSource && (
                <span className="text-[11px] text-slate-500">
                  {projectSummary.estimationSource}
                </span>
              )}
            </div>
            {validation.warnings?.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-amber-800">
                {validation.warnings.map((w, idx) => (
                  <li key={`warn-${idx}`}>{w}</li>
                ))}
              </ul>
            )}
            {scheduleNotes.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-slate-600">
                {scheduleNotes.map((n, idx) => (
                  <li key={`note-${idx}`}>{n}</li>
                ))}
              </ul>
            )}
          </div>
        </CollapsibleSection>
      </div>

      {/* Footer Navigation (standalone only) */}
      {!embedded && (
        <footer className="flex flex-col gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <Link
            to="/workspace/timeline"
            className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            Back to Timeline &amp; Effort
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="primary"
              disabled={isAnalyzingProject}
              onClick={handleContinueToProjectAnalysis}
            >
              {isAnalyzingProject ? 'Analysing…' : 'Continue to Complexity & Feasibility'}
            </Button>
          </div>
        </footer>
      )}
    </article>
  );
}
