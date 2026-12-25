import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { spawn, type ChildProcess } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'

const rawBase = process.env.VITE_BASE_PATH || '/'
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`

const PROD_CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://tile.openstreetmap.org https://*.tile.openstreetmap.org",
  "media-src 'self' blob:",
  "connect-src 'self' blob: data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org",
  "child-src 'self' blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
}

function isPortOpen(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host: '127.0.0.1' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      resolve(false);
    });
  });
}

function autoStartCmsServerPlugin(): Plugin {
  return {
    name: 'ask-auto-cms-server',
    apply: 'serve',
    async configureServer(server) {
      const globalKey = '__askCmsProc__'
      const g = globalThis as Record<string, ChildProcess | null | undefined>
      const alreadyUp = await isPortOpen(4175)
      if (!alreadyUp && (!g[globalKey] || g[globalKey]!.killed)) {
        const scriptPath = path.resolve(process.cwd(), 'server/cms-server.mjs')
        const child = spawn(process.execPath, [scriptPath], {
          stdio: 'inherit',
          env: process.env,
        })
        g[globalKey] = child
        child.once('exit', () => {
          if (g[globalKey] === child) g[globalKey] = null
        })
        await new Promise((r) => setTimeout(r, 300))
      } else {
        console.log('[ASK Vite] Reusing running CMS server on http://127.0.0.1:4175 (restart if server/ files changed).')
      }
      // Keep CMS alive across Vite config restarts; clean up on actual process exit.
      const cleanupKey = '__askCmsCleanupAttached__'
      const gc = globalThis as Record<string, boolean | undefined>
      if (!gc[cleanupKey]) {
        gc[cleanupKey] = true
        process.once('exit', () => {
          const proc = g[globalKey]
          if (proc && !proc.killed) proc.kill()
        })
      }
      void server
    },
  }
}

function rewritePublicAssetsPlugin(basePath: string): Plugin {
  return {
    name: 'rewrite-public-assets-base',
    apply: 'build',
    transformIndexHtml(html) {
      let out = html
      if (basePath !== '/') {
        out = out.replace(/(href|src)=["']\/(assets|static-media|static-data)\//g, `$1="${basePath}$2/`)
      }
      // Inject production Content-Security-Policy meta tag (build-only so Vite React Fast Refresh works in dev)
      const cspMeta = `    <meta http-equiv="Content-Security-Policy" content="${PROD_CSP}" />\n`
      return out.replace('</head>', `${cspMeta}  </head>`)
    },
    generateBundle(_options, bundle) {
      if (basePath === '/') return
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === 'chunk') {
          chunk.code = chunk.code.replace(/(["'`])\/(assets|static-media|static-data)\//g, `$1${basePath}$2/`)
        } else if (chunk.type === 'asset' && typeof chunk.source === 'string') {
          chunk.source = chunk.source.replace(/(["'`])\/(assets|static-media|static-data)\//g, `$1${basePath}$2/`)
        }
      }
    },
  }
}

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), rewritePublicAssetsPlugin(base), autoStartCmsServerPlugin()],
  build: {
    target: ['es2020', 'chrome80', 'edge80', 'firefox78', 'safari13.1'],
    cssTarget: ['chrome80', 'edge80', 'firefox78', 'safari13.1'],
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'gsap-vendor': ['gsap', 'lenis'],
          'three-vendor': ['three'],
        },
      },
    },
  },
  server: {
    headers: SECURITY_HEADERS,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4175',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://127.0.0.1:4175',
        changeOrigin: true,
      },
    },
  },
  preview: {
    headers: {
      ...SECURITY_HEADERS,
      'Content-Security-Policy': `${PROD_CSP}; frame-ancestors 'none'`,
    },
  },
})
