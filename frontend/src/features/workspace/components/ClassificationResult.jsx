import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { ErrorState } from '../../../components/ui/ErrorState.jsx';
import { LoadingState } from '../../../components/ui/LoadingState.jsx';
import { analyzeRequirements, formatAnalysisError } from '../../../services/analysisApiBoundary.js';
import { useClassificationSession } from '../context/ClassificationContext.jsx';

function getConfidenceTone(confidence) {
  if (confidence >= 0.75) return 'active';
  if (confidence >= 0.45) return 'warn';
  return 'error';
}

export function ClassificationResult({
  classification,
  projectName,
  projectDescription,
  embedded = false,
}) {
  const navigate = useNavigate();
  const { requirementsResult, saveRequirementsResult, clearRequirementsResult } =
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

  const handleAnalyseRequirements = useCallback(async () => {
    if (status === 'loading') return;

    if (!projectDescription || !projectDescription.trim()) {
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

    clearRequirementsResult();
    setStatus('loading');
    setError(null);

    try {
      const response = await analyzeRequirements({
        projectName,
        projectDescription,
        classification,
        signal: controller.signal,
      });

      if (activeControllerRef.current !== controller) return;

      if (!response.data?.projectOverview || !response.data?.requirements) {
        throw { code: 'AI_INVALID_RESPONSE' };
      }

      saveRequirementsResult({
        projectOverview: response.data.projectOverview,
        requirements: response.data.requirements,
      });

      setStatus('idle');
      setError(null);
      navigate('/workspace/requirements');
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
    classification,
    clearRequirementsResult,
    navigate,
    projectDescription,
    projectName,
    saveRequirementsResult,
    status,
  ]);

  if (!classification) return null;

  const pct = Math.round(classification.confidence * 100);
  const confidenceTone = getConfidenceTone(classification.confidence);
  const platforms = Array.isArray(classification.platform) ? classification.platform : [];
  const evidence = Array.isArray(classification.evidence) ? classification.evidence : [];
  const uncertainties = Array.isArray(classification.uncertainties)
    ? classification.uncertainties
    : [];
  const isAnalysing = status === 'loading';

  return (
    <article className={embedded ? 'space-y-6' : 'mx-auto max-w-3xl space-y-8'}>
      {/* Report Header */}
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
            Project Classification
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            {projectName || 'Untitled Project'}
          </h1>
        </div>

        <Link
          to="/workspace"
          className="inline-flex shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
        >
          ← {embedded ? 'New Project' : 'Back to Project Input'}
        </Link>
      </header>

      {/* Primary Classification */}
      <section aria-labelledby="primary-classification-heading" className="space-y-4">
        <h2
          id="primary-classification-heading"
          className="text-xs font-semibold tracking-wide text-slate-500 uppercase"
        >
          Primary Classification
        </h2>

        <dl className="grid grid-cols-1 gap-x-8 gap-y-5 rounded-lg border border-slate-200 bg-white p-6 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-500">Primary category</dt>
            <dd className="mt-1 text-base font-semibold text-slate-900">
              {classification.primaryCategory}
            </dd>
          </div>

          {classification.secondaryCategory && (
            <div>
              <dt className="text-xs text-slate-500">Secondary category</dt>
              <dd className="mt-1 text-base font-medium text-slate-800">
                {classification.secondaryCategory}
              </dd>
            </div>
          )}

          <div>
            <dt className="text-xs text-slate-500">Project type</dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">
              {classification.projectType}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-slate-500">Platform</dt>
            <dd className="mt-1.5 flex flex-wrap gap-1.5">
              {platforms.map((item) => (
                <Badge key={item} tone="neutral">
                  {item}
                </Badge>
              ))}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-slate-500">Confidence</dt>
            <dd className="mt-1.5">
              <Badge tone={confidenceTone}>{pct}%</Badge>
            </dd>
          </div>
        </dl>
      </section>

      {/* Project Overview */}
      <section
        aria-labelledby="project-overview-heading"
        className="space-y-5 border-t border-slate-200 pt-7"
      >
        <h2
          id="project-overview-heading"
          className="text-xs font-semibold tracking-wide text-slate-500 uppercase"
        >
          Project Overview
        </h2>

        <div className="space-y-5">
          <div>
            <h3 className="text-xs font-medium text-slate-500">Summary</h3>
            <p className="mt-1.5 text-sm leading-6 text-slate-800">{classification.summary}</p>
          </div>

          <div>
            <h3 className="text-xs font-medium text-slate-500">Main purpose</h3>
            <p className="mt-1.5 text-sm leading-6 text-slate-800">{classification.mainPurpose}</p>
          </div>
        </div>
      </section>

      {/* Classification Evidence */}
      {evidence.length > 0 && (
        <section
          aria-labelledby="classification-evidence-heading"
          className="space-y-3 border-t border-slate-200 pt-7"
        >
          <h2
            id="classification-evidence-heading"
            className="text-xs font-semibold tracking-wide text-slate-500 uppercase"
          >
            Classification Evidence
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-slate-700">
            {evidence.map((item, idx) => (
              <li key={`${idx}-${item.slice(0, 24)}`}>{item}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Classification Uncertainties */}
      {uncertainties.length > 0 && (
        <section
          aria-labelledby="classification-uncertainty-heading"
          className="space-y-3 border-t border-slate-200 pt-7"
        >
          <h2
            id="classification-uncertainty-heading"
            className="text-xs font-semibold tracking-wide text-slate-500 uppercase"
          >
            Uncertainty
          </h2>
          <div className="rounded-md border border-amber-200 bg-amber-50/60 px-5 py-4">
            <ul className="list-disc space-y-1.5 pl-4 text-sm leading-6 text-amber-950">
              {uncertainties.map((item, idx) => (
                <li key={`${idx}-${item.slice(0, 24)}`}>{item}</li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {!embedded && status === 'error' && error && (
        <ErrorState
          code={error.code}
          message={error.message}
          actionLabel="Retry"
          onAction={handleAnalyseRequirements}
        />
      )}

      {/* Next Step Footer (standalone view only) */}
      {!embedded && (
        <footer className="flex flex-col gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {isAnalysing ? (
              <LoadingState label="Analysing requirements…" />
            ) : (
              <Link
                to="/workspace"
                className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
              >
                Back to Project Input
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {requirementsResult && !isAnalysing && (
              <Link
                to="/workspace/requirements"
                className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                View Previous Report
              </Link>
            )}
            <Button
              type="button"
              variant="primary"
              onClick={handleAnalyseRequirements}
              disabled={isAnalysing}
            >
              {isAnalysing ? 'Analysing…' : 'Analyse Project Requirements'}
            </Button>
          </div>
        </footer>
      )}
    </article>
  );
}
