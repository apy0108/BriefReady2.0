import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ScopeReport } from '../features/workspace/components/ScopeReport.jsx';
import { useClassificationSession } from '../features/workspace/context/ClassificationContext.jsx';

export function ScopePage() {
  const { scopeResult, ambiguityResult, requirementsResult, sessionResult } =
    useClassificationSession();

  if (!scopeResult?.scopeAnalysis) {
    const targetPath = ambiguityResult
      ? '/workspace/ambiguities'
      : requirementsResult
        ? '/workspace/requirements'
        : sessionResult?.classification
          ? '/workspace/classification'
          : '/workspace';
    const targetLabel = ambiguityResult
      ? 'Back to Ambiguity Analysis'
      : requirementsResult
        ? 'Back to Requirement Analysis'
        : sessionResult?.classification
          ? 'Back to Classification'
          : 'Back to Project Input';

    return (
      <div className="mx-auto max-w-2xl py-8">
        <EmptyState
          title="No scope analysis available"
          description="Scope and deliverables are held for the current session only. Return to continue from your previous analysis step."
          action={
            <Link
              to={targetPath}
              className="inline-flex items-center justify-center rounded-md border border-slate-900 bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              {targetLabel}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <ScopeReport scopeAnalysis={scopeResult.scopeAnalysis} projectName={scopeResult.projectName} />
  );
}

export default ScopePage;
