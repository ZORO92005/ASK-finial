export interface FontOption {
  name: string;
  label: string;
  category: 'sans-serif' | 'serif' | 'monospace';
  googleParam: string;
  fallback: string;
}

export interface FontStylePreset {
  id: string;
  label: string;
  description: string;
  displayFont: string;
  bodyFont: string;
  monoFont: string;
}

export const FONT_CATALOG: FontOption[] = [
  {
    name: 'Montserrat',
    label: 'Montserrat',
    category: 'sans-serif',
    googleParam: 'Montserrat:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400;1,600',
    fallback: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  },
  {
    name: 'Instrument Serif',
    label: 'Instrument Serif',
    category: 'serif',
    googleParam: 'Instrument+Serif:ital@0;1',
    fallback: 'Georgia, serif',
  },
  {
    name: 'Plus Jakarta Sans',
    label: 'Plus Jakarta Sans',
    category: 'sans-serif',
    googleParam: 'Plus+Jakarta+Sans:wght@300;400;500;600;700',
    fallback: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  },
  {
    name: 'Space Mono',
    label: 'Space Mono',
    category: 'monospace',
    googleParam: 'Space+Mono:wght@400;700',
    fallback: 'monospace',
  },
  {
    name: 'Inter',
    label: 'Inter',
    category: 'sans-serif',
    googleParam: 'Inter:wght@300;400;500;600;700;800',
    fallback: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  },
  {
    name: 'Poppins',
    label: 'Poppins',
    category: 'sans-serif',
    googleParam: 'Poppins:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400',
    fallback: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  },
  {
    name: 'DM Sans',
    label: 'DM Sans',
    category: 'sans-serif',
    googleParam: 'DM+Sans:ital,wght@0,300;0,400;0,500;0,700;1,400',
    fallback: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  },
  {
    name: 'Manrope',
    label: 'Manrope',
    category: 'sans-serif',
    googleParam: 'Manrope:wght@300;400;500;600;700;800',
    fallback: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  },
  {
    name: 'Space Grotesk',
    label: 'Space Grotesk',
    category: 'sans-serif',
    googleParam: 'Space+Grotesk:wght@300;400;500;600;700',
    fallback: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  },
  {
    name: 'Syne',
    label: 'Syne',
    category: 'sans-serif',
    googleParam: 'Syne:wght@400;500;600;700;800',
    fallback: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  },
  {
    name: 'Playfair Display',
    label: 'Playfair Display',
    category: 'serif',
    googleParam: 'Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400',
    fallback: 'Georgia, serif',
  },
  {
    name: 'Cormorant Garamond',
    label: 'Cormorant Garamond',
    category: 'serif',
    googleParam: 'Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400',
    fallback: 'Georgia, serif',
  },
  {
    name: 'Raleway',
    label: 'Raleway',
    category: 'sans-serif',
    googleParam: 'Raleway:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400',
    fallback: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  },
  {
    name: 'IBM Plex Mono',
    label: 'IBM Plex Mono',
    category: 'monospace',
    googleParam: 'IBM+Plex+Mono:wght@400;500;600;700',
    fallback: 'monospace',
  },
  {
    name: 'JetBrains Mono',
    label: 'JetBrains Mono',
    category: 'monospace',
    googleParam: 'JetBrains+Mono:wght@400;500;700',
    fallback: 'monospace',
  },
];

export const FONT_PRESETS: FontStylePreset[] = [
  {
    id: 'montserrat-all',
    label: 'Montserrat (All Text)',
    description: 'Applies Montserrat to every single character site-wide',
    displayFont: 'Montserrat',
    bodyFont: 'Montserrat',
    monoFont: 'Montserrat',
  },
  {
    id: 'ask-original',
    label: 'ASK Editorial (Original)',
    description: 'Instrument Serif + Plus Jakarta Sans + Space Mono',
    displayFont: 'Instrument Serif',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'Space Mono',
  },
  {
    id: 'luxury-playfair-montserrat',
    label: 'Luxury Serif + Montserrat',
    description: 'Playfair Display headings with Montserrat body & UI',
    displayFont: 'Playfair Display',
    bodyFont: 'Montserrat',
    monoFont: 'Montserrat',
  },
  {
    id: 'swiss-inter',
    label: 'Inter (All Text)',
    description: 'Clean Swiss sans-serif across every character',
    displayFont: 'Inter',
    bodyFont: 'Inter',
    monoFont: 'Inter',
  },
  {
    id: 'modern-poppins',
    label: 'Poppins (All Text)',
    description: 'Geometric modern studio sans across every character',
    displayFont: 'Poppins',
    bodyFont: 'Poppins',
    monoFont: 'Poppins',
  },
  {
    id: 'contemporary-grotesk',
    label: 'Contemporary Studio',
    description: 'Space Grotesk + Manrope + IBM Plex Mono',
    displayFont: 'Space Grotesk',
    bodyFont: 'Manrope',
    monoFont: 'IBM Plex Mono',
  },
  {
    id: 'monograph-cormorant',
    label: 'Architectural Monograph',
    description: 'Cormorant Garamond + DM Sans + JetBrains Mono',
    displayFont: 'Cormorant Garamond',
    bodyFont: 'DM Sans',
    monoFont: 'JetBrains Mono',
  },
];

const FONT_MAP = new Map<string, FontOption>(FONT_CATALOG.map((f) => [f.name, f]));

export function getFontOption(fontName: string | undefined, fallbackName: string): FontOption {
  const key = String(fontName || '').trim();
  return FONT_MAP.get(key) || FONT_MAP.get(fallbackName) || FONT_CATALOG[0];
}

export function getFontFamilyCss(fontName: string | undefined, fallbackName: string): string {
  const opt = getFontOption(fontName, fallbackName);
  return `'${opt.name}', ${opt.fallback}`;
}

export function ensureGoogleFontsLoaded(fontNames: string[]): void {
  if (typeof document === 'undefined') return;
  const uniqueOpts = new Map<string, FontOption>();
  for (const name of fontNames) {
    const opt = FONT_MAP.get(String(name || '').trim());
    if (opt) uniqueOpts.set(opt.name, opt);
  }
  if (uniqueOpts.size === 0) return;

  const params = Array.from(uniqueOpts.values())
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((o) => `family=${o.googleParam}`)
    .join('&');
  const href = `https://fonts.googleapis.com/css2?${params}&display=swap`;

  const existing = document.getElementById('ask-dynamic-fonts') as HTMLLinkElement | null;
  if (existing) {
    if (existing.href === href) return;
    existing.href = href;
    return;
  }
  const link = document.createElement('link');
  link.id = 'ask-dynamic-fonts';
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}
