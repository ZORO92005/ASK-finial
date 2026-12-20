import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { spawn, type ChildProcess } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'

const rawBase = process.env.VITE_BASE_PATH || '/'
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`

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
  let cmsProc: ChildProcess | null = null;
  return {
    name: 'ask-auto-cms-server',
    apply: 'serve',
    async configureServer(server) {
      const alreadyUp = await isPortOpen(4175);
      if (!alreadyUp) {
        const scriptPath = path.resolve(process.cwd(), 'server/cms-server.mjs');
        cmsProc = spawn(process.execPath, [scriptPath], {
          stdio: 'inherit',
          env: process.env,
        });
        // Wait briefly so initial proxy requests succeed immediately
        await new Promise((r) => setTimeout(r, 250));
      }
      server.httpServer?.once('close', () => {
        if (cmsProc && !cmsProc.killed) {
          cmsProc.kill();
          cmsProc = null;
        }
      });
    },
  };
}

function rewritePublicAssetsPlugin(basePath: string): Plugin {
  return {
    name: 'rewrite-public-assets-base',
    apply: 'build',
    generateBundle(_options, bundle) {
      if (basePath === '/') return
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === 'chunk') {
          chunk.code = chunk.code.replace(/(["'`])\/assets\//g, `$1${basePath}assets/`)
        } else if (chunk.type === 'asset' && typeof chunk.source === 'string') {
          chunk.source = chunk.source.replace(/(["'`])\/assets\//g, `$1${basePath}assets/`)
        }
      }
    },
  }
}

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), rewritePublicAssetsPlugin(base), autoStartCmsServerPlugin()],
  server: {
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
})
