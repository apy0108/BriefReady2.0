import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

// Lazy-load the Architecture workspace so Mermaid.js stays out of the initial bundle.
const ArchitecturePage = lazy(() => import('./pages/ArchitecturePage.jsx'));

function RouteLoadingFallback() {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-6 text-xs text-slate-600">
      Loading architecture workspace…
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route
            path="architecture"
            element={
              <Suspense fallback={<RouteLoadingFallback />}>
                <ArchitecturePage />
              </Suspense>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
