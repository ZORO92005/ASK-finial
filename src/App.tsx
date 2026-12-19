import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { LogoIntro } from './components/LogoIntro';
import { PageTransitionProvider } from './components/PageTransition';
import { ThemeProvider } from './components/ThemeProvider';
import { SmartCursor } from './components/interactive/SmartCursor';
import { HomePage } from './pages/HomePage';
import { StudioPage } from './pages/StudioPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { AskProjectDetailPage } from './pages/AskProjectDetailPage';
import { ServicesPage } from './pages/ServicesPage';
import { ContactPage } from './pages/ContactPage';
import { ScrollTrigger } from './lib/gsap';
import './lib/gsapEffects';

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

export function App() {
  const [introComplete, setIntroComplete] = useState(false);

  return (
    <ThemeProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <PageTransitionProvider>
          <SmartCursor />
          <ScrollToTopOnRoute />
          <LogoIntro onComplete={() => setIntroComplete(true)} />
          <Routes>
            <Route path="/" element={<HomePage introComplete={introComplete} />} />
            <Route path="/studio" element={<StudioPage />} />
            <Route path="/about" element={<StudioPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/work" element={<ProjectsPage />} />
            <Route path="/projects/:slug" element={<AskProjectDetailPage />} />
            <Route path="/work/:slug" element={<AskProjectDetailPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/architecture" element={<ServicesPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="*" element={<HomePage introComplete={introComplete} />} />
          </Routes>
        </PageTransitionProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
