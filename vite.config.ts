import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const rawBase = process.env.VITE_BASE_PATH || '/'
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`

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
  plugins: [react(), tailwindcss(), rewritePublicAssetsPlugin(base)],
})
