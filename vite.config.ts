import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// VITE_ARTIFACT=1 : version de démonstration publiable comme page statique (chemins relatifs, sans service worker)
const artifact = !!process.env.VITE_ARTIFACT

export default defineConfig({
  base: artifact ? './' : '/',
  build: artifact ? { outDir: 'dist-demo' } : {},
  plugins: [
    react(),
    tailwindcss(),
    !artifact && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Distrib Terrain',
        short_name: 'Distrib',
        description: 'Commandes, tournées, audits et portail client pour la distribution',
        theme_color: '#0f766e',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { navigateFallback: '/index.html', globPatterns: ['**/*.{js,css,html,svg,png}'] },
    }),
  ],
})
