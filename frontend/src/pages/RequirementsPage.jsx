import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { RequirementsReport } from '../features/workspace/components/RequirementsReport.jsx';
import { useClassificationSession } from '../features/workspace/context/ClassificationContext.jsx';

export function RequirementsPage() {
  const { requirementsResult, sessionResult } = useClassificationSession();

  if (!requirementsResult?.requirements || !requirementsResult?.projectOverview) {
    const hasClassification = Boolean(sessionResult?.classification);
    return (
      <div className="mx-auto max-w-2xl py-8">
        <EmptyState
          title="No requirement analysis available"
          description="Analysis results are held for the current session only. Return to continue from your project input or classification report."
          action={
            <Link
              to={hasClassification ? '/workspace/classification' : '/workspace'}
              className="inline-flex items-center justify-center rounded-md border border-slate-900 bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              {hasClassification ? 'Back to Classification' : 'Back to Project Input'}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <RequirementsReport
      projectOverview={requirementsResult.projectOverview}
      requirements={requirementsResult.requirements}
    />
  );
}

export default RequirementsPage;
