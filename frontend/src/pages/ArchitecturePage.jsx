import { Link } from 'react-router-dom';
import { ArchitectureWorkspace } from '../features/architecture/components/ArchitectureWorkspace.jsx';

export function ArchitecturePage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <Link
          to="/workspace"
          className="font-medium text-slate-700 hover:text-slate-900 hover:underline underline-offset-4"
        >
          ← Back to Project Workspace
        </Link>
        <span>Client-side Mermaid.js workspace</span>
      </div>
      <ArchitectureWorkspace />
    </div>
  );
}

export default ArchitecturePage;
