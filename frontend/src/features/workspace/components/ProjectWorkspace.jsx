import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card, CardBody, CardFooter, CardHeader } from '../../../components/ui/Card.jsx';
import { EmptyState } from '../../../components/ui/EmptyState.jsx';
import { ErrorState } from '../../../components/ui/ErrorState.jsx';
import { FileUpload } from '../../../components/ui/FileUpload.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { Textarea } from '../../../components/ui/Textarea.jsx';
import { Tooltip } from '../../../components/ui/Tooltip.jsx';
import { ANALYSIS_API_STATUS } from '../../../services/analysisApiBoundary.js';
import { useProjectWorkspace } from '../hooks/useProjectWorkspace.js';
import { PROJECT_INPUT_LIMITS } from '../utils/projectInputValidator.js';

const PLANNED_OUTPUT_SECTIONS = [
  { phase: 'Phase 3', title: 'Project classification' },
  { phase: 'Phase 4–5', title: 'Confirmed, unclear & missing requirements' },
  { phase: 'Phase 6', title: 'Scope, deliverables & client questions' },
  { phase: 'Phase 7', title: 'Technology stack comparison (standard & advanced)' },
  { phase: 'Phase 8–10', title: 'Timeline, roadmap, risks & budget' },
  { phase: 'Phase 11', title: 'Client-side PDF text extraction' },
];

export function ProjectWorkspace() {
  const workspace = useProjectWorkspace();
  const [statusModalOpen, setStatusModalOpen] = useState(false);

  const descriptionChars = workspace.description.length;
  const maxDescription = PROJECT_INPUT_LIMITS.maxDescriptionChars;
  const counterLabel = `${descriptionChars.toLocaleString()} / ${maxDescription.toLocaleString()} chars`;

  const handleValidatePreview = (event) => {
    event.preventDefault();
    workspace.handleValidateAll();
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              Project Workspace
            </h1>
            <Badge tone="neutral">Input foundation</Badge>
          </div>
          <p className="max-w-2xl text-xs leading-5 text-slate-600 sm:text-sm">
            Prepare your project brief input before AI analysis modules are connected in Phase 3+.
            Inputs are validated locally in your browser and are not submitted to any backend API.
          </p>
        </div>

        <Link
          to="/architecture"
          className="inline-flex shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
        >
          Open Architecture Workspace
        </Link>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form onSubmit={handleValidatePreview} noValidate className="lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Project Information</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Keep details concise and grounded in the actual client request.
                </p>
              </div>
              {workspace.hasContent && (
                <Button size="sm" variant="ghost" onClick={workspace.handleResetAll}>
                  Reset form
                </Button>
              )}
            </CardHeader>

            <CardBody className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Project name"
                  optional
                  value={workspace.projectName}
                  maxLength={PROJECT_INPUT_LIMITS.maxNameChars + 20}
                  onChange={(event) => workspace.setProjectName(event.target.value)}
                  placeholder="e.g., Inventory Tracker Web App"
                  error={workspace.errors.projectName}
                />

                <Input
                  label="Project domain"
                  optional
                  value={workspace.projectDomain}
                  maxLength={PROJECT_INPUT_LIMITS.maxDomainChars + 20}
                  onChange={(event) => workspace.setProjectDomain(event.target.value)}
                  placeholder="e.g., Retail, Healthcare, Logistics"
                  error={workspace.errors.projectDomain}
                />
              </div>

              <div className="space-y-2">
                <Textarea
                  label="Project description"
                  required={!workspace.pdfFile}
                  rows={8}
                  value={workspace.description}
                  onChange={(event) => workspace.setDescription(event.target.value)}
                  counter={counterLabel}
                  placeholder="Paste the client's brief, goals, user roles, expected features, constraints, and deadline if known…"
                  hint={`Minimum ${PROJECT_INPUT_LIMITS.minDescriptionChars} characters when providing text input.`}
                  error={workspace.errors.description}
                />
                {workspace.description && (
                  <div className="flex justify-end">
                    <Button size="sm" variant="ghost" onClick={workspace.handleClearDescription}>
                      Clear description
                    </Button>
                  </div>
                )}
              </div>

              <FileUpload
                label="Project PDF document"
                accept=".pdf,application/pdf"
                hint="Accepts .pdf files up to 10 MB. File parsing is planned for Phase 11."
                selectedFile={workspace.pdfFile}
                error={workspace.errors.pdfFile}
                onFileSelect={workspace.handlePdfSelect}
                onFileRemove={workspace.handlePdfRemove}
              />

              <ErrorState
                code="PHASE_2B"
                message="AI analysis is not active yet."
                guidance="Gemini-powered analysis begins in Phase 3, and PDF text extraction begins in Phase 11. No fabricated results will be shown."
              />
            </CardBody>

            <CardFooter className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Tooltip text={ANALYSIS_API_STATUS.reason}>
                  <span className="inline-flex">
                    <Button type="button" variant="primary" disabled aria-disabled="true">
                      Analyse Project
                    </Button>
                  </span>
                </Tooltip>
                <Button type="submit" variant="secondary">
                  Validate Input
                </Button>
              </div>

              <Button size="sm" variant="ghost" onClick={() => setStatusModalOpen(true)}>
                Why is Analyse disabled?
              </Button>
            </CardFooter>
          </Card>
        </form>

        <aside className="space-y-5">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Analysis Output</h2>
                <Badge tone="planned">Planned</Badge>
              </div>
            </CardHeader>
            <CardBody className="space-y-4">
              <EmptyState
                title="No analysis run yet"
                description="Once Gemini integration is implemented in Phase 3+, structured requirements, comparisons, and estimates will appear here."
                action={
                  <Link
                    to="/architecture"
                    className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Try Architecture Workspace
                  </Link>
                }
              />

              <ul className="divide-y divide-slate-100 border-t border-slate-100 text-xs">
                {PLANNED_OUTPUT_SECTIONS.map((item) => (
                  <li key={item.phase} className="flex items-center justify-between gap-2 py-2">
                    <span className="text-slate-700">{item.title}</span>
                    <span className="shrink-0 font-mono text-[11px] text-slate-500">
                      {item.phase}
                    </span>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        </aside>
      </div>

      <Modal
        open={statusModalOpen}
        title="Analysis Integration Status"
        description="Current Phase 2B frontend boundary"
        onClose={() => setStatusModalOpen(false)}
        footer={
          <Button size="sm" variant="primary" onClick={() => setStatusModalOpen(false)}>
            Understood
          </Button>
        }
      >
        <div className="space-y-3 text-xs leading-5 text-slate-600">
          <p>
            BriefReady 2.0 never displays mocked or simulated AI analysis results. The{' '}
            <strong className="font-semibold text-slate-800">Analyse Project</strong> action stays
            disabled until the real Google Gemini API integration is built in{' '}
            <span className="font-mono text-slate-800">Phase 3</span>.
          </p>
          <p>
            PDF file selection validates file type and size locally only. Actual client-side PDF
            text extraction and upload handling are scheduled for{' '}
            <span className="font-mono text-slate-800">Phase 11</span>.
          </p>
          <p>
            You can test client-side validation now using{' '}
            <strong className="font-semibold text-slate-800">Validate Input</strong>, or open the{' '}
            <Link to="/architecture" className="font-medium text-slate-900 underline">
              Architecture Workspace
            </Link>{' '}
            to render, edit, and export Mermaid diagrams today.
          </p>
        </div>
      </Modal>
    </div>
  );
}
