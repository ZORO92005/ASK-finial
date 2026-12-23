import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Film } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { SectionSubNav } from '../components/SectionSubNav';
import { SplitLines } from '../components/motion/SplitLines';
import { HairlineRule } from '../components/motion/HairlineRule';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { safeParseJson, sanitizeUrl } from '../lib/security';
import { WalkthroughProject } from '../types/walkthrough';

export function WalkthroughsPage() {
  useDocumentMeta(
    '3D Walkthroughs — ASK Architectural Studio',
    'Cinematic architectural walkthrough films, interactive scenes, 360° panoramas, and real-time 3D explorations.',
    '/walkthrough'
  );

  const { transitionTo } = usePageTransition();
  const [items, setItems] = useState<WalkthroughProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/walkthroughs', { credentials: 'same-origin' })
      .then(async (res) => {
        if (!res.ok) return [];
        const json = await safeParseJson<{ walkthroughs?: WalkthroughProject[] }>(res);
        return Array.isArray(json?.walkthroughs) ? json.walkthroughs.filter((w) => w.status === 'published') : [];
      })
      .then((list) => {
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
    <div className="min-h-screen bg-[#F4F2ED] text-[#242421]">
      <Navbar alwaysVisible />
      <main className="border-x-[12px] md:border-x-[18px] border-[#242421] pt-28 md:pt-36 pb-24">
        <section className="px-6 md:px-14 max-w-7xl mx-auto space-y-6">
          <SectionSubNav
            sectionLabel="Walkthrough"
            items={[
              { label: 'Walkthrough Films & 3D', path: '/walkthrough', matchPrefixes: ['/walkthrough/'] },
              { label: 'Interactive 3D Models', path: '/models' },
            ]}
          />
          <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#A78BFA] flex items-center gap-2">
            <Film className="w-4 h-4" />
            <span>Cinematic Film · Scenes · 360° · Real-Time 3D</span>
          </div>
          <SplitLines lines={['Walkthroughs']} as="h1" triggerOnScroll={false} className="font-display text-5xl sm:text-7xl leading-[0.94]" />
          <p className="max-w-2xl text-sm md:text-base text-[#77746E] leading-relaxed">
            Explore ASK Studio commissions through full-screen architectural films, chaptered timelines, multi-floor plan markers, embedded 360° panoramas, and optional real-time 3D movement.
          </p>
          <HairlineRule />

          {categories.length > 1 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-4 py-2 font-mono-arch text-[11px] uppercase border cursor-pointer ${
                    category === cat ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]' : 'border-[#242421]/25 hover:border-[#242421]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="py-20 font-mono-arch text-xs uppercase tracking-[0.2em] text-[#77746E]">
              Loading Walkthroughs...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-20 border border-[#242421]/15 p-10 text-center space-y-2">
              <div className="font-display text-3xl">No Published Walkthroughs Yet</div>
              <p className="text-sm text-[#77746E]">Publish a walkthrough from the ASK Admin Portal to showcase it here.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
              {filtered.map((wt) => {
                const cover = sanitizeUrl(wt.coverImage || wt.thumbnail || wt.mainVideo.posterUrl, { allowRelative: true });
                return (
                  <article key={wt.id} className="group border border-[#242421]/20 bg-[#EAE6DD]/40 rounded-[var(--radius-xl)] hover:border-[#A78BFA] transition-colors overflow-hidden flex flex-col">
                    <button type="button" onClick={() => transitionTo(`/walkthrough/${wt.slug}`)} className="text-left flex-1 flex flex-col cursor-pointer">
                      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#141022]">
                        {cover && (
                          <img src={cover} alt={wt.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        )}
                        <div className="absolute top-3 left-3 flex gap-2">
                          <span className="px-2.5 py-1 bg-[#0D0A16]/85 text-[#F4F2FB] border border-[#A78BFA]/60 font-mono-arch text-[10px] uppercase">
                            Walkthrough
                          </span>
                          {wt.isDemo && (
                            <span className="px-2.5 py-1 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-[10px] uppercase font-bold">
                              Demo Showcase
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <div className="font-mono-arch text-[10px] uppercase tracking-[0.16em] text-[#77746E]">
                            {wt.category} · {wt.location} · {wt.chapters.length} Chapters · {wt.scenes.length} Scenes
                          </div>
                          <h2 className="font-display text-3xl leading-tight group-hover:text-[#A78BFA] transition-colors">
                            {wt.title}
                          </h2>
                          <p className="text-sm text-[#77746E] line-clamp-2">{wt.description}</p>
                        </div>
                        <div className="inline-flex items-center gap-2 font-mono-arch text-xs uppercase tracking-[0.14em]">
                          <span>Watch &amp; Explore</span>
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
