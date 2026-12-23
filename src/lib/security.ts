// Frontend security utilities: XSS encoding, URL sanitization, CSRF-protected fetch

let inMemoryCsrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  inMemoryCsrfToken = token || null;
}

export function getCsrfToken(): string | null {
  // Prefer live cookie so signing in from another browser tab immediately refreshes CSRF
  if (typeof document !== 'undefined') {
    const match = /(?:^|;\s*)ask_cms_csrf=([^;]+)/.exec(document.cookie || '');
    if (match) {
      try {
        const cookieToken = decodeURIComponent(match[1]);
        if (cookieToken) {
          inMemoryCsrfToken = cookieToken;
          return cookieToken;
        }
      } catch {
        // fall through to in-memory token
      }
    }
  }
  return inMemoryCsrfToken;
}

export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeUrl(raw: string | undefined | null, { allowRelative = true, allowIdb = false } = {}): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (allowIdb && trimmed.startsWith('idb://')) return trimmed;
  if (allowRelative && trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? null : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isDarkHexColor(hex: string | undefined | null): boolean {
  if (!hex || typeof hex !== 'string') return false;
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5;
}

export async function secureFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const method = String(init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers || {});
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const csrf = getCsrfToken();
    if (csrf && !headers.has('X-CSRF-Token')) {
      headers.set('X-CSRF-Token', csrf);
    }
  }
  const res = await fetch(input, {
    ...init,
    credentials: init.credentials ?? 'same-origin',
    headers,
  });
  const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url;
  if (
    res.status === 401 &&
    typeof window !== 'undefined' &&
    !urlStr.includes('/api/auth/')
  ) {
    window.dispatchEvent(new CustomEvent('ask-auth-expired', { detail: { url: urlStr } }));
  }
  return res;
}

export async function safeParseJson<T = Record<string, unknown>>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}
