import { defineConfig, devices } from '@playwright/test';


/**
 * E2E (Playwright). Arranca `npm run dev` en el puerto 3100 (para no chocar con
 * un dev server en 3000) y lo reutiliza si ya está corriendo.
 * Next 16 solo permite UN `next dev` por carpeta: si ya hay uno corriendo (p. ej. en 3200), o se detiene,
 * o se apunta a él con E2E_BASE_URL=http://localhost:3200 npm run test:e2e. En ese modo NO hay
 * server-guard: las rutas CAPI/consent se responden en el navegador y tests/e2e/pixel/capi-server se salta.
 *
 * Proyectos:
 *  - regression: comportamiento actual del sitio (debe estar en verde).
 *  - pixel: requisitos del Pixel de Meta / CAPI (fallan hasta que se implemente la feature).
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const CHROME_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36';
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  // next dev compila bajo demanda: pocos workers evitan timeouts en la primera compilación
  workers: process.env.CI ? 1 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'es-CO',
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'regression', testDir: './tests/e2e/regression', use: { ...devices['Desktop Chrome'], userAgent: CHROME_UA } },
    // fbevents.js real no envía nada con UA "HeadlessChrome": se usa un UA normal de Chrome
    { name: 'pixel', testDir: './tests/e2e/pixel', use: { ...devices['Desktop Chrome'], userAgent: CHROME_UA } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npm run dev -- --port ${PORT}`,
        url: baseURL,
        env: {
          // Bloquea cualquier llamada del servidor a Meta/Brevo y la registra en .e2e/outbound.jsonl
          NODE_OPTIONS: [process.env.NODE_OPTIONS, '--import ./tests/e2e/support/server-guard.mjs'].filter(Boolean).join(' '),
          // Sin envíos reales de correo
          BREVO_API_KEY: '',
          // Token CAPI falso: la ruta CAPI construye y "envía" eventos, que el server-guard captura
          // (nunca salen a graph.facebook.com). Así se puede revisar el payload real (REQ-L-17/18).
          META_CAPI_TOKEN: 'e2e-fake-token',
          META_CAPI_TEST_EVENT_CODE: '',
          // BD inalcanzable: ningún test escribe en Neon. E2E_REAL_DB=1 para usar la de .env (solo con una BD de pruebas).
          ...(process.env.E2E_REAL_DB ? {} : { DATABASE_URL: 'postgresql://e2e:e2e@127.0.0.1:9/e2e' }),
        },
        reuseExistingServer: true,
        timeout: 180_000,
        stdout: 'ignore',
        stderr: 'pipe',
      },
});
