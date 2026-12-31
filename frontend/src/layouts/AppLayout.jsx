import { Link, NavLink, Outlet } from 'react-router-dom';

function navLinkClass({ isActive }) {
  return isActive
    ? 'text-slate-900 font-medium border-b-2 border-slate-900 pb-0.5'
    : 'text-slate-600 hover:text-slate-900 transition-colors pb-0.5';
}

export function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/" className="text-base font-semibold tracking-tight text-slate-900">
              BriefReady <span className="font-normal text-slate-500">2.0</span>
            </Link>
            <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
              Phase 2
            </span>
          </div>

          <nav aria-label="Primary navigation" className="flex items-center gap-5 text-sm">
            <NavLink to="/" end className={navLinkClass}>
              Overview
            </NavLink>
            <NavLink to="/architecture" className={navLinkClass}>
              Architecture
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>BriefReady 2.0 — Architecture Diagram Workspace (Phase 2)</span>
          <span>No AI analysis endpoints are active yet (Gemini integrates in Phase 3+).</span>
        </div>
      </footer>
    </div>
  );
}
