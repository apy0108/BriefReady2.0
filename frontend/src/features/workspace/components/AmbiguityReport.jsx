import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { CollapsibleSection } from '../../../components/ui/CollapsibleSection.jsx';
import { ErrorState } from '../../../components/ui/ErrorState.jsx';
import { LoadingState } from '../../../components/ui/LoadingState.jsx';
import { analyzeScope, formatAnalysisError } from '../../../services/analysisApiBoundary.js';
import { useClassificationSession } from '../context/ClassificationContext.jsx';

function getImpactTone(level) {
  if (level === 'High' || level === 'Critical') return 'error';
  if (level === 'Medium' || level === 'Important') return 'warn';
  return 'neutral';
}

function getTraceStatusTone(status) {
  if (status === 'Fully supported') return 'active';
  if (status === 'Directly implied') return 'planned';
  return 'warn';
}

export function AmbiguityReport({ ambiguityAnalysis, projectName, embedded = false }) {
  const navigate = useNavigate();
  const { sessionResult, requirementsResult, scopeResult, saveScopeResult, clearScopeResult } =
    useClassificationSession();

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

  const handleContinueToScope = useCallback(async () => {
    if (status === 'loading') return;

    const projectDescription = sessionResult?.projectDescription || '';
    const requirements = requirementsResult?.requirements;
    if (!projectDescription.trim() || !requirements) {
      setError({
        code: 'MISSING_CONTEXT',
        message: 'Previous project input or requirements are unavailable. Return to run again.',
      });
      setStatus('error');
      return;
    }

    if (activeControllerRef.current) {
      activeControllerRef.current.abort();
    }
    const controller = new AbortController();
    activeControllerRef.current = controller;

    clearScopeResult();
    setStatus('loading');
    setError(null);

    try {
      const response = await analyzeScope({
        projectName: sessionResult?.projectName || projectName || '',
        projectDescription,
        classification: sessionResult?.classification || null,
        requirements,
        ambiguityAnalysis,
        signal: controller.signal,
      });

      if (activeControllerRef.current !== controller) return;

      if (!response.data?.scopeAnalysis) {
        throw { code: 'AI_INVALID_RESPONSE' };
      }

      saveScopeResult({
        scopeAnalysis: response.data.scopeAnalysis,
        projectName: sessionResult?.projectName || projectName || '',
      });

      setStatus('idle');
      setError(null);
      navigate('/workspace/scope');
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
    ambiguityAnalysis,
    clearScopeResult,
    navigate,
    projectName,
    requirementsResult?.requirements,
    saveScopeResult,
    sessionResult,
    status,
  ]);

  if (!ambiguityAnalysis) return null;
  const isGenerating = status === 'loading';

  const {
    ambiguities = [],
    missingInformation = [],
    incompleteRequirements = [],
    traceability = [],
    summary = {},
  } = ambiguityAnalysis;

  const stats = [
    { label: 'Ambiguities', value: summary.ambiguityCount ?? ambiguities.length },
    {
      label: 'Missing decisions',
      value: summary.missingInformationCount ?? missingInformation.length,
    },
    {
      label: 'Incomplete requirements',
      value: summary.incompleteRequirementCount ?? incompleteRequirements.length,
    },
    {
      label: 'Traceable requirements',
      value: `${summary.traceableRequirementCount ?? 0} / ${summary.totalRequirementCount ?? traceability.length}`,
    },
  ];

  return (
    <article className={embedded ? 'space-y-6' : 'mx-auto max-w-4xl space-y-8'}>
      {/* Header (standalone only) */}
      {!embedded && (
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
              Ambiguity &amp; Traceability Analysis
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              {projectName || 'Untitled Project'}
            </h1>
          </div>

          <Link
            to="/workspace/requirements"
            className="inline-flex shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            ← Back to Requirement Analysis
          </Link>
        </header>
      )}

      {/* Compact Overview Counts */}
      <section aria-label="Analysis summary">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-lg border border-slate-200 bg-white px-6 py-5 sm:grid-cols-4">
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
        {/* Section 1: Ambiguities */}
        <CollapsibleSection
          title="Ambiguities"
          meta={`${ambiguities.length} ${ambiguities.length === 1 ? 'item' : 'items'}`}
          defaultOpen
        >
          {ambiguities.length === 0 ? (
            <p className="text-xs text-slate-500">No significant ambiguities identified.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {ambiguities.map((item) => (
                <li key={item.id} className="space-y-2.5 py-4 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-medium text-slate-500">
                          {item.id}
                        </span>
                        <h4 className="text-sm font-semibold text-slate-900">
                          “{item.ambiguousPhrase}”
                        </h4>
                      </div>
                      <p className="text-xs text-slate-500">{item.originalStatement}</p>
                    </div>
                    <Badge tone={getImpactTone(item.impact)}>{item.impact} impact</Badge>
                  </div>

                  <p className="text-sm leading-6 text-slate-700">{item.explanation}</p>

                  {item.possibleInterpretations?.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-500">Possible interpretations</p>
                      <ul className="list-disc space-y-1 pl-4 text-xs leading-5 text-slate-600">
                        {item.possibleInterpretations.map((interp, idx) => (
                          <li key={`${item.id}-i-${idx}`}>{interp}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {item.relatedRequirementIds?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] text-slate-500">Related:</span>
                      {item.relatedRequirementIds.map((reqId) => (
                        <span
                          key={reqId}
                          className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600"
                        >
                          {reqId}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CollapsibleSection>

        {/* Section 2: Missing Information */}
        <CollapsibleSection
          title="Missing Information"
          meta={`${missingInformation.length} ${missingInformation.length === 1 ? 'item' : 'items'}`}
          defaultOpen
        >
          {missingInformation.length === 0 ? (
            <p className="text-xs text-slate-500">No important missing decisions identified.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {missingInformation.map((item) => (
                <li key={item.id} className="space-y-2 py-4 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium text-slate-500">
                        {item.id}
                      </span>
                      <h4 className="text-sm font-semibold text-slate-900">{item.decision}</h4>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={getImpactTone(item.importance)}>{item.importance}</Badge>
                      {item.implementationBlocking && <Badge tone="error">Blocking</Badge>}
                    </div>
                  </div>

                  <p className="text-sm leading-6 text-slate-700">{item.explanation}</p>

                  <p className="text-xs text-slate-500">{item.evidence}</p>

                  {item.relatedRequirementIds?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] text-slate-500">Related:</span>
                      {item.relatedRequirementIds.map((reqId) => (
                        <span
                          key={reqId}
                          className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600"
                        >
                          {reqId}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CollapsibleSection>

        {/* Section 3: Incomplete Requirements */}
        <CollapsibleSection
          title="Incomplete Requirements"
          meta={`${incompleteRequirements.length} ${incompleteRequirements.length === 1 ? 'item' : 'items'}`}
          defaultOpen={incompleteRequirements.length > 0}
        >
          {incompleteRequirements.length === 0 ? (
            <p className="text-xs text-slate-500">No incomplete requirement definitions flagged.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {incompleteRequirements.map((item) => (
                <li key={item.requirementId} className="space-y-2 py-4 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium text-slate-500">
                        {item.requirementId}
                      </span>
                      <h4 className="text-sm font-semibold text-slate-900">
                        {item.originalRequirement}
                      </h4>
                    </div>
                    <Badge tone={getImpactTone(item.impact)}>{item.impact} impact</Badge>
                  </div>

                  <p className="text-xs leading-5 text-slate-600">{item.whyClarificationNeeded}</p>

                  <ul className="list-disc space-y-1 pl-4 text-xs leading-5 text-slate-700">
                    {item.missingDetails.map((detail, idx) => (
                      <li key={`${item.requirementId}-d-${idx}`}>{detail}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </CollapsibleSection>

        {/* Section 4: Requirement Traceability */}
        <CollapsibleSection
          title="Requirement Traceability"
          meta={`${traceability.length} ${traceability.length === 1 ? 'row' : 'rows'}`}
          defaultOpen
        >
          {traceability.length === 0 ? (
            <p className="text-xs text-slate-500">No requirements available to trace.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Requirement ID</th>
                    <th className="py-2 pr-4 font-medium">Requirement</th>
                    <th className="py-2 pr-4 font-medium">Source Evidence</th>
                    <th className="py-2 pr-4 font-medium">Traceability</th>
                    <th className="py-2 font-medium">Completeness</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {traceability.map((row) => (
                    <tr key={row.requirementId} className="align-top">
                      <td className="py-3 pr-4 font-mono text-slate-600 whitespace-nowrap">
                        {row.requirementId}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-900">{row.title}</p>
                        <p className="text-[11px] text-slate-500">{row.category}</p>
                      </td>
                      <td className="py-3 pr-4 text-slate-600">
                        {row.sourceQuotation ? `“${row.sourceQuotation}”` : '—'}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <Badge tone={getTraceStatusTone(row.status)}>{row.status}</Badge>
                      </td>
                      <td className="py-3 whitespace-nowrap">
                        <Badge tone={row.completenessStatus === 'Incomplete' ? 'warn' : 'active'}>
                          {row.completenessStatus || 'Complete'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CollapsibleSection>
      </div>

      {!embedded && status === 'error' && error && (
        <ErrorState
          code={error.code}
          message={error.message}
          actionLabel="Retry"
          onAction={handleContinueToScope}
        />
      )}

      {/* Footer Navigation (standalone only) */}
      {!embedded && (
        <footer className="flex flex-col gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {isGenerating ? (
              <LoadingState label="Generating scope & deliverables…" />
            ) : (
              <Link
                to="/workspace/requirements"
                className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
              >
                Back to Requirement Analysis
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {scopeResult && !isGenerating && (
              <Link
                to="/workspace/scope"
                className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                View Previous Report
              </Link>
            )}
            <Button
              type="button"
              variant="primary"
              onClick={handleContinueToScope}
              disabled={isGenerating}
            >
              {isGenerating ? 'Generating…' : 'Continue to Project Scope and Deliverables'}
            </Button>
          </div>
        </footer>
      )}
    </article>
  );
}
