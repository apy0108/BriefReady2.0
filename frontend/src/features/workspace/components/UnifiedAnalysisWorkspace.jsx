import { useCallback, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { EmptyState } from '../../../components/ui/EmptyState.jsx';
import { ErrorState } from '../../../components/ui/ErrorState.jsx';
import { LoadingState } from '../../../components/ui/LoadingState.jsx';
import {
  ANALYSIS_SECTIONS,
  areDependenciesReady,
  deriveSectionStatus,
  FUTURE_ANALYSIS_SECTIONS,
  getNextSection,
  getSectionByRoute,
  STAGE_LABELS,
  WORKFLOW_STAGES,
} from '../constants/analysisSections.js';
import { useClassificationSession } from '../context/ClassificationContext.jsx';
import { AmbiguityReport } from './AmbiguityReport.jsx';
import { AnalysisNavigation } from './AnalysisNavigation.jsx';
import { ClassificationResult } from './ClassificationResult.jsx';
import { ProjectReportView } from '../../report/components/ProjectReportView.jsx';
import { RequirementsReport } from './RequirementsReport.jsx';
import { ProjectAnalysisReport } from './ProjectAnalysisReport.jsx';
import { RoadmapReport } from './RoadmapReport.jsx';
import { ScopeReport } from './ScopeReport.jsx';
import { TechnologyReport } from './TechnologyReport.jsx';
import { TimelineReport } from './TimelineReport.jsx';

/**
 * Single continuous analysis workspace:
 *   1. Sticky data-driven horizontal AnalysisNavigation bar (Classification first)
 *   2. Compact workflow status bar (only when active or paused on error)
 *   3. Selected section's content with Next Step navigation below
 */
export function UnifiedAnalysisWorkspace() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    sessionResult,
    requirementsResult,
    ambiguityResult,
    scopeResult,
    technologyResult,
    timelineResult,
    roadmapResult,
    projectAnalysisResult,
    stageStates,
    workflowState,
    runStage,
    retryStage,
    cancelWorkflow,
  } = useClassificationSession();

  const activeSection = getSectionByRoute(location.pathname) || ANALYSIS_SECTIONS[0];
  const isReportView = activeSection.viewMode === 'report';

  const completedMap = useMemo(
    () => ({
      classification: Boolean(sessionResult?.classification),
      requirements: Boolean(requirementsResult?.requirements),
      ambiguities: Boolean(ambiguityResult?.ambiguityAnalysis),
      scope: Boolean(scopeResult?.scopeAnalysis),
      technology: Boolean(technologyResult?.technologyAnalysis),
      timeline: Boolean(timelineResult?.timelineAnalysis),
      roadmap: Boolean(roadmapResult?.roadmapAnalysis),
      projectAnalysis: Boolean(projectAnalysisResult?.projectAnalysis),
    }),
    [
      ambiguityResult?.ambiguityAnalysis,
      projectAnalysisResult?.projectAnalysis,
      requirementsResult?.requirements,
      roadmapResult?.roadmapAnalysis,
      scopeResult?.scopeAnalysis,
      sessionResult?.classification,
      technologyResult?.technologyAnalysis,
      timelineResult?.timelineAnalysis,
    ]
  );

  const getResultPresence = useCallback(
    (section) => Boolean(completedMap[section.stageKey]),
    [completedMap]
  );

  const getSectionStatus = useCallback(
    (section) => deriveSectionStatus(section, stageStates, getResultPresence(section)),
    [getResultPresence, stageStates]
  );

  const handleSelectSection = useCallback(
    (section) => {
      if (section.route !== location.pathname) {
        navigate(section.route);
      }
    },
    [location.pathname, navigate]
  );

  const classificationStatus = stageStates.classification?.status || 'idle';
  const hasAnySession = Boolean(
    sessionResult?.classification ||
    sessionResult?.projectDescription ||
    classificationStatus === 'in_progress' ||
    classificationStatus === 'failed'
  );

  if (!hasAnySession) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <EmptyState
          title="No active project analysis"
          description="Submit a project description in Project Input to start classification and sequential analysis."
          action={
            <Link
              to="/workspace"
              className="inline-flex items-center justify-center rounded-md border border-slate-900 bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              Go to Project Input
            </Link>
          }
        />
      </div>
    );
  }

  const activeStageKey = activeSection.stageKey;
  const activeStageState = stageStates[activeStageKey] || { status: 'idle', error: null };
  const activeStatus = getSectionStatus(activeSection);
  const depsReady = areDependenciesReady(activeStageKey, completedMap);
  const nextSection = getNextSection(activeSection.id);
  const upcomingSection = !nextSection ? FUTURE_ANALYSIS_SECTIONS[0] || null : null;
  const activeStepIndex = workflowState.activeStage
    ? WORKFLOW_STAGES.indexOf(workflowState.activeStage) + 1
    : null;

  const renderNextStepFooter = () => (
    <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 pt-5">
      {nextSection ? (
        <Button type="button" variant="primary" onClick={() => handleSelectSection(nextSection)}>
          Next: {nextSection.label}
        </Button>
      ) : upcomingSection ? (
        <>
          <Badge tone="planned">Coming in Phase {upcomingSection.phase}</Badge>
          <Button type="button" variant="primary" disabled aria-disabled="true">
            Next: {upcomingSection.label}
          </Button>
        </>
      ) : null}
    </div>
  );

  const renderSelectedContent = () => {
    const isStale = activeStatus === 'stale';
    const isRunningThis = activeStatus === 'in_progress';
    const isFailed = activeStatus === 'failed';
    const hasData = Boolean(completedMap[activeStageKey]);
    const isWorkflowBusy = workflowState.running;

    const staleBanner = isStale ? (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
        <span>
          This section may be outdated because an upstream analysis changed. Re-run to refresh.
        </span>
        <Button
          size="sm"
          variant="secondary"
          disabled={isWorkflowBusy}
          onClick={() => retryStage(activeStageKey, { continueSequence: false })}
        >
          Refresh section
        </Button>
      </div>
    ) : null;

    if (isRunningThis) {
      return (
        <div className="rounded-lg border border-slate-200 bg-white p-8">
          <LoadingState label={`Running ${STAGE_LABELS[activeStageKey]}…`} />
        </div>
      );
    }

    if (isFailed) {
      return (
        <div className="space-y-4">
          <ErrorState
            code={activeStageState.error?.code || 'ANALYSIS_ERROR'}
            message={
              activeStageState.error?.message ||
              `Unable to complete ${STAGE_LABELS[activeStageKey]}.`
            }
            actionLabel="Retry & Resume Workflow"
            onAction={() => retryStage(activeStageKey, { continueSequence: true })}
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={isWorkflowBusy}
              onClick={() => retryStage(activeStageKey, { continueSequence: false })}
            >
              Retry Only This Stage
            </Button>
          </div>
        </div>
      );
    }

    if (!hasData) {
      return (
        <div className="rounded-lg border border-slate-200 bg-white p-8">
          <EmptyState
            title={`${activeSection.label} is pending`}
            description={
              depsReady
                ? 'Ready to run. Execute this stage manually or wait for the active workflow.'
                : 'Waiting for required upstream stages to complete first.'
            }
            action={
              depsReady ? (
                <Button
                  size="sm"
                  variant="primary"
                  disabled={isWorkflowBusy}
                  onClick={() => runStage(activeStageKey, { force: true })}
                >
                  Run {STAGE_LABELS[activeStageKey]}
                </Button>
              ) : null
            }
          />
        </div>
      );
    }

    const sectionActionBar = (
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="flex items-center gap-2">
          {activeSection.viewMode !== 'classification' && (
            <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              {activeSection.label}
            </h2>
          )}
          {isStale && <Badge tone="warn">Outdated</Badge>}
        </div>
        <Button
          size="sm"
          variant="ghost"
          disabled={isWorkflowBusy}
          onClick={() => retryStage(activeStageKey, { continueSequence: false })}
        >
          Re-analyse
        </Button>
      </div>
    );

    let reportNode = null;
    if (activeSection.viewMode === 'classification') {
      reportNode = (
        <ClassificationResult
          classification={sessionResult.classification}
          projectName={sessionResult.projectName}
          projectDescription={sessionResult.projectDescription}
          embedded
        />
      );
    } else if (activeSection.viewMode === 'requirements') {
      reportNode = (
        <RequirementsReport
          projectOverview={requirementsResult.projectOverview}
          requirements={requirementsResult.requirements}
          embedded
        />
      );
    } else if (activeSection.viewMode === 'ambiguities') {
      reportNode = (
        <AmbiguityReport
          ambiguityAnalysis={ambiguityResult.ambiguityAnalysis}
          projectName={sessionResult?.projectName || ambiguityResult.projectName}
          embedded
        />
      );
    } else if (activeSection.viewMode === 'scope') {
      reportNode = (
        <ScopeReport
          scopeAnalysis={scopeResult.scopeAnalysis}
          projectName={sessionResult?.projectName || scopeResult.projectName}
          mode="scope"
          embedded
        />
      );
    } else if (activeSection.viewMode === 'questions') {
      reportNode = (
        <ScopeReport
          scopeAnalysis={scopeResult.scopeAnalysis}
          projectName={sessionResult?.projectName || scopeResult.projectName}
          mode="questions"
          embedded
        />
      );
    } else if (activeSection.viewMode === 'technology') {
      reportNode = (
        <TechnologyReport
          technologyAnalysis={technologyResult.technologyAnalysis}
          projectName={sessionResult?.projectName || technologyResult.projectName}
          embedded
        />
      );
    } else if (activeSection.viewMode === 'timeline') {
      reportNode = (
        <TimelineReport
          timelineAnalysis={timelineResult.timelineAnalysis}
          projectName={sessionResult?.projectName || timelineResult.projectName}
          embedded
        />
      );
    } else if (activeSection.viewMode === 'roadmap') {
      reportNode = (
        <RoadmapReport
          roadmapAnalysis={roadmapResult.roadmapAnalysis}
          projectName={sessionResult?.projectName || roadmapResult.projectName}
          embedded
        />
      );
    } else if (activeSection.viewMode === 'project-analysis') {
      reportNode = (
        <ProjectAnalysisReport
          projectAnalysis={projectAnalysisResult.projectAnalysis}
          projectName={sessionResult?.projectName || projectAnalysisResult.projectName}
          embedded
        />
      );
    }

    return (
      <div className="space-y-4">
        {staleBanner}
        {sectionActionBar}
        {reportNode}
        {renderNextStepFooter()}
      </div>
    );
  };

  if (isReportView) {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="print:hidden">
          <AnalysisNavigation
            sections={ANALYSIS_SECTIONS}
            activeSectionId={activeSection.id}
            getStatus={getSectionStatus}
            onSelect={handleSelectSection}
          />
        </div>
        <ProjectReportView />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* 1. Sticky data-driven horizontal Analysis Navigation (Classification first) */}
      <AnalysisNavigation
        sections={ANALYSIS_SECTIONS}
        activeSectionId={activeSection.id}
        getStatus={getSectionStatus}
        onSelect={handleSelectSection}
      />

      {/* Compact inline workflow status bar (shown only while running or paused on error) */}
      {(workflowState.running || workflowState.failedStage) && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-700"
        >
          {workflowState.running ? (
            <>
              <div className="flex items-center gap-2.5">
                <span
                  className="h-3 w-3 animate-spin rounded-full border-2 border-slate-900 border-t-transparent"
                  aria-hidden="true"
                />
                <span>
                  Step {activeStepIndex} of {WORKFLOW_STAGES.length}: Running{' '}
                  <strong className="font-medium text-slate-900">
                    {STAGE_LABELS[workflowState.activeStage]}
                  </strong>
                  …
                </span>
              </div>
              <Button size="sm" variant="ghost" onClick={cancelWorkflow}>
                Stop
              </Button>
            </>
          ) : (
            <>
              <span>
                Automatic analysis paused at{' '}
                <strong className="font-medium text-rose-700">
                  {STAGE_LABELS[workflowState.failedStage]}
                </strong>
                . Completed upstream results are preserved.
              </span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => retryStage(workflowState.failedStage, { continueSequence: true })}
              >
                Retry &amp; Resume
              </Button>
            </>
          )}
        </div>
      )}

      {/* 2. Selected section content */}
      <section aria-label={activeSection.label} className="min-h-[260px] pt-1">
        {renderSelectedContent()}
      </section>
    </div>
  );
}
