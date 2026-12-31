import { Link } from 'react-router-dom';

const PRINCIPLES = [
  {
    title: 'Built for clarity',
    description:
      'Turns vague client requests into structured briefs that separate confirmed facts from open questions.',
  },
  {
    title: 'Fast and focused',
    description:
      'Designed around minimal page load, clean layouts, and direct workflows with no unnecessary clutter.',
  },
  {
    title: 'Honest output',
    description:
      'Automated analysis stays unavailable until real AI integration is connected—never showing simulated results.',
  },
];

export function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-10 py-4">
      <header className="space-y-3 border-b border-slate-200 pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          About BriefReady
        </h1>
        <p className="text-sm leading-6 text-slate-600 sm:text-base">
          BriefReady helps freelance developers, designers, small teams, and agencies turn unclear
          project requests into clear, structured project plans.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-8 sm:grid-cols-3">
        {PRINCIPLES.map((item) => (
          <div key={item.title} className="space-y-1.5">
            <h2 className="text-sm font-semibold text-slate-900">{item.title}</h2>
            <p className="text-sm leading-6 text-slate-600">{item.description}</p>
          </div>
        ))}
      </section>

      <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-6">
        <Link
          to="/workspace"
          className="inline-flex items-center justify-center rounded-md border border-slate-900 bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Open Project Workspace
        </Link>
        <Link
          to="/architecture"
          className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          Explore Architecture
        </Link>
      </div>
    </div>
  );
}

export default AboutPage;
