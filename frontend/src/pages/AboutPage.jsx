import { Link } from 'react-router-dom';
import { Badge } from '../components/ui/Badge.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';

const PRINCIPLES = [
  {
    title: 'Performance first',
    description:
      'Lazy-loaded routes, dynamic Mermaid.js loading, lightweight state, and a zero-dependency Cloudflare Workers backend keep latency low.',
  },
  {
    title: 'No mocked AI',
    description:
      'Analysis actions stay transparently disabled until real Google Gemini API integration arrives in Phase 3. No fabricated outputs are shown.',
  },
  {
    title: 'Accuracy & traceability',
    description:
      'Planned AI modules will ground requirements strictly in user-provided input and validate structured outputs against JSON Schemas.',
  },
  {
    title: 'Security by default',
    description:
      'API keys remain server-side in Cloudflare secrets, and Mermaid diagrams render under strict security with DOM-based SVG sanitization.',
  },
];

const PHASES = [
  { phase: 'Phase 1', label: 'Foundation, Cloudflare Workers API, health check', status: 'Active' },
  {
    phase: 'Phase 2A',
    label: 'Mermaid.js Architecture Diagram Workspace (render, edit, export)',
    status: 'Active',
  },
  {
    phase: 'Phase 2B',
    label: 'Homepage, Project Workspace input UI, reusable components & routing',
    status: 'Active',
  },
  {
    phase: 'Phase 3–10',
    label: 'Gemini integration, requirements, stack comparison, timeline, roadmap & risk',
    status: 'Planned',
  },
  {
    phase: 'Phase 11–14',
    label: 'PDF extraction, one-click orchestration, report export & deployment',
    status: 'Planned',
  },
];

export function AboutPage() {
  return (
    <div className="space-y-8">
      <header className="max-w-3xl space-y-2 border-b border-slate-200 pb-5">
        <Badge tone="neutral">About BriefReady 2.0</Badge>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Structured project planning for independent builders and small teams.
        </h1>
        <p className="text-sm leading-6 text-slate-600">
          BriefReady 2.0 is built for freelance developers, freelance designers, small development
          teams, small digital agencies, and independent consultants who need to turn vague client
          requests into clear, actionable project briefs.
        </p>
      </header>

      <section aria-labelledby="principles-heading" className="space-y-4">
        <h2 id="principles-heading" className="text-sm font-semibold text-slate-900">
          Engineering Principles
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {PRINCIPLES.map((item) => (
            <Card key={item.title}>
              <CardBody className="space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                <p className="text-xs leading-5 text-slate-600">{item.description}</p>
              </CardBody>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="delivery-status-heading">
        <Card>
          <CardHeader>
            <h2 id="delivery-status-heading" className="text-sm font-semibold text-slate-900">
              Current Delivery Status
            </h2>
          </CardHeader>
          <CardBody>
            <ul className="divide-y divide-slate-100 text-sm">
              {PHASES.map((item) => (
                <li
                  key={item.phase}
                  className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
                    <span className="w-24 shrink-0 font-mono text-xs font-medium text-slate-500">
                      {item.phase}
                    </span>
                    <span className="text-xs text-slate-700 sm:text-sm">{item.label}</span>
                  </div>
                  <Badge tone={item.status === 'Active' ? 'active' : 'planned'}>
                    {item.status}
                  </Badge>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link
          to="/workspace"
          className="inline-flex items-center justify-center rounded-md border border-slate-900 bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Go to Project Workspace
        </Link>
        <Link
          to="/architecture"
          className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          Explore Architecture Workspace
        </Link>
      </div>
    </div>
  );
}

export default AboutPage;
