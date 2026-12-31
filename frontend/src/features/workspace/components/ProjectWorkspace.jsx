import { Link } from 'react-router-dom';
import { Button } from '../../../components/ui/Button.jsx';
import { Card, CardBody, CardFooter } from '../../../components/ui/Card.jsx';
import { FileUpload } from '../../../components/ui/FileUpload.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Textarea } from '../../../components/ui/Textarea.jsx';
import { useProjectWorkspace } from '../hooks/useProjectWorkspace.js';
import { PROJECT_INPUT_LIMITS } from '../utils/projectInputValidator.js';

export function ProjectWorkspace() {
  const workspace = useProjectWorkspace();

  const handleSubmit = (event) => {
    event.preventDefault();
    workspace.handleValidateAll();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Project Workspace</h1>
        <p className="text-sm text-slate-600">
          Describe your project or attach a client brief PDF to prepare it for analysis.
        </p>
      </header>

      <form onSubmit={handleSubmit} noValidate>
        <Card>
          <CardBody className="space-y-5 p-6">
            <Input
              label="Project name"
              optional
              value={workspace.projectName}
              maxLength={PROJECT_INPUT_LIMITS.maxNameChars + 20}
              onChange={(event) => workspace.setProjectName(event.target.value)}
              placeholder="e.g., Inventory Tracker"
              error={workspace.errors.projectName}
            />

            <div className="space-y-1.5">
              <Textarea
                label="Project description"
                required={!workspace.pdfFile}
                rows={9}
                value={workspace.description}
                onChange={(event) => workspace.setDescription(event.target.value)}
                placeholder="Paste the client request, goals, target users, key features, and any known constraints…"
                error={workspace.errors.description}
              />
              {workspace.description && (
                <div className="flex justify-end">
                  <Button size="sm" variant="ghost" onClick={workspace.handleClearDescription}>
                    Clear text
                  </Button>
                </div>
              )}
            </div>

            <FileUpload
              label="Client brief (PDF)"
              accept=".pdf,application/pdf"
              selectedFile={workspace.pdfFile}
              error={workspace.errors.pdfFile}
              onFileSelect={workspace.handlePdfSelect}
              onFileRemove={workspace.handlePdfRemove}
            />
          </CardBody>

          <CardFooter className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              Automated analysis will be enabled in the upcoming development phase.
            </p>
            <div className="flex items-center gap-2">
              {workspace.hasContent && (
                <Button size="sm" variant="ghost" onClick={workspace.handleResetAll}>
                  Clear
                </Button>
              )}
              <Button type="button" variant="primary" disabled aria-disabled="true">
                Analyse Project
              </Button>
            </div>
          </CardFooter>
        </Card>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>Need to map out your system manually?</span>
        <Link
          to="/architecture"
          className="font-medium text-slate-800 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900"
        >
          Open Architecture Workspace
        </Link>
      </div>
    </div>
  );
}
