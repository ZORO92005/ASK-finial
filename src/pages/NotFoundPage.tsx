import { ArrowLeft, Compass } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function NotFoundPage() {
  useDocumentMeta(
    'Page Not Found (404) — ASK Architectural Studio',
    'The requested page could not be found on ASK Architectural Studio.',
    '/404'
  );
  const { transitionTo } = usePageTransition();

  return (
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421] flex flex-col">
      <Navbar alwaysVisible />
      <main className="flex-1 border-x-[12px] md:border-x-[18px] border-[#242421] px-6 md:px-14 pt-36 pb-24 flex items-center justify-center">
        <div className="max-w-xl w-full border border-[#242421]/20 bg-[#EAE6DD]/40 p-8 md:p-12 text-center space-y-6">
          <div className="inline-flex items-center gap-2 font-mono-arch text-xs uppercase tracking-[0.2em] text-[#A78BFA]">
            <Compass className="w-4 h-4" />
            <span>Error 404 · Route Not Found</span>
          </div>
          <h1 className="font-display text-5xl sm:text-6xl leading-[0.98]">
            Space Not Mapped
          </h1>
          <p className="text-sm md:text-base text-[#77746E] leading-relaxed">
            This page does not exist or may have been moved. Return to the studio home or explore our selected architectural projects, 3D models, and walkthroughs.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => transitionTo('/')}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#242421] text-[#F4F2ED] font-mono-arch text-xs uppercase tracking-[0.14em] hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return Home</span>
            </button>
            <button
              type="button"
              onClick={() => transitionTo('/projects')}
              className="px-6 py-3 border border-[#242421]/30 font-mono-arch text-xs uppercase tracking-[0.14em] hover:border-[#A78BFA] transition-colors cursor-pointer"
            >
              View Projects
            </button>
          </div>
        </div>
      </main>
      <Footer onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
    </div>
  );
}
