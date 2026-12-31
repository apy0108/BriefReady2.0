import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useBackendHealth } from '../hooks/useBackendHealth.js';

const STATUS_LABEL = {
  idle: 'Pending',
  loading: 'Checking',
  ok: 'Operational',
  error: 'Unavailable',
};

const UPCOMING_MILESTONES = [
  {
    phase: 'Phase 2',
    title: 'Architecture diagram generation (Mermaid.js)',
    to: '/architecture',
    statusLabel: 'Active',
  },
  { phase: 'Phase 3', title: 'Gemini API integration and project classification' },
  { phase: 'Phase 4–6', title: 'Requirements, ambiguity detection, scope, and questions' },
  { phase: 'Phase 7', title: 'Standard and advanced technology stack comparison' },
  { phase: 'Phase 8–10', title: 'Timeline, roadmap, risks, complexity, and budget' },
  { phase: 'Phase 11–14', title: 'PDF input, orchestration, reports, and deployment' },
];

export function HomePage() {
  const health = useBackendHealth();

  return (
    <div className="space-y-8">
      <section className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
          Foundation Shell
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Turn vague client requests into structured project briefs.
        </h1>
        <p className="text-sm leading-6 text-slate-600 sm:text-base">
          BriefReady 2.0 is built for freelance developers, designers, small teams, and agencies.
          This Phase 1 shell establishes the frontend, Cloudflare Workers backend, API contract
          conventions, and latency-first foundation before AI analysis modules are added.
        </p>
      </section>

      <section
        aria-labelledby="system-status-heading"
        className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <h2 id="system-status-heading" className="text-sm font-semibold text-slate-900">
              Backend Health Check
            </h2>
            <StatusBadge tone={health.status} label={STATUS_LABEL[health.status]} />
          </div>
          <button
            type="button"
            onClick={health.checkHealth}
            disabled={health.status === 'loading'}
            className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {health.status === 'loading' ? 'Checking…' : 'Recheck /api/health'}
          </button>
        </div>

        {health.status === 'ok' && health.data && (
          <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-slate-500">Service</dt>
              <dd className="mt-0.5 font-mono text-xs text-slate-900">{health.data.service}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Environment</dt>
              <dd className="mt-0.5 font-mono text-xs text-slate-900">{health.data.environment}</dd>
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
          <div className="mt-4 rounded border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            <span className="font-mono font-semibold">{health.error.code}</span>
            {': '}
            {health.error.message}
            <p className="mt-1 text-rose-700">
              Ensure the local Cloudflare Worker is running via{' '}
              <code className="font-mono">npm run dev:backend</code> (port 8787).
            </p>
          </div>
        )}

        {(health.status === 'idle' || health.status === 'loading') && !health.data && (
          <p className="mt-4 text-xs text-slate-500">Contacting GET /api/health…</p>
        )}
      </section>

      <section
        aria-labelledby="roadmap-heading"
        className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
      >
        <h2 id="roadmap-heading" className="text-sm font-semibold text-slate-900">
          Planned Delivery Sequence
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Phase 2 adds the client-side Mermaid architecture workspace. Phases 3–14 remain planned.
        </p>
        <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
          {UPCOMING_MILESTONES.map((item) => (
            <li
              key={item.phase}
              className="flex flex-col gap-0.5 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
                <span className="w-28 shrink-0 font-mono text-xs font-medium text-slate-500">
                  {item.phase}
                </span>
                <span className="text-slate-700">{item.title}</span>
              </div>
              {item.to && (
                <Link
                  to={item.to}
                  className="text-xs font-medium text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900"
                >
                  Open workspace
                </Link>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
