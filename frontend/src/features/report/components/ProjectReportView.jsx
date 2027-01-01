import { useState } from 'react';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { useProjectReport } from '../hooks/useProjectReport.js';
import { REPORT_SECTIONS } from '../utils/reportBuilder.js';
import { ProjectReportPrintDocument } from './ProjectReportPrintDocument.jsx';
import { ReportSectionContent } from './ReportSectionContent.jsx';
import { ReportShareModal } from './ReportShareModal.jsx';

/**
 * Phase 13 consolidated, editable Project Planning & Analysis Report:
 * - Header: Project name, status, save status, Export PDF, Share via WhatsApp
 * - Left sidebar navigation (horizontal scroll on mobile) for all 14 sections
 * - Main content area with section-level edit & restore controls
 * - Hidden print-only PDF layout with cover page, TOC, tables & landscape SVG diagram
 */
export function ProjectReportView() {
  const {
    report,
    editedSectionIds,
    savedAt,
    hasUnsavedChanges,
    saveMessage,
    updateSectionDraft,
    saveChanges,
    restoreSection,
    restoreEntireReport,
    architecture,
  } = useProjectReport();

  const [activeSectionId, setActiveSectionId] = useState(REPORT_SECTIONS[0].id);
  const [shareOpen, setShareOpen] = useState(false);

  const activeMeta = REPORT_SECTIONS.find((s) => s.id === activeSectionId) || REPORT_SECTIONS[0];
  const activeData = report.sections[activeMeta.id];
  const isEdited = editedSectionIds.has(activeMeta.id);

  const formattedDate = report.metadata.generatedAt
    ? new Date(report.metadata.generatedAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '';

  const handleExportPdf = () => {
    const prevTitle = document.title;
    const safeName = (report.metadata.projectName || 'Project')
      .replace(/[^a-zA-Z0-9-_ ]+/g, '')
      .trim()
      .replace(/\s+/g, '-');
    document.title = `${safeName || 'BriefReady'}-Planning-Report`;
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 500);
  };

  return (
    <>
      <div className="space-y-6 print:hidden">
        {/* Report Top Header */}
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
                {report.metadata.title}
              </p>
              <Badge tone={report.metadata.status === 'Complete' ? 'active' : 'warn'}>
                {report.metadata.status}
              </Badge>
              {hasUnsavedChanges ? (
                <Badge tone="warn">Unsaved changes</Badge>
              ) : savedAt ? (
                <Badge tone="planned">Saved locally</Badge>
              ) : null}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {report.metadata.projectName}
            </h1>
            <p className="text-xs text-slate-500">
              {[report.metadata.category, report.metadata.projectType]
                .filter(Boolean)
                .join(' · ') || 'Uncategorised'}
              {formattedDate ? ` · ${formattedDate}` : ''}
              {report.metadata.sourceDocument
                ? ` · Source PDF: ${report.metadata.sourceDocument.fileName}`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasUnsavedChanges && (
              <Button size="sm" variant="primary" onClick={saveChanges}>
                Save Changes
              </Button>
            )}
            {editedSectionIds.size > 0 && (
              <Button size="sm" variant="ghost" onClick={restoreEntireReport}>
                Restore Report
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={handleExportPdf}>
              Export PDF
            </Button>
            <Button
              size="sm"
              variant={hasUnsavedChanges ? 'secondary' : 'primary'}
              onClick={() => setShareOpen(true)}
            >
              Share via WhatsApp
            </Button>
          </div>
        </header>

        {saveMessage && (
          <p
            role="status"
            className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs text-slate-700"
          >
            {saveMessage}
          </p>
        )}

        {report.metadata.sourceConflicts?.length > 0 && (
          <div
            role="status"
            className="rounded-md border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-950"
          >
            <strong className="font-medium">Source conflict preserved:</strong>{' '}
            {report.metadata.sourceConflicts.map((c) => c.label).join(', ')} detected between manual
            text and uploaded PDF. Review before sharing.
          </div>
        )}

        {/* Responsive Sidebar + Main Content */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[230px_1fr]">
          <nav
            aria-label="Report sections"
            className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:border-r lg:border-slate-200 lg:pr-4"
          >
            {REPORT_SECTIONS.map((sec) => {
              const isActive = sec.id === activeMeta.id;
              const secEdited = editedSectionIds.has(sec.id);
              const available =
                Boolean(report.sections[sec.id]?.available) ||
                (sec.id === 'architecture' && Boolean(architecture.source));

              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveSectionId(sec.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex shrink-0 items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-xs whitespace-nowrap transition-colors lg:w-full ${
                    isActive
                      ? 'bg-slate-900 font-medium text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span>
                    <span className={isActive ? 'mr-1.5 text-slate-400' : 'mr-1.5 text-slate-400'}>
                      {sec.number}.
                    </span>
                    {sec.shortTitle}
                  </span>
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      secEdited
                        ? 'bg-amber-400'
                        : available
                          ? isActive
                            ? 'bg-emerald-400'
                            : 'bg-slate-400'
                          : 'bg-transparent'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </nav>

          <article className="min-w-0 rounded-lg border border-slate-200 bg-white p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">
                  {activeMeta.number}. {activeMeta.title}
                </h2>
                {isEdited && <Badge tone="warn">Edited</Badge>}
              </div>

              {isEdited && (
                <Button size="sm" variant="ghost" onClick={() => restoreSection(activeMeta.id)}>
                  Restore Original
                </Button>
              )}
            </div>

            <ReportSectionContent
              sectionId={activeMeta.id}
              data={activeData}
              architecture={architecture}
              onUpdate={(patch) => updateSectionDraft(activeMeta.id, patch)}
            />
          </article>
        </div>

        <p className="text-[11px] text-slate-500">
          Report edits are stored locally in this browser (not synchronised across devices). Export
          as PDF for permanent archival or client delivery.
        </p>
      </div>

      <ReportShareModal
        open={shareOpen}
        report={report}
        onClose={() => setShareOpen(false)}
        onExportPdf={() => {
          setShareOpen(false);
          setTimeout(handleExportPdf, 100);
        }}
      />

      <ProjectReportPrintDocument
        report={report}
        architectureSvg={architecture.rendered?.svg || ''}
      />
    </>
  );
}
