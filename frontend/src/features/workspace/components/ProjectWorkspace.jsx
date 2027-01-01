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
import { DocumentPreviewCard } from './DocumentPreviewCard.jsx';

export function ProjectWorkspace() {
  const workspace = useProjectWorkspace();
  const isAnalysing = workspace.analysisStatus === 'loading';
  const isUploadingPdf = workspace.documentStatus === 'uploading';
  const isBusy = isAnalysing || isUploadingPdf;

  const handleSubmit = (event) => {
    event.preventDefault();
    workspace.handleAnalyseProject();
  };

  let pdfStatusLabel = '';
  if (workspace.documentStatus === 'uploading') pdfStatusLabel = 'Uploading & extracting…';
  else if (workspace.documentStatus === 'ready') pdfStatusLabel = 'Text extracted';
  else if (workspace.documentStatus === 'warning') pdfStatusLabel = 'Review warnings below';
  else if (workspace.documentStatus === 'error') pdfStatusLabel = 'Extraction failed';

  let footerHint = 'Results open on the classification report page.';
  if (workspace.hasUsablePdfText && workspace.description.trim()) {
    footerHint =
      'Analysis uses both your description and extracted PDF text (sources kept separate).';
  } else if (workspace.hasUsablePdfText) {
    footerHint = `Analysis will use the extracted text from ${workspace.documentResult.fileName}.`;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Project Workspace</h1>
        <p className="text-sm text-slate-600">
          Enter a project description, upload a client brief PDF, or provide both to begin analysis.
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
                required={!workspace.hasUsablePdfText}
                optional={workspace.hasUsablePdfText}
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

            <div className="space-y-3">
              <FileUpload
                label="Client brief (PDF)"
                accept=".pdf,application/pdf"
                selectedFile={workspace.pdfFile}
                error={workspace.errors.pdfFile}
                disabled={isAnalysing}
                status={workspace.documentStatus}
                statusLabel={pdfStatusLabel}
                onFileSelect={workspace.handlePdfSelect}
                onFileRemove={workspace.handlePdfRemove}
              />

              {workspace.documentResult && (
                <DocumentPreviewCard
                  documentResult={workspace.documentResult}
                  conflicts={workspace.sourceProvenance?.conflicts || []}
                />
              )}
            </div>
          </CardBody>

          <CardFooter className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-h-[20px]">
              {isUploadingPdf ? (
                <LoadingState label="Extracting PDF text…" />
              ) : isAnalysing ? (
                <LoadingState label="Classifying project…" />
              ) : (
                <p className="text-xs text-slate-500">{footerHint}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {workspace.hasContent && !isBusy && (
                <Button size="sm" variant="ghost" onClick={workspace.handleResetAll}>
                  Clear
                </Button>
              )}
              <Button type="submit" variant="primary" disabled={isBusy}>
                {isAnalysing
                  ? 'Analysing…'
                  : isUploadingPdf
                    ? 'Extracting PDF…'
                    : 'Analyse Project'}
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
