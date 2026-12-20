import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { LogoIntro } from './components/LogoIntro';
import { PageTransitionProvider } from './components/PageTransition';
import { ThemeProvider } from './components/ThemeProvider';
import { ProjectStoreProvider } from './data/projectStore';
import { CmsStoreProvider, useCms } from './data/cmsStore';
import { SmartCursor } from './components/interactive/SmartCursor';
import { HomePage } from './pages/HomePage';
import { StudioPage } from './pages/StudioPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { AskProjectDetailPage } from './pages/AskProjectDetailPage';
import { ServicesPage } from './pages/ServicesPage';
import { ContactPage } from './pages/ContactPage';
import { ScrollTrigger } from './lib/gsap';
import './lib/gsapEffects';

const LocationsPage = lazy(() =>
  import('./pages/LocationsPage').then((m) => ({ default: m.LocationsPage }))
);
const ModelsPage = lazy(() =>
  import('./pages/ModelsPage').then((m) => ({ default: m.ModelsPage }))
);
const BlueprintsPage = lazy(() =>
  import('./pages/BlueprintsPage').then((m) => ({ default: m.BlueprintsPage }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);

function RouteFallback() {
  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421] flex items-center justify-center font-mono-arch text-xs uppercase tracking-[0.2em]">
      Loading Architectural View...
    </div>
  );
}

function ScrollToTopOnRoute() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const id = setTimeout(() => ScrollTrigger.refresh(), 140);
    return () => clearTimeout(id);
  }, [pathname]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const handleViewportChange = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        ScrollTrigger.refresh();
      }, 180);
    };
    window.addEventListener('resize', handleViewportChange, { passive: true });
    window.addEventListener('orientationchange', handleViewportChange);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('orientationchange', handleViewportChange);
    };
  }, []);

  return null;
}

function PreviewModeBanner() {
  const { previewMode, setPreviewMode } = useCms();
  const { pathname } = useLocation();
  if (!previewMode || pathname.startsWith('/admin')) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[80] bg-[#A78BFA] text-[#0D0A16] px-4 py-2.5 shadow-2xl border border-[#0D0A16]/30 flex items-center gap-3 font-mono-arch text-[11px] uppercase tracking-[0.12em]">
      <span>Draft Preview Active</span>
      <button
        type="button"
        onClick={() => setPreviewMode(false)}
        className="px-2 py-1 bg-[#0D0A16] text-[#F4F2ED] cursor-pointer"
      >
        Exit Preview
      </button>
    </div>
  );
}

export function App() {
  const [introComplete, setIntroComplete] = useState(false);

  return (
    <ThemeProvider>
      <CmsStoreProvider>
        <ProjectStoreProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <PageTransitionProvider>
              <SmartCursor />
              <ScrollToTopOnRoute />
              <LogoIntro onComplete={() => setIntroComplete(true)} />
              <PreviewModeBanner />
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route path="/" element={<HomePage introComplete={introComplete} />} />
                  <Route path="/studio" element={<StudioPage />} />
                  <Route path="/about" element={<StudioPage />} />
                  <Route path="/projects" element={<ProjectsPage />} />
                  <Route path="/work" element={<ProjectsPage />} />
                  <Route path="/projects/:slug" element={<AskProjectDetailPage />} />
                  <Route path="/work/:slug" element={<AskProjectDetailPage />} />
                  <Route path="/locations" element={<LocationsPage />} />
                  <Route path="/models" element={<ModelsPage />} />
                  <Route path="/blueprints" element={<BlueprintsPage />} />
                  <Route path="/admin" element={<AdminPage />} />
                  <Route path="/services" element={<ServicesPage />} />
                  <Route path="/architecture" element={<ServicesPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="*" element={<HomePage introComplete={introComplete} />} />
                </Routes>
              </Suspense>
            </PageTransitionProvider>
          </BrowserRouter>
        </ProjectStoreProvider>
      </CmsStoreProvider>
    </ThemeProvider>
  );
}

export default App;
