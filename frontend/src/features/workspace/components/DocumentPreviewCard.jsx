import { useState } from 'react';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getStatusBadge(status) {
  if (status === 'success') return { tone: 'active', label: 'Extracted' };
  if (status === 'partial') return { tone: 'warn', label: 'Partially extracted' };
  if (status === 'no_extractable_text') return { tone: 'warn', label: 'No text (OCR required)' };
  return { tone: 'error', label: 'Extraction failed' };
}

/**
 * Compact preview card for an extracted PDF document.
 * Keeps full extracted text collapsed by default with page-level review inside.
 */
export function DocumentPreviewCard({ documentResult, conflicts = [] }) {
  const [expanded, setExpanded] = useState(false);

  if (!documentResult) return null;

  const badge = getStatusBadge(documentResult.extractionStatus);
  const pages = Array.isArray(documentResult.pages) ? documentResult.pages : [];
  const meta = documentResult.metadata || {};
  const hasMeta = Boolean(meta.title || meta.author || meta.subject);

  return (
    <div className="space-y-3 rounded-md border border-slate-200 bg-white p-3.5 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <p className="truncate font-medium text-slate-900">{documentResult.fileName}</p>
          <p className="text-[11px] text-slate-500">
            {formatBytes(documentResult.fileSize)} · {documentResult.pageCount} page
            {documentResult.pageCount === 1 ? '' : 's'}
            {documentResult.charCount > 0
              ? ` · ${documentResult.charCount.toLocaleString()} chars`
              : ''}
          </p>
        </div>

        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>

      {hasMeta && (
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600">
          {meta.title && (
            <div>
              <dt className="inline font-medium text-slate-700">Title: </dt>
              <dd className="inline">{meta.title}</dd>
            </div>
          )}
          {meta.author && (
            <div>
              <dt className="inline font-medium text-slate-700">Author: </dt>
              <dd className="inline">{meta.author}</dd>
            </div>
          )}
        </dl>
      )}

      {documentResult.warnings?.length > 0 && (
        <ul className="space-y-1 rounded border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900">
          {documentResult.warnings.map((warning, idx) => (
            <li key={`pdf-warn-${idx}`}>{warning}</li>
          ))}
        </ul>
      )}

      {conflicts.length > 0 && (
        <div
          role="status"
          className="space-y-1 rounded border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-950"
        >
          <p className="font-medium">Potential conflicts detected between manual text and PDF:</p>
          <ul className="list-disc space-y-0.5 pl-4">
            {conflicts.map((conflict) => (
              <li key={conflict.id}>
                <span className="font-medium">{conflict.label}:</span> {conflict.message}
              </li>
            ))}
          </ul>
          <p className="text-[10px] text-amber-800">
            Both sources are preserved separately so downstream analysis can flag items needing
            clarification.
          </p>
        </div>
      )}

      {pages.some((p) => p.hasText) && (
        <div className="border-t border-slate-100 pt-2">
          <Button
            size="sm"
            variant="ghost"
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded ? 'Hide extracted text' : `View extracted text (${pages.length} pages)`}
          </Button>

          {expanded && (
            <div className="mt-2 max-h-72 space-y-3 overflow-y-auto rounded border border-slate-200 bg-slate-50 p-3">
              {pages.map((page) => (
                <section key={page.pageNumber} className="space-y-1">
                  <h4 className="font-mono text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                    Page {page.pageNumber}
                  </h4>
                  {page.hasText ? (
                    <p className="whitespace-pre-wrap text-[11px] leading-5 text-slate-700">
                      {page.text}
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-400 italic">
                      No selectable text on this page.
                    </p>
                  )}
                </section>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
