import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Compass } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SplitLines } from '../components/motion/SplitLines';
import { HairlineRule } from '../components/motion/HairlineRule';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { safeParseJson, sanitizeUrl } from '../lib/security';
import { VirtualTour } from '../types/virtualTour';

export function VirtualToursPage() {
  useDocumentMeta(
    '360° Virtual Tours — ASK Architectural Studio',
    'Explore interactive 360° panoramic architectural virtual tours by ASK Architectural Studio.',
    '/virtual-tour'
  );

  const { transitionTo } = usePageTransition();
  const [tours, setTours] = useState<VirtualTour[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/virtual-tours', { credentials: 'same-origin' })
      .then(async (res) => {
        if (!res.ok) return [];
        const json = await safeParseJson<{ tours?: VirtualTour[] }>(res);
        return Array.isArray(json?.tours) ? json.tours.filter((t) => t.status === 'published') : [];
      })
      .then((list) => {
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
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />
      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] pt-28 md:pt-36 pb-24">
        <section className="px-6 md:px-14 max-w-7xl mx-auto space-y-6">
          <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#A78BFA] flex items-center gap-2">
            <Compass className="w-4 h-4" />
            <span>Interactive 360° Spatial Walkthroughs</span>
          </div>
          <SplitLines
            lines={['Virtual Tours']}
            as="h1"
            triggerOnScroll={false}
            className="font-display text-5xl sm:text-7xl leading-[0.94]"
          />
          <p className="max-w-2xl text-sm md:text-base text-[#77746E] leading-relaxed">
            Step inside ASK Studio interiors and exteriors in full 360° spherical panorama — navigate room-to-room, switch floors, and inspect architectural notes on desktop or mobile.
          </p>
          <HairlineRule />

          {categories.length > 1 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-4 py-2 font-mono-arch text-[11px] uppercase tracking-[0.12em] border cursor-pointer transition-colors ${
                    category === cat
                      ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]'
                      : 'border-[#242421]/25 hover:border-[#242421]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="py-20 font-mono-arch text-xs uppercase tracking-[0.2em] text-[#77746E]">
              Loading Virtual Tours...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-20 border border-[#242421]/15 p-10 text-center space-y-3">
              <div className="font-display text-3xl">No Published Tours Yet</div>
              <p className="text-sm text-[#77746E]">
                Publish a virtual tour from the ASK Admin Portal to display it here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
              {filtered.map((tour) => {
                const cover = sanitizeUrl(tour.coverImage || tour.thumbnail, { allowRelative: true });
                return (
                  <article
                    key={tour.id}
                    className="group border border-[#242421]/20 bg-[#EAE6DD]/40 rounded-[var(--radius-xl)] hover:border-[#A78BFA] transition-colors overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => transitionTo(`/virtual-tour/${tour.slug}`)}
                      className="text-left flex-1 flex flex-col cursor-pointer"
                    >
                      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#141022]">
                        {cover && (
                          <img
                            src={cover}
                            alt={tour.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        )}
                        <div className="absolute top-3 left-3 flex gap-2">
                          <span className="px-2.5 py-1 bg-[#0D0A16]/85 text-[#F4F2FB] border border-[#A78BFA]/60 font-mono-arch text-[10px] uppercase tracking-[0.14em]">
                            360° Tour
                          </span>
                          {tour.isDemo && (
                            <span className="px-2.5 py-1 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-[10px] uppercase font-bold">
                              Demo Tour
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <div className="font-mono-arch text-[10px] uppercase tracking-[0.16em] text-[#77746E]">
                            {tour.category} · {tour.location} · {tour.scenes.length} Rooms
                          </div>
                          <h2 className="font-display text-3xl leading-tight group-hover:text-[#A78BFA] transition-colors">
                            {tour.title}
                          </h2>
                          <p className="text-sm text-[#77746E] line-clamp-2">{tour.description}</p>
                        </div>
                        <div className="inline-flex items-center gap-2 font-mono-arch text-xs uppercase tracking-[0.14em] text-[#242421]">
                          <span>Enter Walkthrough</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </div>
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
