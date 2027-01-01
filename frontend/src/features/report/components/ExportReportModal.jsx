import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../../components/ui/Button.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { renderMermaidDiagram } from '../../architecture/services/mermaidService.js';
import { useClassificationSession } from '../../workspace/context/ClassificationContext.jsx';
import { buildGeneratedReport, mergeReportWithOverrides } from '../utils/reportBuilder.js';
import { loadReportOverrides } from '../utils/reportStorage.js';
import { ProjectReportPrintDocument } from './ProjectReportPrintDocument.jsx';
import { ShortProjectReportPrint } from './ShortProjectReportPrint.jsx';

/**
 * Shared Export PDF selection modal (Full Project Report vs Short Project Report).
 * Always uses the latest analysis results merged with saved localStorage user edits
 * and renders the latest Mermaid architecture SVG on demand — zero extra AI requests.
 */
export function ExportReportModal({ open, onClose, reportOverride = null, svgOverride = '' }) {
  const {
    sessionResult,
    requirementsResult,
    ambiguityResult,
    scopeResult,
    technologyResult,
    timelineResult,
    roadmapResult,
    projectAnalysisResult,
    architectureResult,
  } = useClassificationSession();

  const [printMode, setPrintMode] = useState(null); // 'full' | 'short' | null
  const [printReport, setPrintReport] = useState(null);
  const [printSvg, setPrintSvg] = useState('');
  const [preparing, setPreparing] = useState(false);

  useEffect(() => {
    if (!printMode || !printReport) return undefined;
    const prevTitle = document.title;
    const safeName = (printReport.metadata?.projectName || 'Project')
      .replace(/[^a-zA-Z0-9-_ ]+/g, '')
      .trim()
      .replace(/\s+/g, '-');
    document.title = `${safeName || 'BriefReady'}-${printMode === 'short' ? 'Short' : 'Full'}-Report`;

    const timer = setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.title = prevTitle;
        setPrintMode(null);
        setPreparing(false);
        onClose();
      }, 400);
    }, 120);

    return () => clearTimeout(timer);
  }, [onClose, printMode, printReport]);

  const handleDownload = async (mode) => {
    if (preparing) return;
    setPreparing(true);

    const baseReport =
      reportOverride ||
      buildGeneratedReport({
        sessionResult,
        requirementsResult,
        ambiguityResult,
        scopeResult,
        technologyResult,
        timelineResult,
        roadmapResult,
        projectAnalysisResult,
        architectureResult,
      });

    const merged = reportOverride
      ? reportOverride
      : mergeReportWithOverrides(baseReport, loadReportOverrides(baseReport.reportKey));

    let svg = svgOverride;
    const source = merged.sections?.architecture?.mermaidSource || '';
    if (!svg && source.trim()) {
      const rendered = await renderMermaidDiagram(source);
      if (rendered.ok) {
        svg = rendered.svg;
      }
    }

    setPrintReport(merged);
    setPrintSvg(svg);
    setPrintMode(mode);
  };

  return (
    <>
      <Modal
        open={open}
        title="Export Project Report"
        description="Choose a PDF format. Both options include your saved report edits and architecture diagram when available."
        onClose={onClose}
        footer={
          <Button size="sm" variant="ghost" disabled={preparing} onClick={onClose}>
            Cancel
          </Button>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="flex flex-col gap-3 rounded-md border border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-slate-900">Full Project Report</p>
              <p className="text-slate-600">
                Complete analysis and detailed information — all 14 sections, supporting tables, and
                landscape architecture diagram.
              </p>
            </div>
            <Button
              size="sm"
              variant="primary"
              className="shrink-0"
              disabled={preparing}
              onClick={() => handleDownload('full')}
            >
              {preparing && printMode === 'full' ? 'Preparing…' : 'Download Full Report'}
            </Button>
          </div>

          <div className="flex flex-col gap-3 rounded-md border border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-slate-900">Short Project Report</p>
              <p className="text-slate-600">
                Concise project overview and key findings (approx. 3–5 pages) with requirements,
                stack, timeline, feasibility, diagram, and next steps.
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              className="shrink-0"
              disabled={preparing}
              onClick={() => handleDownload('short')}
            >
              {preparing && printMode === 'short' ? 'Preparing…' : 'Download Short Report'}
            </Button>
          </div>
        </div>
      </Modal>

      {printMode &&
        printReport &&
        typeof document !== 'undefined' &&
        createPortal(
          printMode === 'short' ? (
            <ShortProjectReportPrint report={printReport} architectureSvg={printSvg} />
          ) : (
            <ProjectReportPrintDocument report={printReport} architectureSvg={printSvg} />
          ),
          document.body
        )}
    </>
  );
}
