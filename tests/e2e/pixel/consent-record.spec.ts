/**
 * PIXEL — prueba del consentimiento (REQ-L-13).
 * ESPERADO EN ROJO hasta que feat/meta-pixel esté implementado.
 * La escritura en BD no se verifica aquí (el server de e2e corre con BD inalcanzable);
 * se verifica lo que el navegador guarda y lo que envía al endpoint de registro.
 */
import { test, expect, acceptAll, rejectAll, openSettings, settle } from './meta';
import type { Page } from '@playwright/test';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

async function storedConsent(page: Page) {
  return page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (!/consent/i.test(k) || k === 'cookie-consent-v2') continue;
      try { return { key: k, value: JSON.parse(localStorage.getItem(k)!) }; } catch {}
    }
    return null;
  });
}

test('REQ-L-13 "Aceptar todas" guarda versión, fecha ISO, idioma y método', async ({ page }) => {
  await page.goto('/');
  const before = Date.now();
  await acceptAll(page);
  const c = await storedConsent(page);
  expect(c, 'clave nueva de consentimiento (≠ cookie-consent-v2)').not.toBeNull();
  const v = c!.value;
  expect(v.version).toBeTruthy();
  expect(v.locale).toBe('es');
  expect(v.method).toBe('accept_all');
  expect(Math.abs(Date.parse(v.timestamp) - before)).toBeLessThan(60_000);
  expect(JSON.stringify(v)).toMatch(/"marketing":true/);
});

test('REQ-L-13 "Rechazar todas" guarda method=reject_all', async ({ page }) => {
  await page.goto('/');
  await rejectAll(page);
  expect((await storedConsent(page))?.value.method).toBe('reject_all');
});

test('REQ-L-13 cada decisión se registra en el servidor con UUID (no el _fbp) y revocar crea un registro nuevo', async ({ page, meta }) => {
  await page.goto('/');
  await acceptAll(page);
  await expect.poll(() => meta.consentApi.length, { message: 'POST a /api/*consent*' }).toBeGreaterThan(0);
  const first = meta.consentApi[0];
  expect(first.method).toBe('POST');
  expect(first.body).toMatch(UUID);
  expect(first.body).toMatch(/accept_all/);
  expect(first.body).not.toMatch(/fb\.1\./); // nunca el _fbp
  await settle(page);
  await openSettings(page);
  await page.getByRole('button', { name: 'Rechazar todas' }).last().click();
  await expect.poll(() => meta.consentApi.length).toBeGreaterThan(1);
  expect(meta.consentApi.at(-1)!.body).toMatch(/reject_all/);
});

test('REQ-L-13 las llamadas CAPI del navegador llevan consent_id y versión', async ({ page, meta }) => {
  await page.goto('/scanner');
  await acceptAll(page);
  await settle(page, 2500);
  test.skip(meta.capi.length === 0, 'el navegador no llama a una ruta CAPI (CAPI solo desde el servidor): verificar en logs del servidor');
  for (const c of meta.capi) {
    expect(c.body).toMatch(/consent_?id/i);
    expect(c.body).toMatch(/version/i);
  }
});
