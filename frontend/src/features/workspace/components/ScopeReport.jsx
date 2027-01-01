import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { CollapsibleSection } from '../../../components/ui/CollapsibleSection.jsx';
import { ErrorState } from '../../../components/ui/ErrorState.jsx';
import { LoadingState } from '../../../components/ui/LoadingState.jsx';
import { recommendTechnology, formatAnalysisError } from '../../../services/analysisApiBoundary.js';
import { useClassificationSession } from '../context/ClassificationContext.jsx';

function getExclusionBadge(exclusionType) {
  if (exclusionType === 'explicit') {
    return { tone: 'neutral', label: 'Explicitly excluded' };
  }
  if (exclusionType === 'requires_clarification') {
    return { tone: 'warn', label: 'Requires clarification' };
  }
  return { tone: 'planned', label: 'Proposed exclusion' };
}

function getStatusTone(status) {
  if (status === 'Confirmed') return 'active';
  if (status === 'Requires clarification' || status === 'Pending decision') return 'warn';
  return 'planned';
}

function getPriorityTone(priority) {
  if (priority === 'Critical') return 'error';
  if (priority === 'Important') return 'warn';
  return 'neutral';
}

function RefTags({ ids, label = 'Related' }) {
  if (!Array.isArray(ids) || ids.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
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

export function ScopeReport({ scopeAnalysis, projectName, embedded = false, mode = 'all' }) {
  const navigate = useNavigate();
  const {
    sessionResult,
    requirementsResult,
    ambiguityResult,
    technologyResult,
    saveTechnologyResult,
    clearTechnologyResult,
  } = useClassificationSession();

  const [status, setStatus] = useState('idle');
  const [error, setError] = useState(null);
  const activeControllerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
      }
    };
  }, []);

  const handleContinueToTechnology = useCallback(async () => {
    if (status === 'loading') return;

    const projectDescription = sessionResult?.projectDescription || '';
    if (!projectDescription.trim()) {
      setError({
        code: 'MISSING_CONTEXT',
        message:
          'Original project description is unavailable. Return to Project Input to run again.',
      });
      setStatus('error');
      return;
    }

    if (activeControllerRef.current) {
      activeControllerRef.current.abort();
    }
    const controller = new AbortController();
    activeControllerRef.current = controller;

    clearTechnologyResult();
    setStatus('loading');
    setError(null);

    try {
      const response = await recommendTechnology({
        projectName: sessionResult?.projectName || projectName || '',
        projectDescription,
        classification: sessionResult?.classification || null,
        requirements: requirementsResult?.requirements || null,
        ambiguityAnalysis: ambiguityResult?.ambiguityAnalysis || null,
        scopeAnalysis,
        signal: controller.signal,
      });

      if (activeControllerRef.current !== controller) return;

      if (!response.data?.technologyAnalysis) {
        throw { code: 'AI_INVALID_RESPONSE' };
      }

      saveTechnologyResult({
        technologyAnalysis: response.data.technologyAnalysis,
        projectName: sessionResult?.projectName || projectName || '',
      });

      setStatus('idle');
      setError(null);
      navigate('/workspace/technology');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      if (activeControllerRef.current !== controller) return;
      setError(formatAnalysisError(err));
      setStatus('error');
    } finally {
      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null;
      }
    }
  }, [
    ambiguityResult?.ambiguityAnalysis,
    clearTechnologyResult,
    navigate,
    projectName,
    requirementsResult?.requirements,
    saveTechnologyResult,
    scopeAnalysis,
    sessionResult,
    status,
  ]);

  if (!scopeAnalysis) return null;
  const isGenerating = status === 'loading';

  const {
    projectObjectives = [],
    inScope = [],
    outOfScope = [],
    scopeBoundaries = [],
    deliverables = [],
    acceptanceCriteria = [],
    clarificationQuestions = [],
    dependencies = [],
    summary = {},
  } = scopeAnalysis;

  const showScopeSections = mode === 'all' || mode === 'scope';
  const showQuestionSections = mode === 'all' || mode === 'questions';

  const stats =
    mode === 'questions'
      ? [
          {
            label: 'Clarification questions',
            value: summary.clarificationQuestionCount ?? clarificationQuestions.length,
          },
          { label: 'Dependencies', value: summary.dependencyCount ?? dependencies.length },
          {
            label: 'Pending decisions',
            value: dependencies.filter((d) => d.status === 'Pending decision').length,
          },
        ]
      : mode === 'scope'
        ? [
            { label: 'Objectives', value: projectObjectives.length },
            { label: 'Scope items', value: summary.inScopeCount ?? inScope.length },
            { label: 'Deliverables', value: summary.deliverableCount ?? deliverables.length },
            {
              label: 'Acceptance criteria',
              value: summary.acceptanceCriteriaCount ?? acceptanceCriteria.length,
            },
          ]
        : [
            { label: 'Scope items', value: summary.inScopeCount ?? inScope.length },
            { label: 'Deliverables', value: summary.deliverableCount ?? deliverables.length },
            {
              label: 'Acceptance criteria',
              value: summary.acceptanceCriteriaCount ?? acceptanceCriteria.length,
            },
            {
              label: 'Questions',
              value: summary.clarificationQuestionCount ?? clarificationQuestions.length,
            },
            { label: 'Dependencies', value: summary.dependencyCount ?? dependencies.length },
          ];

  const statsCols =
    stats.length === 3
      ? 'sm:grid-cols-3'
      : stats.length === 4
        ? 'sm:grid-cols-4'
        : 'sm:grid-cols-5';

  return (
    <article className={embedded ? 'space-y-6' : 'mx-auto max-w-4xl space-y-8'}>
      {/* Header (standalone only) */}
      {!embedded && (
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
              Project Scope and Deliverables
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              {projectName || 'Untitled Project'}
            </h1>
          </div>

          <Link
            to="/workspace/ambiguities"
            className="inline-flex shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            ← Back to Ambiguity Analysis
          </Link>
        </header>
      )}

      {/* Compact Summary */}
      <section aria-label="Scope summary">
        <dl
          className={`grid grid-cols-2 gap-x-6 gap-y-4 rounded-lg border border-slate-200 bg-white px-6 py-5 ${statsCols}`}
        >
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt className="text-xs text-slate-500">{stat.label}</dt>
              <dd className="mt-1 text-xl font-semibold tracking-tight text-slate-900">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="space-y-3">
        {/* Section 1: Project Objectives */}
        {showScopeSections && (
          <CollapsibleSection
            title="Project Objectives"
            meta={`${projectObjectives.length} ${projectObjectives.length === 1 ? 'item' : 'items'}`}
            defaultOpen
          >
            {projectObjectives.length === 0 ? (
              <p className="text-xs text-slate-500">No objectives identified.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {projectObjectives.map((obj) => (
                  <li key={obj.id} className="space-y-1.5 py-3.5 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-slate-500">{obj.id}</span>
                        <h4 className="text-sm font-semibold text-slate-900">{obj.title}</h4>
                      </div>
                      <Badge tone={obj.type === 'explicit' ? 'active' : 'planned'}>
                        {obj.type === 'explicit' ? 'Explicit' : 'Proposed'}
                      </Badge>
                    </div>
                    <p className="text-sm leading-6 text-slate-700">{obj.description}</p>
                    <RefTags ids={obj.relatedRequirementIds} />
                  </li>
                ))}
              </ul>
            )}
          </CollapsibleSection>
        )}

        {/* Section 2: Project Scope */}
        {showScopeSections && (
          <CollapsibleSection
            title="Project Scope"
            meta={`${inScope.length} in · ${outOfScope.length} out`}
            defaultOpen
          >
            <div className="space-y-6">
              <div className="space-y-2">
                <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  In-Scope Features
                </h4>
                {inScope.length === 0 ? (
                  <p className="text-xs text-slate-500">No confirmed in-scope features yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {inScope.map((item) => (
                      <li key={item.id} className="space-y-1.5 py-3 first:pt-1 last:pb-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs text-slate-500">{item.id}</span>
                            <span className="text-sm font-semibold text-slate-900">
                              {item.featureName}
                            </span>
                          </div>
                          <Badge tone={getStatusTone(item.status)}>{item.status}</Badge>
                        </div>
                        <p className="text-sm leading-6 text-slate-700">{item.description}</p>
                        <RefTags ids={item.relatedRequirementIds} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {outOfScope.length > 0 && (
                <div className="space-y-2 border-t border-slate-100 pt-4">
                  <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Out-of-Scope Features
                  </h4>
                  <ul className="divide-y divide-slate-100">
                    {outOfScope.map((item) => (
                      <li key={item.id} className="space-y-1 py-2.5 first:pt-1 last:pb-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs text-slate-500">{item.id}</span>
                            <span className="text-sm font-medium text-slate-900">
                              {item.featureName}
                            </span>
                          </div>
                          {(() => {
                            const ex = getExclusionBadge(item.exclusionType);
                            return <Badge tone={ex.tone}>{ex.label}</Badge>;
                          })()}
                        </div>
                        <p className="text-xs leading-5 text-slate-600">{item.description}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {scopeBoundaries.length > 0 && (
                <div className="space-y-2 border-t border-slate-100 pt-4">
                  <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Scope Boundaries
                  </h4>
                  <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {scopeBoundaries.map((b, idx) => (
                      <div
                        key={`${b.area}-${idx}`}
                        className="rounded-md border border-slate-200 bg-slate-50/60 px-3.5 py-2.5"
                      >
                        <dt className="text-[11px] font-semibold text-slate-700">{b.area}</dt>
                        <dd className="mt-1 text-xs leading-5 text-slate-600">{b.description}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          </CollapsibleSection>
        )}

        {/* Section 3: Deliverables Checklist */}
        {showScopeSections && (
          <CollapsibleSection
            title="Deliverables Checklist"
            meta={`${deliverables.length} ${deliverables.length === 1 ? 'item' : 'items'}`}
            defaultOpen
          >
            {deliverables.length === 0 ? (
              <p className="text-xs text-slate-500">No deliverables defined yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {deliverables.map((item) => (
                  <li key={item.id} className="space-y-1.5 py-3.5 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-slate-500">{item.id}</span>
                          <h4 className="text-sm font-semibold text-slate-900">{item.title}</h4>
                        </div>
                        <p className="text-xs text-slate-500">{item.category}</p>
                      </div>
                      <Badge tone={getStatusTone(item.status)}>{item.status}</Badge>
                    </div>
                    <p className="text-sm leading-6 text-slate-700">{item.description}</p>
                    <p className="text-xs text-slate-500">
                      <span className="font-medium text-slate-600">Done when:</span>{' '}
                      {item.completionDescription}
                    </p>
                    <RefTags ids={item.relatedRequirementIds} />
                  </li>
                ))}
              </ul>
            )}
          </CollapsibleSection>
        )}

        {/* Section 4: Acceptance Criteria */}
        {showScopeSections && (
          <CollapsibleSection
            title="Acceptance Criteria"
            meta={`${acceptanceCriteria.length} ${acceptanceCriteria.length === 1 ? 'item' : 'items'}`}
            defaultOpen={acceptanceCriteria.length > 0}
          >
            {acceptanceCriteria.length === 0 ? (
              <p className="text-xs text-slate-500">No acceptance criteria generated.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {acceptanceCriteria.map((ac) => (
                  <li key={ac.id} className="space-y-1.5 py-3 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-slate-500">{ac.id}</span>
                        {ac.relatedDeliverableId && (
                          <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                            {ac.relatedDeliverableId}
                          </span>
                        )}
                      </div>
                      <Badge tone={getStatusTone(ac.status)}>{ac.status}</Badge>
                    </div>
                    <p className="text-sm leading-6 text-slate-800">{ac.criterion}</p>
                    <RefTags ids={ac.relatedRequirementIds} />
                  </li>
                ))}
              </ul>
            )}
          </CollapsibleSection>
        )}

        {/* Section 5: Client Clarification Questions */}
        {showQuestionSections && (
          <CollapsibleSection
            title="Client Clarification Questions"
            meta={`${clarificationQuestions.length} ${clarificationQuestions.length === 1 ? 'question' : 'questions'}`}
            defaultOpen
          >
            {clarificationQuestions.length === 0 ? (
              <p className="text-xs text-slate-500">No client clarification questions needed.</p>
            ) : (
              <ol className="divide-y divide-slate-100">
                {clarificationQuestions.map((q) => (
                  <li key={q.id} className="space-y-1.5 py-3.5 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-slate-500">{q.id}</span>
                        <span className="text-xs text-slate-500">{q.answerType}</span>
                      </div>
                      <Badge tone={getPriorityTone(q.priority)}>{q.priority}</Badge>
                    </div>
                    <p className="text-sm font-medium text-slate-900">{q.question}</p>
                    <p className="text-xs leading-5 text-slate-600">{q.whyItMatters}</p>
                    <div className="flex flex-wrap gap-3">
                      <RefTags ids={q.relatedFindingIds} label="Findings" />
                      <RefTags ids={q.relatedRequirementIds} label="Requirements" />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CollapsibleSection>
        )}

        {/* Section 6: Dependencies */}
        {showQuestionSections && (
          <CollapsibleSection
            title="Dependencies"
            meta={`${dependencies.length} ${dependencies.length === 1 ? 'item' : 'items'}`}
            defaultOpen={dependencies.length > 0}
          >
            {dependencies.length === 0 ? (
              <p className="text-xs text-slate-500">No meaningful dependencies identified.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {dependencies.map((dep) => (
                  <li key={dep.id} className="space-y-1.5 py-3 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900">
                        <span className="mr-2 font-mono text-xs font-normal text-slate-500">
                          {dep.id}
                        </span>
                        {dep.dependentItem}{' '}
                        <span className="font-normal text-slate-400">depends on</span>{' '}
                        {dep.prerequisiteItem}
                      </p>
                      <Badge tone={getStatusTone(dep.status)}>{dep.status}</Badge>
                    </div>
                    <p className="text-xs leading-5 text-slate-600">
                      <span className="font-medium text-slate-700">{dep.type}:</span>{' '}
                      {dep.explanation}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CollapsibleSection>
        )}
      </div>

      {!embedded && status === 'error' && error && (
        <ErrorState
          code={error.code}
          message={error.message}
          actionLabel="Retry"
          onAction={handleContinueToTechnology}
        />
      )}

      {/* Footer Navigation (standalone only) */}
      {!embedded && (
        <footer className="flex flex-col gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {isGenerating ? (
              <LoadingState label="Generating technology recommendations…" />
            ) : (
              <Link
                to="/workspace/ambiguities"
                className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
              >
                Back to Ambiguity Analysis
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {technologyResult && !isGenerating && (
              <Link
                to="/workspace/technology"
                className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                View Previous Report
              </Link>
            )}
            <Button
              type="button"
              variant="primary"
              onClick={handleContinueToTechnology}
              disabled={isGenerating}
            >
              {isGenerating ? 'Analysing…' : 'Continue to Technology Recommendations'}
            </Button>
          </div>
        </footer>
      )}
    </article>
  );
}
