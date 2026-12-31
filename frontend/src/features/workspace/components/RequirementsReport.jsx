import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { CollapsibleSection } from '../../../components/ui/CollapsibleSection.jsx';
import { ErrorState } from '../../../components/ui/ErrorState.jsx';
import { LoadingState } from '../../../components/ui/LoadingState.jsx';
import { analyzeAmbiguities, formatAnalysisError } from '../../../services/analysisApiBoundary.js';
import { useClassificationSession } from '../context/ClassificationContext.jsx';

const SECTIONS = [
  { key: 'functional', title: 'Functional Requirements', detailed: true, defaultOpen: true },
  { key: 'nonFunctional', title: 'Non-Functional Requirements', detailed: true, defaultOpen: true },
  { key: 'userRoles', title: 'User Roles', detailed: false, defaultOpen: true },
  { key: 'businessObjectives', title: 'Business Objectives', detailed: false, defaultOpen: true },
  {
    key: 'platformRequirements',
    title: 'Platform Requirements',
    detailed: false,
    defaultOpen: false,
  },
  { key: 'dataRequirements', title: 'Data Requirements', detailed: false, defaultOpen: false },
  {
    key: 'integrationRequirements',
    title: 'Integration Requirements',
    detailed: false,
    defaultOpen: false,
  },
];

function getPriorityTone(priority) {
  if (priority === 'High') return 'error';
  if (priority === 'Medium') return 'warn';
  return 'neutral';
}

function formatEvidenceLabel(level) {
  return level === 'explicit' ? 'Explicit' : 'Directly implied';
}

function RequirementItem({ item, detailed }) {
  return (
    <li className="space-y-2 py-4 first:pt-1 last:pb-1">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-medium text-slate-500">{item.id}</span>
            <h4 className="text-sm font-semibold text-slate-900">{item.title}</h4>
          </div>
          {detailed && item.category && <p className="text-xs text-slate-500">{item.category}</p>}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {detailed && item.priority && (
            <Badge tone={getPriorityTone(item.priority)}>{item.priority}</Badge>
          )}
          <Badge tone={item.evidenceLevel === 'explicit' ? 'active' : 'planned'}>
            {formatEvidenceLabel(item.evidenceLevel)}
          </Badge>
        </div>
      </div>

      <p className="text-sm leading-6 text-slate-700">{item.description}</p>

      {item.sourceText && (
        <p className="border-l-2 border-slate-200 pl-3 text-xs leading-5 text-slate-500">
          “{item.sourceText}”
        </p>
      )}
    </li>
  );
}

export function RequirementsReport({ projectOverview, requirements, embedded = false }) {
  const navigate = useNavigate();
  const { sessionResult, ambiguityResult, saveAmbiguityResult, clearAmbiguityResult } =
    useClassificationSession();

  const [status, setStatus] = useState('idle'); // idle | loading | error
  const [error, setError] = useState(null);
  const activeControllerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
      }
    };
  }, []);

  const handleAnalyseAmbiguities = useCallback(async () => {
    if (status === 'loading') return;

    const projectDescription = sessionResult?.projectDescription || '';
    if (!projectDescription.trim()) {
      setError({
        code: 'MISSING_DESCRIPTION',
        message:
          'Original project description is unavailable. Return to Project Input and run again.',
      });
      setStatus('error');
      return;
    }

    if (activeControllerRef.current) {
      activeControllerRef.current.abort();
    }
    const controller = new AbortController();
    activeControllerRef.current = controller;

    clearAmbiguityResult();
    setStatus('loading');
    setError(null);

    try {
      const response = await analyzeAmbiguities({
        projectName: sessionResult?.projectName || projectOverview?.projectName || '',
        projectDescription,
        classification: sessionResult?.classification || null,
        requirements,
        signal: controller.signal,
      });

      if (activeControllerRef.current !== controller) return;

      if (!response.data?.ambiguityAnalysis) {
        throw { code: 'AI_INVALID_RESPONSE' };
      }

      saveAmbiguityResult({
        ambiguityAnalysis: response.data.ambiguityAnalysis,
        projectName: sessionResult?.projectName || projectOverview?.projectName || '',
      });

      setStatus('idle');
      setError(null);
      navigate('/workspace/ambiguities');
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
    clearAmbiguityResult,
    navigate,
    projectOverview?.projectName,
    requirements,
    saveAmbiguityResult,
    sessionResult,
    status,
  ]);

  if (!projectOverview || !requirements) return null;
  const isAnalysing = status === 'loading';

  return (
    <article className={embedded ? 'space-y-6' : 'mx-auto max-w-4xl space-y-8'}>
      {/* Header (standalone only) */}
      {!embedded && (
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
              Requirement Analysis
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              {projectOverview.projectName || 'Untitled Project'}
            </h1>
          </div>

          <Link
            to="/workspace/classification"
            className="inline-flex shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            ← Back to Classification
          </Link>
        </header>
      )}

      {/* Project Overview */}
      <section aria-labelledby="requirements-overview-heading">
        <h2 id="requirements-overview-heading" className="sr-only">
          Project Overview
        </h2>
        <dl className="grid grid-cols-1 gap-x-8 gap-y-4 rounded-lg border border-slate-200 bg-white p-6 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-500">Category</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {projectOverview.projectCategory}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Project type</dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">
              {projectOverview.projectType}
            </dd>
          </div>
          <div className="border-t border-slate-100 pt-4 sm:col-span-3">
            <dt className="text-xs text-slate-500">Summary</dt>
            <dd className="mt-1 text-sm leading-6 text-slate-800">{projectOverview.summary}</dd>
          </div>
        </dl>
      </section>

      {/* Requirement Sections */}
      <div className="space-y-3">
        {SECTIONS.map((section) => {
          const items = Array.isArray(requirements[section.key]) ? requirements[section.key] : [];
          return (
            <CollapsibleSection
              key={section.key}
              title={section.title}
              meta={`${items.length} ${items.length === 1 ? 'item' : 'items'}`}
              defaultOpen={section.defaultOpen || items.length > 0}
            >
              {items.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No explicitly identified requirements in this category.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <RequirementItem key={item.id} item={item} detailed={section.detailed} />
                  ))}
                </ul>
              )}
            </CollapsibleSection>
          );
        })}
      </div>

      {!embedded && status === 'error' && error && (
        <ErrorState
          code={error.code}
          message={error.message}
          actionLabel="Retry"
          onAction={handleAnalyseAmbiguities}
        />
      )}

      {/* Navigation Footer (standalone only) */}
      {!embedded && (
        <footer className="flex flex-col gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {isAnalysing ? (
              <LoadingState label="Analysing ambiguities…" />
            ) : (
              <Link
                to="/workspace/classification"
                className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
              >
                Back to Classification
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ambiguityResult && !isAnalysing && (
              <Link
                to="/workspace/ambiguities"
                className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                View Previous Report
              </Link>
            )}
            <Button
              type="button"
              variant="primary"
              onClick={handleAnalyseAmbiguities}
              disabled={isAnalysing}
            >
              {isAnalysing ? 'Analysing…' : 'Analyse Ambiguities'}
            </Button>
          </div>
        </footer>
      )}
    </article>
  );
}
