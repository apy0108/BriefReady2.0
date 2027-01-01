import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../../components/ui/Button.jsx';
import { useClassificationSession } from '../../workspace/context/ClassificationContext.jsx';
import { ExportReportModal } from './ExportReportModal.jsx';

/**
 * Persistent report action controls shown in the main workspace/architecture header
 * whenever an active project session exists. Keeps View/Edit Report and Export PDF
 * accessible across all phases without scrolling.
 */
export function GlobalReportActions() {
  const location = useLocation();
  const navigate = useNavigate();
  const { sessionResult } = useClassificationSession();
  const [exportOpen, setExportOpen] = useState(false);

  const hasProject = Boolean(sessionResult?.classification || sessionResult?.projectDescription);
  if (!hasProject) return null;

  const isOnReport = location.pathname.replace(/\/+$/, '') === '/workspace/report';

  return (
    <>
      <div
        className="flex items-center gap-2 print:hidden"
        role="group"
        aria-label="Report actions"
      >
        {!isOnReport && (
          <Button size="sm" variant="secondary" onClick={() => navigate('/workspace/report')}>
            View / Edit Report
          </Button>
        )}
        <Button size="sm" variant="primary" onClick={() => setExportOpen(true)}>
          Export PDF
        </Button>
      </div>

      <ExportReportModal open={exportOpen} onClose={() => setExportOpen(false)} />
    </>
  );
}
