import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/capsule-lab-rpg/' : '/',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-192.png', 'icon-512.png', 'sprites/*.png'],
      manifest: {
        name: 'Awakened Iron',
        short_name: 'Awakened Iron',
        description: 'Wake up as a tin robot deep in an underground lab, bolt on what you find, and climb out.',
        theme_color: '#1d2433',
        background_color: '#1d2433',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: { environment: 'node' },
}));
