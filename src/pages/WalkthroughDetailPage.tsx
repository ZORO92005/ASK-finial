import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { WalkthroughViewer } from '../components/walkthrough/WalkthroughViewer';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { fetchJsonWithStaticFallback } from '../lib/mediaStorage';
import { WalkthroughProject } from '../types/walkthrough';

export function WalkthroughDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const preview = searchParams.get('preview') === '1';
  const { transitionTo } = usePageTransition();

  const [wt, setWt] = useState<WalkthroughProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    fetchJsonWithStaticFallback<{ walkthrough?: WalkthroughProject; walkthroughs?: WalkthroughProject[] }>(
      `/api/walkthroughs/${encodeURIComponent(slug)}${preview ? '?preview=1' : ''}`,
      'walkthroughs.json'
    )
      .then(({ data }) => {
        const found =
          data?.walkthrough ||
          (Array.isArray(data?.walkthroughs)
            ? data.walkthroughs.find((w) => w.status === 'published' && (w.slug === slug || w.id === slug))
            : undefined);
        if (!found) throw new Error('Missing walkthrough');
        if (!cancelled) {
          setWt(found);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWt(null);
          setNotFound(true);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [slug, preview]);

  useDocumentMeta(
    wt?.seoTitle || (wt ? `${wt.title} — 3D Walkthrough | ASK Studio` : 'Walkthrough — ASK Studio'),
    wt?.seoDescription || wt?.description || 'Cinematic architectural walkthrough showcase.',
    wt ? `/walkthrough/${wt.slug}` : '/walkthrough'
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center font-mono-arch text-xs uppercase tracking-[0.2em]">
        Loading...
      </div>
    );
  }

  if (notFound || !wt) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
        <div className="max-w-md text-center space-y-5 border border-white/25 rounded-[var(--radius-xl)] bg-black p-10">
          <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-white/65">404</div>
          <h1 className="ask-heading text-4xl">Walkthrough Not Found</h1>
          <button
            type="button"
            onClick={() => transitionTo('/walkthrough')}
            className="px-6 py-3 bg-white text-black rounded-[var(--radius-md)] font-mono-arch text-xs uppercase font-bold cursor-pointer"
          >
            Walkthroughs
          </button>
        </div>
      </div>
    );
  }

  return (
    <WalkthroughViewer
      walkthrough={wt}
      skipIntro={preview}
      onClose={() => transitionTo('/walkthrough')}
      onOpenProjectLink={(p) => transitionTo(p)}
    />
  );
}
