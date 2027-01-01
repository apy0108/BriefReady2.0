import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../../components/ui/Button.jsx';
import { useClassificationSession } from '../../workspace/context/ClassificationContext.jsx';
import { ExportReportModal } from './ExportReportModal.jsx';

/**
 * Persistent report action controls shown in the global workspace/architecture header
 * whenever an active project session exists. Keeps BOTH "View / Edit Report" and
 * "Export PDF" visible across every single phase (including Project Report itself).
 */
export function GlobalReportActions() {
  const location = useLocation();
  const navigate = useNavigate();
  const { sessionResult } = useClassificationSession();
  const [exportOpen, setExportOpen] = useState(false);

  const hasProject = Boolean(sessionResult?.classification || sessionResult?.projectDescription);
  if (!hasProject) return null;

  const isOnReport = location.pathname.replace(/\/+$/, '') === '/workspace/report';

  const handleViewReport = () => {
    if (isOnReport) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    navigate('/workspace/report');
  };

  return (
    <>
      <div
        className="flex shrink-0 items-center gap-2 print:hidden"
        role="group"
        aria-label="Report actions"
      >
        <Button
          size="sm"
          variant="secondary"
          aria-current={isOnReport ? 'page' : undefined}
          className={
            isOnReport
              ? 'whitespace-nowrap border-slate-900 bg-slate-100 text-slate-900 hover:bg-slate-200'
              : 'whitespace-nowrap'
          }
          onClick={handleViewReport}
        >
          View / Edit Report
        </Button>
        <Button
          size="sm"
          variant="primary"
          className="whitespace-nowrap"
          onClick={() => setExportOpen(true)}
        >
          Export PDF
        </Button>
      </div>

      <ExportReportModal open={exportOpen} onClose={() => setExportOpen(false)} />
    </>
  );
}
