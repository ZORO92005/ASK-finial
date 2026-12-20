import { ImgHTMLAttributes } from 'react';
import { useResolvedMediaUrl } from '../lib/mediaStorage';

interface ResolvedImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string;
}

export function ResolvedImage({ src, alt = '', ...rest }: ResolvedImageProps) {
  const resolved = useResolvedMediaUrl(src);
  if (!resolved) {
    return <div className="w-full h-full bg-[#D9D5CD]/40 animate-pulse" aria-label={alt} />;
  }
  return <img src={resolved} alt={alt} {...rest} />;
}
