import { Link } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { CollapsibleSection } from '../../../components/ui/CollapsibleSection.jsx';

const SECTIONS = [
  { key: 'functional', title: 'Functional Requirements', detailed: true, defaultOpen: true },
  { key: 'nonFunctional', title: 'Non-Functional Requirements', detailed: true, defaultOpen: true },
  { key: 'userRoles', title: 'User Roles', detailed: false, defaultOpen: true },
  { key: 'businessObjectives', title: 'Business Objectives', detailed: false, defaultOpen: true },
  {
    key: 'platformRequirements',
    title: 'Platform Requirements',
    detailed: false,
    defaultOpen: false,
  },
  { key: 'dataRequirements', title: 'Data Requirements', detailed: false, defaultOpen: false },
  {
    key: 'integrationRequirements',
    title: 'Integration Requirements',
    detailed: false,
    defaultOpen: false,
  },
];

function getPriorityTone(priority) {
  if (priority === 'High') return 'error';
  if (priority === 'Medium') return 'warn';
  return 'neutral';
}

function formatEvidenceLabel(level) {
  return level === 'explicit' ? 'Explicit' : 'Directly implied';
}

function RequirementItem({ item, detailed }) {
  return (
    <li className="space-y-2 py-4 first:pt-1 last:pb-1">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-medium text-slate-500">{item.id}</span>
            <h4 className="text-sm font-semibold text-slate-900">{item.title}</h4>
          </div>
          {detailed && item.category && <p className="text-xs text-slate-500">{item.category}</p>}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {detailed && item.priority && (
            <Badge tone={getPriorityTone(item.priority)}>{item.priority}</Badge>
          )}
          <Badge tone={item.evidenceLevel === 'explicit' ? 'active' : 'planned'}>
            {formatEvidenceLabel(item.evidenceLevel)}
          </Badge>
        </div>
      </div>

      <p className="text-sm leading-6 text-slate-700">{item.description}</p>

      {item.sourceText && (
        <p className="border-l-2 border-slate-200 pl-3 text-xs leading-5 text-slate-500">
          “{item.sourceText}”
        </p>
      )}
    </li>
  );
}

export function RequirementsReport({ projectOverview, requirements }) {
  if (!projectOverview || !requirements) return null;

  return (
    <article className="mx-auto max-w-4xl space-y-8">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
            Requirement Analysis
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            {projectOverview.projectName || 'Untitled Project'}
          </h1>
        </div>

        <Link
          to="/workspace/classification"
          className="inline-flex shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
        >
          ← Back to Classification
        </Link>
      </header>

      {/* Project Overview */}
      <section aria-labelledby="requirements-overview-heading">
        <h2 id="requirements-overview-heading" className="sr-only">
          Project Overview
        </h2>
        <dl className="grid grid-cols-1 gap-x-8 gap-y-4 rounded-lg border border-slate-200 bg-white p-6 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-500">Category</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {projectOverview.projectCategory}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Project type</dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">
              {projectOverview.projectType}
            </dd>
          </div>
          <div className="sm:col-span-3 border-t border-slate-100 pt-4">
            <dt className="text-xs text-slate-500">Summary</dt>
            <dd className="mt-1 text-sm leading-6 text-slate-800">{projectOverview.summary}</dd>
          </div>
        </dl>
      </section>

      {/* Requirement Sections */}
      <div className="space-y-3">
        {SECTIONS.map((section) => {
          const items = Array.isArray(requirements[section.key]) ? requirements[section.key] : [];
          return (
            <CollapsibleSection
              key={section.key}
              title={section.title}
              meta={`${items.length} ${items.length === 1 ? 'item' : 'items'}`}
              defaultOpen={section.defaultOpen || items.length > 0}
            >
              {items.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No explicitly identified requirements in this category.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <RequirementItem key={item.id} item={item} detailed={section.detailed} />
                  ))}
                </ul>
              )}
            </CollapsibleSection>
          );
        })}
      </div>

      {/* Navigation Footer */}
      <footer className="flex flex-col gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Link
          to="/workspace/classification"
          className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
        >
          Back to Classification
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge tone="planned">Coming in Phase 5</Badge>
          <Button type="button" variant="primary" disabled aria-disabled="true">
            Continue to Ambiguity Analysis
          </Button>
        </div>
      </footer>
    </article>
  );
}
