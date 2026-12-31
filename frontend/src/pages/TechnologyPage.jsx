import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { TechnologyReport } from '../features/workspace/components/TechnologyReport.jsx';
import { useClassificationSession } from '../features/workspace/context/ClassificationContext.jsx';

export function TechnologyPage() {
  const { technologyResult, scopeResult, ambiguityResult, requirementsResult, sessionResult } =
    useClassificationSession();

  if (!technologyResult?.technologyAnalysis) {
    const targetPath = scopeResult
      ? '/workspace/scope'
      : ambiguityResult
        ? '/workspace/ambiguities'
        : requirementsResult
          ? '/workspace/requirements'
          : sessionResult?.classification
            ? '/workspace/classification'
            : '/workspace';

    return (
      <div className="mx-auto max-w-2xl py-8">
        <EmptyState
          title="No technology recommendations available"
          description="Recommendations are held for the current session only. Return to continue from your previous analysis step."
          action={
            <Link
              to={targetPath}
              className="inline-flex items-center justify-center rounded-md border border-slate-900 bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              Return to Previous Step
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <TechnologyReport
      technologyAnalysis={technologyResult.technologyAnalysis}
      projectName={technologyResult.projectName}
    />
  );
}

export default TechnologyPage;
