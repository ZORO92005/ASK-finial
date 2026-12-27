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
import { VirtualTour } from '../types/virtualTour';

export function VirtualToursPage() {
  useDocumentMeta('Virtual Tours — ASK Studios', '360° virtual tours.', '/virtual-tour');

  const { transitionTo } = usePageTransition();
  const [tours, setTours] = useState<VirtualTour[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');

  useEffect(() => {
    let cancelled = false;
    fetchJsonWithStaticFallback<{ tours?: VirtualTour[] }>('/api/virtual-tours', 'virtual-tours.json')
      .then(({ data }) => {
        const list = Array.isArray(data?.tours) ? data.tours.filter((t) => t.status === 'published') : [];
        if (!cancelled) {
          setTours(list);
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
    () => ['All', ...Array.from(new Set(tours.map((t) => t.category).filter(Boolean)))],
    [tours]
  );

  const filtered = useMemo(
    () => (category === 'All' ? tours : tours.filter((t) => t.category === category)),
    [tours, category]
  );

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-primary)]">
      <Navbar alwaysVisible />
      <main className="pt-28 md:pt-32 pb-24">
        <section className="px-5 sm:px-8 md:px-14 max-w-7xl mx-auto space-y-6">
          <SplitLines
            lines={['Virtual Tours']}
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
                  className={`px-4 py-2 rounded-[var(--radius-md)] font-mono-arch text-[11px] uppercase tracking-[0.12em] border cursor-pointer transition-colors ${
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
              <div className="ask-heading text-3xl">No Published Tours</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
              {filtered.map((tour) => {
                const cover = sanitizeUrl(tour.coverImage || tour.thumbnail, { allowRelative: true });
                return (
                  <article
                    key={tour.id}
                    className="group border border-[var(--border-subtle)] bg-[var(--bg-surface)] rounded-[var(--radius-xl)] hover:border-[var(--ink-primary)] transition-colors overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => transitionTo(`/virtual-tour/${tour.slug}`)}
                      className="text-left flex-1 flex flex-col cursor-pointer"
                    >
                      <div className="relative aspect-[16/9] w-full overflow-hidden bg-black">
                        {cover && (
                          <img
                            src={cover}
                            alt={tour.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        )}
                      </div>
                      <div className="p-6 flex items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="font-mono-arch text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                            {tour.category} · {tour.scenes.length} Rooms
                          </div>
                          <h2 className="ask-heading text-2xl sm:text-3xl leading-tight">
                            {tour.title}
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
