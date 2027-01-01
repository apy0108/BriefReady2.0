import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Drawer } from '../../../components/ui/Drawer.jsx';
import { DiagramEditor } from '../../architecture/components/DiagramEditor.jsx';
import { DiagramRenderer } from '../../architecture/components/DiagramRenderer.jsx';

/**
 * Integrates the existing Phase 2 Mermaid architecture renderer, Drawer source editor,
 * and SVG/PNG exporters directly into Section 13 of the consolidated report.
 */
export function ReportArchitectureSection({ sectionData, architecture }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draftSource, setDraftSource] = useState('');
  const [draftError, setDraftError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [copyLabel, setCopyLabel] = useState('Copy Code');

  const hasDiagram = architecture.status === 'ready' && Boolean(architecture.rendered?.svg);
  const isInsufficient = sectionData?.status === 'insufficient_information';

  const handleOpenEditor = () => {
    setDraftSource(architecture.source || '');
    setDraftError(null);
    setCopyLabel('Copy Code');
    setDrawerOpen(true);
  };

  const handleApply = async () => {
    const res = await architecture.applySource(draftSource);
    if (!res.ok) {
      setDraftError({ code: 'SYNTAX_ERROR', message: res.message });
      return;
    }
    setDraftError(null);
    setDrawerOpen(false);
    setFeedback('Diagram updated and synced with Architecture workspace.');
  };

  const handleCopy = async () => {
    try {
      await architecture.copySource(draftSource || architecture.source);
      setCopyLabel('Copied');
      setTimeout(() => setCopyLabel('Copy Code'), 2000);
    } catch {
      setDraftError({ code: 'COPY_ERROR', message: 'Unable to copy Mermaid source.' });
    }
  };

  const handleSvg = () => {
    try {
      architecture.exportSvg();
      setFeedback('SVG exported.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'SVG export failed.');
    }
  };

  const handlePng = async () => {
    try {
      await architecture.exportPng();
      setFeedback('PNG exported.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'PNG export failed.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            {sectionData?.title || 'System Architecture Diagram'}
          </h3>
          {isInsufficient && <Badge tone="warn">Insufficient information</Badge>}
          {feedback && <span className="text-xs text-slate-500">{feedback}</span>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="primary"
            disabled={architecture.isGenerating}
            onClick={() => {
              if (
                sectionData?.isManuallyEdited &&
                !window.confirm('Regenerating will replace your manually edited diagram. Continue?')
              ) {
                return;
              }
              architecture.generate();
            }}
          >
            {architecture.isGenerating
              ? 'Generating…'
              : architecture.source
                ? 'Regenerate Diagram'
                : 'Generate Architecture Diagram'}
          </Button>
          <Button size="sm" variant="secondary" onClick={handleOpenEditor}>
            Edit Diagram
          </Button>
          <Button size="sm" variant="ghost" disabled={!hasDiagram} onClick={handleSvg}>
            Export SVG
          </Button>
          <Button size="sm" variant="ghost" disabled={!hasDiagram} onClick={handlePng}>
            Export PNG
          </Button>
          <Link
            to="/architecture"
            className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Open Workspace
          </Link>
        </div>
      </div>

      {architecture.generationError && (
        <div
          role="alert"
          className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800"
        >
          {architecture.generationError.message}
        </div>
      )}

      {sectionData?.summary && (
        <p className="text-xs leading-5 text-slate-600">{sectionData.summary}</p>
      )}

      {!architecture.source && !architecture.isGenerating ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-800">
            {isInsufficient
              ? 'Insufficient technical detail for a truthful diagram'
              : 'No project-specific architecture diagram generated yet'}
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-5 text-slate-500">
            {isInsufficient
              ? sectionData.summary ||
                'Add clearer requirements or technology decisions before regenerating the architecture.'
              : 'Click "Generate Architecture Diagram" to create a Mermaid diagram strictly grounded in your project requirements and recommended stack, or edit Mermaid source directly.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button size="sm" variant="primary" onClick={architecture.generate}>
              Generate Architecture Diagram
            </Button>
            <Button size="sm" variant="secondary" onClick={handleOpenEditor}>
              Edit Mermaid Source
            </Button>
          </div>
        </div>
      ) : (
        <DiagramRenderer
          status={architecture.isGenerating ? 'rendering' : architecture.status}
          rendered={architecture.rendered}
          error={architecture.error}
          resetKey={`${architecture.source.length}`}
          onReset={handleOpenEditor}
          onOpenSource={handleOpenEditor}
        />
      )}

      {sectionData?.components?.length > 0 && (
        <div className="overflow-x-auto pt-2">
          <h4 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Architecture Components
          </h4>
          <table className="w-full min-w-[520px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">Component</th>
                <th className="py-2 pr-4 font-medium">Technology</th>
                <th className="py-2 pr-4 font-medium">Role</th>
                <th className="py-2 font-medium">Requirements</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sectionData.components.map((comp, idx) => (
                <tr key={`${comp.name}-${idx}`}>
                  <td className="py-2 pr-4 font-medium text-slate-900">{comp.name}</td>
                  <td className="py-2 pr-4 text-slate-600">{comp.technology}</td>
                  <td className="py-2 pr-4 text-slate-700">{comp.role}</td>
                  <td className="py-2 font-mono text-[11px] text-slate-500">
                    {comp.relatedRequirementIds?.join(', ') || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sectionData?.notes?.length > 0 && (
        <ul className="list-disc space-y-1 pl-4 text-xs text-slate-600">
          {sectionData.notes.map((note, idx) => (
            <li key={`arch-note-${idx}`}>{note}</li>
          ))}
        </ul>
      )}

      <Drawer
        open={drawerOpen}
        title="Edit Architecture Mermaid Source"
        description="Syntax is validated before updating. Invalid syntax preserves the last valid diagram."
        onClose={() => setDrawerOpen(false)}
        footer={
          <>
            <Button size="sm" variant="secondary" onClick={handleCopy}>
              {copyLabel}
            </Button>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={() => setDrawerOpen(false)}>
                Close
              </Button>
              <Button size="sm" variant="primary" onClick={handleApply}>
                Apply Changes
              </Button>
            </div>
          </>
        }
      >
        <DiagramEditor
          diagramType="system"
          value={draftSource}
          error={draftError}
          onChange={(val) => {
            setDraftSource(val);
            if (draftError) setDraftError(null);
          }}
          onApply={handleApply}
        />
      </Drawer>
    </div>
  );
}
