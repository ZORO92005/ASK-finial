import { ArrowLeft } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function NotFoundPage() {
  useDocumentMeta('404 — ASK Studios', 'Page not found.', '/404');
  const { transitionTo } = usePageTransition();

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-primary)] flex flex-col">
      <Navbar alwaysVisible />
      <main className="flex-1 px-6 md:px-14 pt-32 pb-24 flex items-center justify-center">
        <div className="max-w-lg w-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] rounded-[var(--radius-xl)] p-10 md:p-12 text-center space-y-6">
          <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[var(--ink-muted)]">
            404
          </div>
          <h1 className="ask-heading text-5xl sm:text-6xl leading-[0.96]">Page Not Found</h1>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => transitionTo('/')}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[var(--ink-primary)] text-[var(--bg-page)] rounded-[var(--radius-md)] font-mono-arch text-xs uppercase tracking-[0.14em] hover:opacity-85 transition-opacity cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => transitionTo('/projects')}
              className="px-6 py-3 border border-[var(--border-strong)] rounded-[var(--radius-md)] font-mono-arch text-xs uppercase tracking-[0.14em] hover:bg-[var(--ink-primary)] hover:text-[var(--bg-page)] transition-colors cursor-pointer"
            >
              Projects
            </button>
          </div>
        </div>
      </main>
      <Footer onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
    </div>
  );
}
