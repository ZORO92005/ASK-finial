import { useTheme } from './ThemeProvider';
import { withBasePath } from '../lib/mediaStorage';

interface AskLogoProps {
  /** Override theme detection when sitting over a fixed dark/light media surface (e.g. hero video). */
  forceTone?: 'light' | 'dark';
  className?: string;
  heightClass?: string;
  alt?: string;
}

/**
 * Renders the single active theme-specific ASK Studios logo artwork.
 * - Dark backgrounds ('dark' tone): white ASK Studios mark (`ask-logo-dark.webp`)
 * - Light backgrounds ('light' tone): black ASK Studios mark (`ask-logo-light.webp`)
 * Never renders both logos simultaneously.
 */
export function AskLogo({
  forceTone,
  className = '',
  heightClass = 'h-8 sm:h-9',
  alt = 'ASK Studios',
}: AskLogoProps) {
  const { isDark } = useTheme();
  const useWhiteLogo = forceTone ? forceTone === 'dark' : isDark;
  const src = withBasePath(
    useWhiteLogo ? '/assets/logo/ask-logo-dark.webp' : '/assets/logo/ask-logo-light.webp'
  );

  return (
    <img
      src={src}
      alt={alt}
      width={217}
      height={157}
      decoding="async"
      draggable={false}
      className={`${heightClass} w-auto object-contain select-none shrink-0 ${className}`}
    />
  );
}
