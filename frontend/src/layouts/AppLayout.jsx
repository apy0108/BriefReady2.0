import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { GlobalReportActions } from '../features/report/components/GlobalReportActions.jsx';
import { useClassificationSession } from '../features/workspace/context/ClassificationContext.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/workspace', label: 'Project Workspace' },
  { to: '/architecture', label: 'Architecture' },
];

function desktopLinkClass({ isActive }) {
  return isActive
    ? 'inline-flex h-14 items-center border-b-2 border-slate-900 text-sm font-medium text-slate-900'
    : 'inline-flex h-14 items-center border-b-2 border-transparent text-sm text-slate-600 transition-colors hover:text-slate-900';
}

function mobileLinkClass({ isActive }) {
  return isActive
    ? 'block rounded-md bg-slate-100 px-3 py-2 text-sm font-medium text-slate-900'
    : 'block rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900';
}

export function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const { sessionResult } = useClassificationSession();
  const lastWorkspaceRouteRef = useRef('/workspace/classification');

  const hasActiveProject = Boolean(
    sessionResult?.classification || sessionResult?.projectDescription
  );
  const isWorkspaceRoute =
    location.pathname.startsWith('/workspace') || location.pathname.startsWith('/architecture');

  useEffect(() => {
    if (location.pathname.startsWith('/workspace/')) {
      lastWorkspaceRouteRef.current = location.pathname;
    }
  }, [location.pathname]);

  const workspaceTarget = hasActiveProject ? lastWorkspaceRouteRef.current : '/workspace';
  const navItems = NAV_ITEMS.map((item) =>
    item.label === 'Project Workspace' ? { ...item, to: workspaceTarget } : item
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="inline-flex items-center gap-2.5 rounded text-[15px] font-semibold tracking-tight text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-400"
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
            <span>BriefReady</span>
          </Link>

          <div className="flex items-center gap-3 lg:gap-4">
            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-5 md:flex lg:gap-7"
            >
              {navItems.map((item) => (
                <NavLink key={item.label} to={item.to} end={item.end} className={desktopLinkClass}>
                  {item.label}
                </NavLink>
              ))}
            </nav>

            {isWorkspaceRoute && (
              <div className="hidden md:flex md:items-center md:border-l md:border-slate-200 md:pl-3 lg:pl-4">
                <GlobalReportActions />
              </div>
            )}
          </div>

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
              {navItems.map((item) => (
                <li key={item.label}>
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
              <li>
                <NavLink
                  to="/about"
                  onClick={() => setMobileMenuOpen(false)}
                  className={mobileLinkClass}
                >
                  About
                </NavLink>
              </li>
            </ul>
          </nav>
        )}
        {isWorkspaceRoute && (
          <div className="flex justify-end border-t border-slate-100 bg-slate-50/90 px-4 py-2 md:hidden print:hidden">
            <GlobalReportActions />
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>BriefReady</span>
          <div className="flex flex-wrap items-center gap-5">
            <Link to={workspaceTarget} className="hover:text-slate-900">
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
