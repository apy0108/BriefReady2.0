import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { LoadingState } from '../components/ui/LoadingState.jsx';
import { useBackendHealth } from '../hooks/useBackendHealth.js';

const HEALTH_LABEL = {
  idle: 'Pending',
  loading: 'Checking',
  ok: 'Operational',
  error: 'Unavailable',
};

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Provide project information',
    description:
      'Enter a project description and metadata in the workspace. Local PDF selection is validated now; text extraction arrives in Phase 11.',
    status: 'Active',
  },
  {
    step: '02',
    title: 'Analyse project requirements',
    description:
      'Extract confirmed, unclear, and missing requirements grounded strictly in the client brief using the Gemini API.',
    status: 'Phase 3–5',
  },
  {
    step: '03',
    title: 'Review recommendations',
    description:
      'Compare 2–3 suitable technology stacks, inspect Mermaid system diagrams, and review client clarification questions.',
    status: 'Phase 2 & 6–7',
  },
  {
    step: '04',
    title: 'Generate a project plan',
    description:
      'Compile realistic timeline estimates, a phased roadmap, risk register, budget range, and an editable project report.',
    status: 'Phase 8–13',
  },
];

const FEATURE_CAPABILITIES = [
  {
    title: 'Requirement Analysis',
    description:
      'Separate confirmed requirements from unclear assumptions, detect ambiguities, and highlight missing information.',
    badge: 'Planned · Phase 4–5',
    tone: 'planned',
  },
  {
    title: 'Architecture Generation',
    description:
      'Edit, validate, sanitize, zoom, pan, and export System, Component, ER, Data Flow, and Deployment diagrams with Mermaid.js.',
    badge: 'Active · Manual Workspace',
    tone: 'active',
    to: '/architecture',
  },
  {
    title: 'Technology Stack Comparison',
    description:
      'Evaluate 2–3 stack options with both concise standard matrices and detailed advanced trade-off scoring.',
    badge: 'Planned · Phase 7',
    tone: 'planned',
  },
  {
    title: 'Timeline Estimation',
    description:
      'Produce realistic time ranges and effort breakdowns grounded in project scope rather than optimistic guesses.',
    badge: 'Planned · Phase 8',
    tone: 'planned',
  },
  {
    title: 'Development Roadmap',
    description:
      'Organise deliverables into logical implementation phases with clear milestones and dependencies.',
    badge: 'Planned · Phase 9',
    tone: 'planned',
  },
  {
    title: 'Risk Analysis',
    description:
      'Identify technical and project risks alongside complexity, feasibility scores, and budget ranges.',
    badge: 'Planned · Phase 10',
    tone: 'planned',
  },
];

export function HomePage() {
  const health = useBackendHealth();

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="max-w-3xl space-y-5 pt-2 sm:pt-4">
        <Badge tone="neutral">Phase 2B · Frontend Workspace Foundation</Badge>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl sm:leading-tight">
          Turn Unclear Project Requests Into Clear Project Plans.
        </h1>
        <p className="text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
          Analyse project requirements, identify missing information, compare technology solutions
          and create actionable project plans.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            to="/workspace"
            className="inline-flex items-center justify-center rounded-md border border-slate-900 bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-1"
          >
            Start Project Analysis
          </Link>
          <Link
            to="/architecture"
            className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-1"
          >
            Explore Architecture Workspace
          </Link>
        </div>

        <p className="text-xs text-slate-500">
          AI project analysis is scheduled for Phase 3+ (no mocked AI outputs). The manual
          Mermaid.js Architecture Workspace and project input validation are active now.
        </p>
      </section>

      {/* How It Works */}
      <section aria-labelledby="how-it-works-heading" className="space-y-4">
        <div className="space-y-1">
          <h2 id="how-it-works-heading" className="text-lg font-semibold text-slate-900">
            How It Works
          </h2>
          <p className="text-xs text-slate-500 sm:text-sm">
            Intended end-to-end workflow showing which pieces are active today versus scheduled for
            upcoming phases.
          </p>
        </div>

        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <li key={item.step}>
              <Card className="h-full">
                <CardBody className="flex h-full flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      {item.step}
                    </span>
                    <Badge tone={item.status === 'Active' ? 'active' : 'planned'}>
                      {item.status}
                    </Badge>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                  <p className="text-xs leading-5 text-slate-600">{item.description}</p>
                </CardBody>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* Feature Overview */}
      <section aria-labelledby="features-heading" className="space-y-4">
        <div className="space-y-1">
          <h2 id="features-heading" className="text-lg font-semibold text-slate-900">
            Feature Overview
          </h2>
          <p className="text-xs text-slate-500 sm:text-sm">
            Planned platform capabilities built progressively across phases. Only completed modules
            are interactive.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURE_CAPABILITIES.map((feature) => (
            <Card key={feature.title} className="flex h-full flex-col">
              <CardBody className="flex h-full flex-col gap-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{feature.title}</h3>
                </div>
                <p className="flex-1 text-xs leading-5 text-slate-600">{feature.description}</p>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <Badge tone={feature.tone}>{feature.badge}</Badge>
                  {feature.to && (
                    <Link
                      to={feature.to}
                      className="text-xs font-medium text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900"
                    >
                      Open
                    </Link>
                  )}
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      </section>

      {/* System Status (Phase 1 regression preserved) */}
      <section aria-labelledby="system-status-heading">
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 id="system-status-heading" className="text-sm font-semibold text-slate-900">
                Backend Health Check
              </h2>
              <StatusBadge tone={health.status} label={HEALTH_LABEL[health.status]} />
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={health.checkHealth}
              disabled={health.status === 'loading'}
            >
              {health.status === 'loading' ? 'Checking…' : 'Recheck /api/health'}
            </Button>
          </CardHeader>

          <CardBody>
            {health.status === 'ok' && health.data && (
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="text-xs text-slate-500">Service</dt>
                  <dd className="mt-0.5 font-mono text-xs text-slate-900">{health.data.service}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Environment</dt>
                  <dd className="mt-0.5 font-mono text-xs text-slate-900">
                    {health.data.environment}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Version</dt>
                  <dd className="mt-0.5 font-mono text-xs text-slate-900">{health.data.version}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Round-Trip Latency</dt>
                  <dd className="mt-0.5 font-mono text-xs text-slate-900">
                    {health.clientDurationMs} ms
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">AI Key Configured</dt>
                  <dd className="mt-0.5 font-mono text-xs text-slate-900">
                    {health.data.config?.aiConfigured ? 'yes' : 'no'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">AI Model Configured</dt>
                  <dd className="mt-0.5 font-mono text-xs text-slate-900">
                    {health.data.config?.aiModelConfigured ? 'yes' : 'no'}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Request ID</dt>
                  <dd className="mt-0.5 break-all font-mono text-xs text-slate-900">
                    {health.meta?.requestId || '—'}
                  </dd>
                </div>
              </dl>
            )}

            {health.status === 'error' && health.error && (
              <ErrorState
                code={health.error.code}
                message={health.error.message}
                guidance="Ensure the local Cloudflare Worker is running via npm run dev:backend (port 8787)."
                actionLabel="Retry health check"
                onAction={health.checkHealth}
              />
            )}

            {(health.status === 'idle' || health.status === 'loading') && !health.data && (
              <LoadingState label="Contacting GET /api/health…" />
            )}
          </CardBody>
        </Card>
      </section>
    </div>
  );
}
