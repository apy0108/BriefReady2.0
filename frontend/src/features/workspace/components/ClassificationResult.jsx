import { Badge } from '../../../components/ui/Badge.jsx';
import { Card, CardBody, CardHeader } from '../../../components/ui/Card.jsx';

function getConfidencePresentation(confidence) {
  const pct = Math.round(confidence * 100);
  if (confidence >= 0.75) {
    return { label: `${pct}% confidence`, tone: 'active' };
  }
  if (confidence >= 0.45) {
    return { label: `${pct}% confidence`, tone: 'warn' };
  }
  return { label: `${pct}% confidence (low)`, tone: 'error' };
}

export function ClassificationResult({ classification, projectName }) {
  if (!classification) return null;

  const confidenceBadge = getConfidencePresentation(classification.confidence);
  const platforms = Array.isArray(classification.platform) ? classification.platform : [];
  const evidence = Array.isArray(classification.evidence) ? classification.evidence : [];
  const uncertainties = Array.isArray(classification.uncertainties)
    ? classification.uncertainties
    : [];

  return (
    <section aria-labelledby="classification-heading">
      <Card>
        <CardHeader className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">
              Project Classification
            </p>
            <h2 id="classification-heading" className="text-lg font-semibold text-slate-900">
              {classification.primaryCategory}
              {classification.secondaryCategory && (
                <span className="font-normal text-slate-500">
                  {' '}
                  · {classification.secondaryCategory}
                </span>
              )}
            </h2>
            {projectName && <p className="text-xs text-slate-500">{projectName}</p>}
          </div>

          <Badge tone={confidenceBadge.tone}>{confidenceBadge.label}</Badge>
        </CardHeader>

        <CardBody className="space-y-5 p-6">
          <dl className="grid grid-cols-1 gap-4 border-b border-slate-100 pb-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-500">Project type</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {classification.projectType}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Platform</dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {platforms.map((item) => (
                  <Badge key={item} tone="neutral">
                    {item}
                  </Badge>
                ))}
              </dd>
            </div>
          </dl>

          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-medium text-slate-500">Summary</h3>
              <p className="mt-1 text-sm leading-6 text-slate-800">{classification.summary}</p>
            </div>

            <div>
              <h3 className="text-xs font-medium text-slate-500">Main purpose</h3>
              <p className="mt-1 text-sm leading-6 text-slate-800">{classification.mainPurpose}</p>
            </div>
          </div>

          {evidence.length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <h3 className="text-xs font-medium text-slate-500">Evidence from description</h3>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
                {evidence.map((item, idx) => (
                  <li key={`${idx}-${item.slice(0, 24)}`}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {uncertainties.length > 0 && (
            <div className="rounded-md border border-amber-200 bg-amber-50/70 px-4 py-3">
              <h3 className="text-xs font-semibold text-amber-900">
                Uncertainties / insufficient information
              </h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-5 text-amber-900">
                {uncertainties.map((item, idx) => (
                  <li key={`${idx}-${item.slice(0, 24)}`}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </CardBody>
      </Card>
    </section>
  );
}
