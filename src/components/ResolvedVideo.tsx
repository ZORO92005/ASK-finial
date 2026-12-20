import { VideoHTMLAttributes } from 'react';
import { useResolvedMediaUrl } from '../lib/mediaStorage';
import { useCms } from '../data/cmsStore';

interface ResolvedVideoProps extends Omit<VideoHTMLAttributes<HTMLVideoElement>, 'src' | 'poster'> {
  src?: string;
  mobileSrc?: string;
  poster?: string;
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
  const resolvedDesktop = useResolvedMediaUrl(src);
  const resolvedMobile = useResolvedMediaUrl(mobileSrc || src);
  const resolvedPoster = useResolvedMediaUrl(poster);

  const shouldAutoPlay = autoPlay ?? anim.videoAutoplay;
  const shouldLoop = loop ?? anim.videoLoop;
  const shouldMuted = muted ?? anim.videoMuted;

  return (
    <video
      key={`${resolvedDesktop}-${resolvedMobile}`}
      autoPlay={shouldAutoPlay}
      loop={shouldLoop}
      muted={shouldMuted}
      playsInline
      poster={resolvedPoster || undefined}
      {...rest}
    >
      {resolvedDesktop && (
        <source src={resolvedDesktop} media="(min-width: 768px)" />
      )}
      {(resolvedMobile || resolvedDesktop) && (
        <source src={resolvedMobile || resolvedDesktop} />
      )}
    </video>
  );
}
