/**
 * `test` de regresión con una red segura por defecto (auto-fixture a nivel de contexto):
 * - Hosts de Meta (connect.facebook.net, facebook.com/tr, graph...) y wa.me: bloqueados.
 * - /api/consent, /api/meta-capi (y cualquier ruta CAPI), /api/lead, /api/quiz y POST /api/scan:
 *   respondidos en el navegador. Nunca se escribe en la BD (DATABASE_URL de .env es producción),
 *   ni se envía a Brevo o Meta, aunque se use un servidor ajeno (E2E_BASE_URL).
 * Los page.route() de cada test tienen prioridad sobre estos.
 */
import { test as base, expect } from '@playwright/test';

const SAFE_API = /^\/api\/(consent|meta|capi|lead|quiz|pdf)|^\/api\/.*(capi|conversion|pixel)/i;

export const test = base.extend<{ safeNetwork: void }>({
  safeNetwork: [
    async ({ context }, provide) => {
      await context.route(
        (u) => /(^|\.)(facebook\.net|facebook\.com|fbcdn\.net|wa\.me|whatsapp\.com)$/.test(u.hostname),
        (route) => (route.request().resourceType() === 'document' ? route.fulfill({ status: 200, body: 'blocked (e2e)' }) : route.abort()),
      );
      await context.route(
        (u) => u.pathname.startsWith('/api/') && (SAFE_API.test(u.pathname) || u.pathname === '/api/scan'),
        (route) =>
          route.request().method() === 'GET' && !/^\/api\/(consent|meta)/.test(new URL(route.request().url()).pathname)
            ? route.fallback()
            : route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"e2e":"stubbed"}' }),
      );
      await provide();
    },
    { auto: true },
  ],
});
export { expect };
