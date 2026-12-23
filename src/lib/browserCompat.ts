// Lightweight cross-browser compatibility polyfills & vendor-prefixed helpers
// Supports Chrome 80+, Edge 80+, Firefox 78+, Safari 13.1+, iOS Safari 13+, Opera 67+, Brave, Samsung Internet 12+

export function installBrowserPolyfills() {
  if (typeof window === 'undefined') return;

  // globalThis (Safari < 12.1, older WebViews)
  if (typeof globalThis === 'undefined') {
    (window as unknown as Record<string, unknown>).globalThis = window;
  }

  // Object.hasOwn (Chrome < 93, Firefox < 92, Safari < 15.4)
  if (typeof (Object as { hasOwn?: unknown }).hasOwn !== 'function') {
    Object.defineProperty(Object, 'hasOwn', {
      value(obj: object, prop: PropertyKey) {
        return Object.prototype.hasOwnProperty.call(obj, prop);
      },
      configurable: true,
      writable: true,
    });
  }

  // Array.prototype.at (Chrome < 92, Firefox < 90, Safari < 15.4)
  if (typeof Array.prototype.at !== 'function') {
    Object.defineProperty(Array.prototype, 'at', {
      value(this: unknown[], index: number) {
        const n = Math.trunc(index) || 0;
        const k = n < 0 ? this.length + n : n;
        if (k < 0 || k >= this.length) return undefined;
        return this[k];
      },
      configurable: true,
      writable: true,
    });
  }

  // String.prototype.replaceAll (Chrome < 85, Firefox < 77, Safari < 13.1)
  if (typeof String.prototype.replaceAll !== 'function') {
    Object.defineProperty(String.prototype, 'replaceAll', {
      value(this: string, search: string | RegExp, replacement: string) {
        if (search instanceof RegExp) {
          if (!search.global) {
            throw new TypeError('replaceAll must be called with a global RegExp');
          }
          return this.replace(search, replacement);
        }
        return this.split(search).join(replacement);
      },
      configurable: true,
      writable: true,
    });
  }

  // Minimal structuredClone fallback (Safari < 15.4, Firefox < 94, Chrome < 98)
  if (typeof globalThis.structuredClone !== 'function') {
    (globalThis as unknown as { structuredClone: <T>(v: T) => T }).structuredClone = <T,>(val: T): T => {
      if (val === null || typeof val !== 'object') return val;
      if (val instanceof Date) return new Date(val.getTime()) as unknown as T;
      if (val instanceof RegExp) return new RegExp(val.source, val.flags) as unknown as T;
      if (ArrayBuffer.isView(val)) {
        const ViewCtor = val.constructor as new (buf: ArrayBufferLike) => ArrayBufferView;
        const copy = val.buffer.slice(val.byteOffset, val.byteOffset + val.byteLength);
        return new ViewCtor(copy) as unknown as T;
      }
      if (val instanceof ArrayBuffer) return val.slice(0) as unknown as T;
      return JSON.parse(JSON.stringify(val)) as T;
    };
  }
}

type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozCancelFullScreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
};

type FullscreenEl = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
};

export function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDoc;
  return (
    doc.fullscreenElement ||
    doc.webkitFullscreenElement ||
    doc.mozFullScreenElement ||
    doc.msFullscreenElement ||
    null
  );
}

export async function requestFullscreenCompat(el: HTMLElement): Promise<boolean> {
  const target = el as FullscreenEl;
  if (typeof target.requestFullscreen === 'function') {
    await target.requestFullscreen();
    return true;
  }
  if (typeof target.webkitRequestFullscreen === 'function') {
    await target.webkitRequestFullscreen();
    return true;
  }
  if (typeof target.mozRequestFullScreen === 'function') {
    await target.mozRequestFullScreen();
    return true;
  }
  if (typeof target.msRequestFullscreen === 'function') {
    await target.msRequestFullscreen();
    return true;
  }
  return false;
}

export async function exitFullscreenCompat(): Promise<boolean> {
  const doc = document as FullscreenDoc;
  if (typeof doc.exitFullscreen === 'function') {
    await doc.exitFullscreen();
    return true;
  }
  if (typeof doc.webkitExitFullscreen === 'function') {
    await doc.webkitExitFullscreen();
    return true;
  }
  if (typeof doc.mozCancelFullScreen === 'function') {
    await doc.mozCancelFullScreen();
    return true;
  }
  if (typeof doc.msExitFullscreen === 'function') {
    await doc.msExitFullscreen();
    return true;
  }
  return false;
}

export function onFullscreenChangeCompat(handler: () => void): () => void {
  const events = ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange'];
  events.forEach((ev) => document.addEventListener(ev, handler));
  return () => events.forEach((ev) => document.removeEventListener(ev, handler));
}

// Run immediately on module import so polyfills are ready before downstream libraries evaluate
installBrowserPolyfills();
