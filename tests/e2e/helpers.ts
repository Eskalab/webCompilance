import { expect, type Page, type Request } from '@playwright/test';
import { FAKE_SCAN, FAKE_SCAN_ID } from './fixtures/scan';

/** Claves de consentimiento: v2 (sitio antes del Pixel) y v3 (feat/meta-pixel, src/lib/consent.ts). */
export const CONSENT_KEYS = ['cookie-consent-v3', 'cookie-consent-v2'];
export const CONSENT_VERSION = process.env.E2E_CONSENT_VERSION ?? '3.0';
export const WHATSAPP_PHONE = '573143992911';

/** Rutas públicas principales (landings de src/app/productos incluidas). */
export const MAIN_ROUTES = [
  '/',
  '/scanner',
  '/productos/escaner-legal',
  '/productos/diagnostico-legal-360',
  '/productos/analisis-pia',
  '/productos/asesoria-derecho-digital',
  '/productos/capacitaciones-seguridad-informacion',
  '/productos/contratos-influencers',
  '/blog',
  '/blog/ransomware-empresas-colombia',
  '/contacto',
  '/quienes-somos',
  '/politicas',
  '/quiz',
];

/**
 * Guarda una decisión de cookies antes de cargar la página (solo la primera carga de la pestaña).
 * Escribe el formato v2 y el v3 para funcionar antes y después de feat/meta-pixel.
 */
export async function presetConsent(
  page: Page,
  prefs: { analytics?: boolean; marketing?: boolean; preferences?: boolean } | 'all' | 'none',
) {
  const cats =
    prefs === 'all'
      ? { necessary: true, analytics: true, marketing: true, preferences: true }
      : prefs === 'none'
        ? { necessary: true, analytics: false, marketing: false, preferences: false }
        : { necessary: true, analytics: false, marketing: false, preferences: false, ...prefs };
  const v3 = {
    ...cats,
    version: CONSENT_VERSION,
    timestamp: new Date().toISOString(),
    locale: 'es',
    method: prefs === 'all' ? 'accept_all' : prefs === 'none' ? 'reject_all' : 'custom',
    consentId: '00000000-0000-4000-8000-00000000e2e0',
  };
  await page.addInitScript(
    ([v2s, v3s]) => {
      try {
        if (!sessionStorage.getItem('__e2e_preset')) {
          localStorage.setItem('cookie-consent-v2', v2s);
          localStorage.setItem('cookie-consent-v3', v3s);
          sessionStorage.setItem('__e2e_preset', '1');
        }
      } catch {}
    },
    [JSON.stringify(cats), JSON.stringify(v3)] as const,
  );
}

/** Lee la decisión guardada (v3 si existe, si no v2). */
export async function readStoredConsent(page: Page): Promise<Record<string, unknown> | null> {
  return page.evaluate((keys) => {
    for (const k of keys) {
      const raw = localStorage.getItem(k);
      if (raw) try { return JSON.parse(raw); } catch {}
    }
    return null;
  }, CONSENT_KEYS);
}

export function cookieBanner(page: Page) {
  return page.getByRole('button', { name: /^(Aceptar todas|Accept all)$/ }).first();
}

/** Intercepta /api/lead: nunca llega a Brevo ni a la BD. Devuelve las peticiones capturadas. */
export async function mockLeadApi(page: Page) {
  const calls: Request[] = [];
  await page.route('**/api/lead', async (route) => {
    calls.push(route.request());
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
  });
  return calls;
}

/** Intercepta la API de escaneos con un resultado falso (sin BD). */
export async function mockScanApi(page: Page) {
  await page.route('**/api/scan', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: FAKE_SCAN_ID }) })
      : route.fallback(),
  );
  await page.route(`**/api/scan/${FAKE_SCAN_ID}`, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FAKE_SCAN) }),
  );
  await page.route('**/api/pdf', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' }));
}

export const OPTIONAL_CONSENT_LABEL = /\((Opcional|Optional)\)|Meta/;

/**
 * Rellena y envía el LeadGate de /results (versión en página, no el modal).
 * Marca todas las casillas obligatorias; la casilla opcional de Meta (si existe) solo con ads=true.
 */
export async function submitLeadGate(page: Page, opts: { ads?: boolean; name?: string; position?: string; email?: string } = {}) {
  const gate = page.locator('#lead-gate');
  await expect(gate).toBeVisible();
  const inputs = gate.locator('input[type="text"]');
  await inputs.nth(0).fill(opts.name ?? 'Nombre Prueba E2E');
  await inputs.nth(1).fill(opts.position ?? 'Cargo Prueba E2E');
  await gate.locator('input[type="email"]').fill(opts.email ?? 'qa-e2e@example.com');
  await gate.locator('select').selectOption({ index: 1 });
  const labels = gate.locator('label').filter({ has: page.locator('input[type="checkbox"]') });
  const n = await labels.count();
  for (let i = 0; i < n; i++) {
    const label = labels.nth(i);
    const optional = OPTIONAL_CONSENT_LABEL.test((await label.textContent()) ?? '');
    const box = label.locator('input[type="checkbox"]');
    if (!optional || opts.ads) await box.check();
  }
  await gate.locator('button[type="submit"]').click();
}

/** Errores de consola que no son del sitio (ruido del dev server de Next). */
export function isIgnorableConsoleError(text: string) {
  return /Download the React DevTools|\[HMR\]|\[Fast Refresh\]|webpack-hmr|_next\/webpack-hmr|favicon\.ico/i.test(text);
}
