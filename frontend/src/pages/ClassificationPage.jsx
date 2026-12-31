import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ClassificationResult } from '../features/workspace/components/ClassificationResult.jsx';
import { useClassificationSession } from '../features/workspace/context/ClassificationContext.jsx';

export function ClassificationPage() {
  const { sessionResult } = useClassificationSession();

  if (!sessionResult?.classification) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <EmptyState
          title="No classification result available"
          description="Results are held for the current session only. Return to Project Input to submit a project description and run classification."
          action={
            <Link
              to="/workspace"
              className="inline-flex items-center justify-center rounded-md border border-slate-900 bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              Back to Project Input
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <ClassificationResult
      classification={sessionResult.classification}
      projectName={sessionResult.projectName}
      projectDescription={sessionResult.projectDescription}
    />
  );
}

export default ClassificationPage;
