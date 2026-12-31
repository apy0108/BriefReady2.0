import { Link } from 'react-router-dom';
import { Button } from '../../../components/ui/Button.jsx';
import { Card, CardBody, CardFooter } from '../../../components/ui/Card.jsx';
import { ErrorState } from '../../../components/ui/ErrorState.jsx';
import { FileUpload } from '../../../components/ui/FileUpload.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { LoadingState } from '../../../components/ui/LoadingState.jsx';
import { Textarea } from '../../../components/ui/Textarea.jsx';
import { useProjectWorkspace } from '../hooks/useProjectWorkspace.js';
import { PROJECT_INPUT_LIMITS } from '../utils/projectInputValidator.js';
import { ClassificationResult } from './ClassificationResult.jsx';

export function ProjectWorkspace() {
  const workspace = useProjectWorkspace();
  const isAnalysing = workspace.analysisStatus === 'loading';

  const handleSubmit = (event) => {
    event.preventDefault();
    workspace.handleAnalyseProject();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Project Workspace</h1>
        <p className="text-sm text-slate-600">
          Describe your project request to generate a structured classification.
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
              placeholder="e.g., Cake Shop Website"
              error={workspace.errors.projectName}
              disabled={isAnalysing}
            />

            <div className="space-y-1.5">
              <Textarea
                label="Project description"
                required
                rows={8}
                value={workspace.description}
                onChange={(event) => workspace.setDescription(event.target.value)}
                placeholder="Describe what you want to build, who will use it, and any key goals or constraints…"
                error={workspace.errors.description}
                disabled={isAnalysing}
              />
              {workspace.description && !isAnalysing && (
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
            <div className="min-h-[20px]">
              {isAnalysing ? (
                <LoadingState label="Classifying project…" />
              ) : (
                <p className="text-xs text-slate-500">
                  {workspace.pdfFile
                    ? 'PDF text extraction will be added in a later phase; analysis uses the description above.'
                    : 'Powered by your configured backend Gemini model.'}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {workspace.hasContent && !isAnalysing && (
                <Button size="sm" variant="ghost" onClick={workspace.handleResetAll}>
                  Clear
                </Button>
              )}
              <Button type="submit" variant="primary" disabled={isAnalysing}>
                {isAnalysing ? 'Analysing…' : 'Analyse Project'}
              </Button>
            </div>
          </CardFooter>
        </Card>
      </form>

      {workspace.analysisStatus === 'error' && workspace.analysisError && (
        <ErrorState
          code={workspace.analysisError.code}
          message={workspace.analysisError.message}
          actionLabel="Retry"
          onAction={workspace.handleAnalyseProject}
        />
      )}

      {workspace.analysisStatus === 'success' && workspace.classification && (
        <ClassificationResult
          classification={workspace.classification}
          projectName={workspace.analyzedProjectName}
        />
      )}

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
