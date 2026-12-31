import { Link } from 'react-router-dom';

const PRODUCT_PILLARS = [
  {
    title: 'Clear requirements',
    description:
      'Separate confirmed scope from open questions before writing code or quoting a project.',
  },
  {
    title: 'System architecture',
    description:
      'Visualise system, component, database, data flow, and deployment diagrams in one workspace.',
  },
  {
    title: 'Actionable plans',
    description:
      'Compare technology choices and organise timelines, risks, and deliverables into a coherent brief.',
  },
];

export function HomePage() {
  return (
    <div className="py-6 sm:py-12">
      <section className="mx-auto max-w-3xl space-y-6 text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
          Turn unclear project requests into clear project plans.
        </h1>

        <p className="mx-auto max-w-xl text-base leading-7 text-slate-600">
          Structured requirement planning, system architecture diagrams, and practical technical
          decision-making for freelancers and small teams.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/workspace"
            className="inline-flex items-center justify-center rounded-md border border-slate-900 bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
          >
            Start Project Analysis
          </Link>
          <Link
            to="/architecture"
            className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
          >
            Explore Architecture
          </Link>
        </div>
      </section>

      <section
        aria-label="Product overview"
        className="mx-auto mt-16 max-w-5xl border-t border-slate-200 pt-10 sm:mt-24 sm:pt-12"
      >
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-10">
          {PRODUCT_PILLARS.map((pillar) => (
            <div key={pillar.title} className="space-y-2">
              <h2 className="text-sm font-semibold text-slate-900">{pillar.title}</h2>
              <p className="text-sm leading-6 text-slate-600">{pillar.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
