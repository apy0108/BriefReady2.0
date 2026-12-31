import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { AmbiguityReport } from '../features/workspace/components/AmbiguityReport.jsx';
import { useClassificationSession } from '../features/workspace/context/ClassificationContext.jsx';

export function AmbiguitiesPage() {
  const { ambiguityResult, requirementsResult, sessionResult } = useClassificationSession();

  if (!ambiguityResult?.ambiguityAnalysis) {
    const targetPath = requirementsResult
      ? '/workspace/requirements'
      : sessionResult?.classification
        ? '/workspace/classification'
        : '/workspace';
    const targetLabel = requirementsResult
      ? 'Back to Requirement Analysis'
      : sessionResult?.classification
        ? 'Back to Classification'
        : 'Back to Project Input';

    return (
      <div className="mx-auto max-w-2xl py-8">
        <EmptyState
          title="No ambiguity analysis available"
          description="Analysis results are held for the current session only. Return to continue from your requirements report or project input."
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
    <AmbiguityReport
      ambiguityAnalysis={ambiguityResult.ambiguityAnalysis}
      projectName={ambiguityResult.projectName}
    />
  );
}

export default AmbiguitiesPage;
