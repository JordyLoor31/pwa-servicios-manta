import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  if (!env.VITE_PRIMEUI_LICENSE) {
    console.warn('[build] VITE_PRIMEUI_LICENSE no está definida; PrimeVue mostrará el aviso de licencia.')
  }
  return {
  plugins: [
    vue(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,ttf,woff,eot,webmanifest}'],
        // Formatos de PrimeIcons para navegadores antiguos y el logo original a 1254 px:
        // ningún navegador actual los descarga, así que no se guardan en la caché offline.
        globIgnores: ['**/primeicons-*.{eot,svg,ttf,woff}', 'faviconcamello.png'],
        maximumFileSizeToCacheInBytes: 5_000_000,
      },
      includeAssets: ['favicon.ico', 'faviconcamello-192.png', 'logo-camello.webp', 'apple-touch-icon.png', 'masked-icon.svg', 'camello-*.png'],
      manifest: {
        name: 'CamelloApp',
        short_name: 'CamelloApp',
        description: 'Plataforma de contratación de servicios técnicos en Manta',
        lang: 'es',
        theme_color: '#006D8F',
        background_color: '#F7F9FA',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        start_url: '/',
        scope: '/',
        id: '/',
        // Chrome (Android) exige íconos de 192 y 512 px con su tamaño real para ofrecer la instalación.
        icons: [
          { src: 'camello-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'camello-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'camello-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ]
      }
    })
  ],
  server: {
    host: true,
    port: 5173
  }
  }
})