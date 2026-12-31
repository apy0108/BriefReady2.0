import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/workspace', label: 'Project Workspace' },
  { to: '/architecture', label: 'Architecture' },
  { to: '/about', label: 'About' },
];

function desktopLinkClass({ isActive }) {
  return isActive
    ? 'text-slate-900 font-medium border-b-2 border-slate-900 pb-0.5'
    : 'text-slate-600 hover:text-slate-900 transition-colors pb-0.5';
}

function mobileLinkClass({ isActive }) {
  return isActive
    ? 'block rounded-md bg-slate-100 px-3 py-2 text-sm font-medium text-slate-900'
    : 'block rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900';
}

export function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-400 rounded"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 32 32"
                fill="none"
                className="h-6 w-6 shrink-0"
                aria-hidden="true"
              >
                <rect width="32" height="32" rx="6" fill="#0f172a" />
                <path
                  d="M9 10h10a3 3 0 0 1 0 6H9V10Zm0 6h11a3 3 0 0 1 0 6H9v-6Z"
                  stroke="#f8fafc"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
              <span>
                BriefReady <span className="font-normal text-slate-500">2.0</span>
              </span>
            </Link>
            <span className="hidden rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-block">
              Phase 2B
            </span>
          </div>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 text-sm md:flex"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={desktopLinkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 md:hidden"
          >
            {mobileMenuOpen ? 'Close' : 'Menu'}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav
            id="mobile-navigation"
            aria-label="Mobile navigation"
            className="border-t border-slate-100 bg-white px-4 py-2.5 md:hidden"
          >
            <ul className="space-y-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={mobileLinkClass}
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>BriefReady 2.0 — Frontend Workspace Foundation (Phase 2B)</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/workspace" className="hover:text-slate-900">
              Project Workspace
            </Link>
            <Link to="/architecture" className="hover:text-slate-900">
              Architecture
            </Link>
            <Link to="/about" className="hover:text-slate-900">
              About
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
