import { defineConfig, devices } from '@playwright/test'

// E2E offline contra el build de producción (con service worker), servido como en GitHub Pages.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'http://localhost:4174/gym/',
    trace: 'off',
    ...devices['Pixel 7'],
  },
  webServer: [{
    // API de entrenadores con una base local (C-01).
    command: 'npm run api -- --persist-to .wrangler/e2e --var ADMIN_SECRET:secreto-de-e2e-largo',
    env: { API_PERSIST: '.wrangler/e2e' },
    url: 'http://localhost:8787/api/',
    ignoreHTTPSErrors: true,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  }, {
    // La app de siempre, sin entrenador obligatorio.
    command: 'npx vite preview --base /gym/ --port 4174 --strictPort --outDir dist-solo',
    url: 'http://localhost:4174/gym/',
    reuseExistingServer: !process.env.CI,
  }, {
    // La comercial como se publica: pide un código (e2e/entrenador.spec.ts).
    command: 'npx vite preview --base /gym/ --port 4175 --strictPort',
    url: 'http://localhost:4175/gym/',
    reuseExistingServer: !process.env.CI,
  }, {
    // La versión para particulares, con la clave de prueba (e2e/venta.spec.ts).
    command: 'npx vite preview --base /gym/ --port 4176 --strictPort --outDir dist-venta',
    url: 'http://localhost:4176/gym/',
    reuseExistingServer: !process.env.CI,
  }],
})
