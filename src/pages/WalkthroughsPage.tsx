import { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SplitLines } from '../components/motion/SplitLines';
import { HairlineRule } from '../components/motion/HairlineRule';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { sanitizeUrl } from '../lib/security';
import { fetchJsonWithStaticFallback } from '../lib/mediaStorage';
import { WalkthroughProject } from '../types/walkthrough';

export function WalkthroughsPage() {
  useDocumentMeta('Walkthroughs — ASK Studios', 'Architectural walkthroughs.', '/walkthrough');

  const { transitionTo } = usePageTransition();
  const [items, setItems] = useState<WalkthroughProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');

  useEffect(() => {
    let cancelled = false;
    fetchJsonWithStaticFallback<{ walkthroughs?: WalkthroughProject[] }>('/api/walkthroughs', 'walkthroughs.json')
      .then(({ data }) => {
        const list = Array.isArray(data?.walkthroughs)
          ? data.walkthroughs.filter((w) => w.status === 'published')
          : [];
        if (!cancelled) {
          setItems(list);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(items.map((w) => w.category).filter(Boolean)))],
    [items]
  );
  const filtered = useMemo(
    () => (category === 'All' ? items : items.filter((w) => w.category === category)),
    [items, category]
  );

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-primary)]">
      <Navbar alwaysVisible />
      <main className="pt-28 md:pt-32 pb-24">
        <section className="px-5 sm:px-8 md:px-14 max-w-7xl mx-auto space-y-6">
          <SplitLines
            lines={['Walkthroughs']}
            as="h1"
            triggerOnScroll={false}
            className="ask-heading text-5xl sm:text-7xl leading-[0.94]"
          />
          <HairlineRule />

          {categories.length > 1 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-4 py-2 rounded-[var(--radius-md)] font-mono-arch text-[11px] uppercase border cursor-pointer transition-colors ${
                    category === cat
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-page)] border-[var(--ink-primary)]'
                      : 'border-[var(--border-subtle)] hover:border-[var(--ink-primary)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="py-20 font-mono-arch text-xs uppercase tracking-[0.2em] text-[var(--ink-muted)]">
              Loading...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-20 border border-[var(--border-subtle)] rounded-[var(--radius-xl)] p-10 text-center">
              <div className="ask-heading text-3xl">No Published Walkthroughs</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
              {filtered.map((wt) => {
                const cover = sanitizeUrl(wt.coverImage || wt.thumbnail || wt.mainVideo.posterUrl, { allowRelative: true });
                return (
                  <article
                    key={wt.id}
                    className="group border border-[var(--border-subtle)] bg-[var(--bg-surface)] rounded-[var(--radius-xl)] hover:border-[var(--ink-primary)] transition-colors overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => transitionTo(`/walkthrough/${wt.slug}`)}
                      className="text-left flex-1 flex flex-col cursor-pointer"
                    >
                      <div className="relative aspect-[16/9] w-full overflow-hidden bg-black">
                        {cover && (
                          <img
                            src={cover}
                            alt={wt.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        )}
                      </div>
                      <div className="p-6 flex items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="font-mono-arch text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                            {wt.category} · {wt.chapters.length} Chapters · {wt.scenes.length} Scenes
                          </div>
                          <h2 className="ask-heading text-2xl sm:text-3xl leading-tight">
                            {wt.title}
                          </h2>
                        </div>
                        <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform shrink-0" />
                      </div>
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
      <Footer onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
    </div>
  );
}
