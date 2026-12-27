import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { VirtualTourViewer } from '../components/virtual-tour/VirtualTourViewer';
import { usePageTransition } from '../components/PageTransition';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { fetchJsonWithStaticFallback } from '../lib/mediaStorage';
import { VirtualTour } from '../types/virtualTour';

export function VirtualTourDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const preview = searchParams.get('preview') === '1';
  const { transitionTo } = usePageTransition();

  const [tour, setTour] = useState<VirtualTour | null>(null);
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
    fetchJsonWithStaticFallback<{ tour?: VirtualTour; tours?: VirtualTour[] }>(
      `/api/virtual-tours/${encodeURIComponent(slug)}${preview ? '?preview=1' : ''}`,
      'virtual-tours.json'
    )
      .then(({ data }) => {
        const found =
          data?.tour ||
          (Array.isArray(data?.tours)
            ? data.tours.find((t) => t.status === 'published' && (t.slug === slug || t.id === slug))
            : undefined);
        if (!found) throw new Error('Missing tour');
        if (!cancelled) {
          setTour(found);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTour(null);
          setNotFound(true);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [slug, preview]);

  useDocumentMeta(
    tour?.seoTitle || (tour ? `${tour.title} — 360° Virtual Tour | ASK Studio` : 'Virtual Tour — ASK Studio'),
    tour?.seoDescription || tour?.description || 'Interactive 360° architectural virtual tour.',
    tour ? `/virtual-tour/${tour.slug}` : '/virtual-tour'
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center font-mono-arch text-xs uppercase tracking-[0.2em]">
        Loading...
      </div>
    );
  }

  if (notFound || !tour) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
        <div className="max-w-md text-center space-y-5 border border-white/25 rounded-[var(--radius-xl)] bg-black p-10">
          <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-white/65">404</div>
          <h1 className="ask-heading text-4xl">Tour Not Found</h1>
          <button
            type="button"
            onClick={() => transitionTo('/virtual-tour')}
            className="px-6 py-3 bg-white text-black rounded-[var(--radius-md)] font-mono-arch text-xs uppercase tracking-[0.16em] font-bold cursor-pointer"
          >
            Virtual Tours
          </button>
        </div>
      </div>
    );
  }

  return (
    <VirtualTourViewer
      tour={tour}
      skipIntro={preview}
      onClose={() => transitionTo('/virtual-tour')}
    />
  );
}
