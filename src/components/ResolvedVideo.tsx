import { VideoHTMLAttributes, useEffect, useRef, useState } from 'react';
import { useResolvedMediaUrl } from '../lib/mediaStorage';
import { useCms } from '../data/cmsStore';

interface ResolvedVideoProps extends Omit<VideoHTMLAttributes<HTMLVideoElement>, 'src' | 'poster'> {
  src?: string;
  mobileSrc?: string;
  poster?: string;
}

function getIsDesktopViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(min-width: 768px)').matches;
}

export function ResolvedVideo({
  src,
  mobileSrc,
  poster,
  autoPlay,
  loop,
  muted,
  ...rest
}: ResolvedVideoProps) {
  const { activeSnapshot } = useCms();
  const anim = activeSnapshot.animations;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isDesktop, setIsDesktop] = useState<boolean>(getIsDesktopViewport);

  // Replace deprecated <source media="..."> (ignored by Chrome/Firefox/Edge) with JS viewport matching
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    // Legacy Safari < 14 fallback
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  const chosenRaw = isDesktop ? src || mobileSrc : mobileSrc || src;
  const resolvedSrc = useResolvedMediaUrl(chosenRaw);
  const resolvedPoster = useResolvedMediaUrl(poster);

  const shouldAutoPlay = autoPlay ?? anim.videoAutoplay;
  const shouldLoop = loop ?? anim.videoLoop;
  const shouldMuted = muted ?? anim.videoMuted;

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !shouldAutoPlay || !resolvedSrc) return;
    el.muted = shouldMuted;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Ignore browser autoplay policy rejections cleanly across Safari/iOS/Firefox/Chrome
      });
    }
  }, [resolvedSrc, shouldAutoPlay, shouldMuted]);

  return (
    <video
      ref={videoRef}
      key={resolvedSrc || 'empty-video'}
      src={resolvedSrc || undefined}
      autoPlay={shouldAutoPlay}
      loop={shouldLoop}
      muted={shouldMuted}
      playsInline
      webkit-playsinline="true"
      preload="metadata"
      poster={resolvedPoster || undefined}
      {...rest}
    />
  );
}
