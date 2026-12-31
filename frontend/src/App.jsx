import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { LoadingState } from './components/ui/LoadingState.jsx';
import { ClassificationProvider } from './features/workspace/context/ClassificationContext.jsx';
import { AppLayout } from './layouts/AppLayout.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

// Lazy-load secondary routes so Mermaid.js and workspace code stay out of the initial bundle.
const WorkspacePage = lazy(() => import('./pages/WorkspacePage.jsx'));
const ClassificationPage = lazy(() => import('./pages/ClassificationPage.jsx'));
const RequirementsPage = lazy(() => import('./pages/RequirementsPage.jsx'));
const AmbiguitiesPage = lazy(() => import('./pages/AmbiguitiesPage.jsx'));
const ScopePage = lazy(() => import('./pages/ScopePage.jsx'));
const TechnologyPage = lazy(() => import('./pages/TechnologyPage.jsx'));
const ArchitecturePage = lazy(() => import('./pages/ArchitecturePage.jsx'));
const AboutPage = lazy(() => import('./pages/AboutPage.jsx'));

function RouteLoadingFallback({ label }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-6">
      <LoadingState label={label} />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ClassificationProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route
              path="workspace"
              element={
                <Suspense fallback={<RouteLoadingFallback label="Loading project workspace…" />}>
                  <WorkspacePage />
                </Suspense>
              }
            />
            <Route
              path="workspace/classification"
              element={
                <Suspense
                  fallback={<RouteLoadingFallback label="Loading classification report…" />}
                >
                  <ClassificationPage />
                </Suspense>
              }
            />
            <Route
              path="workspace/requirements"
              element={
                <Suspense fallback={<RouteLoadingFallback label="Loading requirement analysis…" />}>
                  <RequirementsPage />
                </Suspense>
              }
            />
            <Route
              path="workspace/ambiguities"
              element={
                <Suspense fallback={<RouteLoadingFallback label="Loading ambiguity analysis…" />}>
                  <AmbiguitiesPage />
                </Suspense>
              }
            />
            <Route
              path="workspace/scope"
              element={
                <Suspense
                  fallback={<RouteLoadingFallback label="Loading scope and deliverables…" />}
                >
                  <ScopePage />
                </Suspense>
              }
            />
            <Route
              path="workspace/technology"
              element={
                <Suspense
                  fallback={<RouteLoadingFallback label="Loading technology recommendations…" />}
                >
                  <TechnologyPage />
                </Suspense>
              }
            />
            <Route
              path="architecture"
              element={
                <Suspense
                  fallback={<RouteLoadingFallback label="Loading architecture workspace…" />}
                >
                  <ArchitecturePage />
                </Suspense>
              }
            />
            <Route
              path="about"
              element={
                <Suspense fallback={<RouteLoadingFallback label="Loading page…" />}>
                  <AboutPage />
                </Suspense>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ClassificationProvider>
    </BrowserRouter>
  );
}

export default App;
