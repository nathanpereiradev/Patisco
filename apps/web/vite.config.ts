import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Worker local (`pnpm dev:api`). Com o proxy, site e API ficam na mesma origem.
const proxy = { '/api': 'http://127.0.0.1:8787' }

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        id: '/',
        name: 'Patisco',
        short_name: 'Patisco',
        description: 'Bolos, petiscos, comida natural e ofertas de ração de lojas de bairro.',
        lang: 'pt-BR',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        // --bg do tema claro (DESIGN.md). O index.html troca a theme-color no tema escuro.
        theme_color: '#FAF6F0',
        background_color: '#FAF6F0',
        categories: ['shopping', 'food'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Só o próprio app. Resposta da API nunca é guardada: preço, estoque e loja aberta mudam.
        globPatterns: ['**/*.{html,js,css,svg,woff2,png}'],
        navigateFallbackDenylist: [/^\/api(\/|$)/],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        // O React muda pouco: em arquivo próprio, uma versão nova do app não obriga a baixá-lo de novo.
        codeSplitting: {
          groups: [{ name: 'react', test: /node_modules[\\/](?:\.pnpm[\\/])?(?:react|react-dom|react-router|scheduler)[@\\/]/ }],
        },
      },
    },
  },
  server: { port: 5173, strictPort: true, proxy },
  preview: { port: 4173, strictPort: true, proxy },
})
