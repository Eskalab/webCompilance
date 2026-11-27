/**
 * PIXEL — consentimiento previo (REQ-L-01, 02, 05, 12).
 * ESPERADO EN ROJO hasta que feat/meta-pixel esté implementado (los de "sin consentimiento" ya pasan hoy).
 */
import {
  test, expect, PIXEL_ID, acceptAll, rejectAll, openConfigure, savePrefs, setSwitch, categorySwitch,
  MARKETING, ANALYTICS, PREFERENCES, fbCookies, fbqDefined, settle, expectOnlyAllowedEvents, bannerAccept,
} from './meta';
import type { Page } from '@playwright/test';
import type { MetaTracker } from './meta';

async function expectNoMeta(page: Page, meta: MetaTracker) {
  await settle(page);
  expect(meta.anyMetaTraffic(), `tráfico a Meta: ${meta.summary()}`).toBe(0);
  expect(meta.capi, 'llamadas CAPI desde el navegador').toHaveLength(0);
  expect(await fbqDefined(page), 'window.fbq no debe existir').toBe(false);
  expect(await fbCookies(page.context()), 'cookies _fbp/_fbc').toEqual([]);
}

test.describe('REQ-L-01 Nada se carga sin consentimiento de Marketing', () => {
  test('sin decisión en el banner', async ({ page, meta }) => {
    await page.goto('/');
    await expect(bannerAccept(page)).toBeVisible();
    await expectNoMeta(page, meta);
  });

  test('después de "Rechazar todas" (y tras recargar)', async ({ page, meta }) => {
    await page.goto('/');
    await rejectAll(page);
    await expectNoMeta(page, meta);
    await page.reload();
    await expectNoMeta(page, meta);
  });

  test('"Configurar" con solo Analíticas y Preferencias (REQ-L-05)', async ({ page, meta }) => {
    await page.goto('/');
    await openConfigure(page);
    await setSwitch(page, ANALYTICS, true);
    await setSwitch(page, PREFERENCES, true);
    await setSwitch(page, MARKETING, false);
    await savePrefs(page);
    await expectNoMeta(page, meta);
    await page.goto('/scanner');
    await expectNoMeta(page, meta);
  });

  test('cerrar el modal con la X o con clic en el fondo no consiente', async ({ page, meta }) => {
    await page.goto('/');
    await openConfigure(page);
    await setSwitch(page, MARKETING, true); // activado pero sin guardar
    await page.mouse.click(5, 5); // fondo
    await expectNoMeta(page, meta);
    await openConfigure(page);
    await setSwitch(page, MARKETING, true);
    await page.locator('xpath=//h2[contains(., "Centro de preferencias")]/ancestor::div[.//button][1]//button').first().click(); // X
    await expectNoMeta(page, meta);
    await page.reload();
    await expect(bannerAccept(page)).toBeVisible(); // sigue sin decisión
    await expectNoMeta(page, meta);
  });
});

test.describe('REQ-L-02 Solo tras acción afirmativa', () => {
  test('navegar y hacer scroll antes de decidir no dispara nada', async ({ page, meta }) => {
    await page.goto('/');
    await page.mouse.wheel(0, 3000);
    await page.goto('/blog');
    await page.goto('/scanner');
    await expect(bannerAccept(page)).toBeVisible();
    await expectNoMeta(page, meta);
  });

  test('"Aceptar todas" carga el pixel en la misma vista (sin recargar) y dispara PageView', async ({ page, meta }) => {
    await page.goto('/');
    await page.evaluate(() => ((window as unknown as { __e2eSameView: boolean }).__e2eSameView = true));
    await acceptAll(page);
    await expect.poll(() => meta.events('PageView').length, { message: meta.summary() }).toBeGreaterThan(0);
    expect(await page.evaluate(() => (window as unknown as { __e2eSameView?: boolean }).__e2eSameView), 'no debe recargar').toBe(true);
    expect(meta.scriptRequests.some((u) => /fbevents\.js/.test(u))).toBe(true);
    expect(meta.events('PageView')[0].params.id).toBe(PIXEL_ID);
    await expect.poll(async () => (await fbCookies(page.context())).map((c) => c.name)).toContain('_fbp');
    expectOnlyAllowedEvents(meta);
  });

  test('"Guardar mis preferencias" con solo Marketing activa el pixel', async ({ page, meta }) => {
    await page.goto('/');
    await openConfigure(page);
    await setSwitch(page, MARKETING, true);
    await savePrefs(page);
    await expect.poll(() => meta.events('PageView').length, { message: meta.summary() }).toBeGreaterThan(0);
  });

  test('con consentimiento, cada página nueva dispara PageView', async ({ page, meta }) => {
    await page.goto('/');
    await acceptAll(page);
    await expect.poll(() => meta.events('PageView').length).toBeGreaterThan(0);
    meta.reset();
    await page.goto('/blog');
    await expect.poll(() => meta.events('PageView').length, { message: meta.summary() }).toBe(1);
  });
});

test.describe('REQ-L-05 Categorías granulares', () => {
  test('al abrir por primera vez solo "Necesarias" está activada', async ({ page }) => {
    await page.goto('/');
    await openConfigure(page);
    await expect(categorySwitch(page, MARKETING)).toHaveAttribute('aria-checked', 'false');
    await expect(categorySwitch(page, ANALYTICS)).toHaveAttribute('aria-checked', 'false');
    await expect(categorySwitch(page, PREFERENCES)).toHaveAttribute('aria-checked', 'false');
  });
});

test.describe('REQ-L-12 Consentimiento anterior (v2) no vale para Marketing', () => {
  test('cookie-consent-v2 con marketing=true: el banner reaparece y no hay tráfico a Meta', async ({ page, meta }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('__e2e_v2')) {
        localStorage.setItem('cookie-consent-v2', JSON.stringify({ necessary: true, analytics: true, marketing: true, preferences: true }));
        sessionStorage.setItem('__e2e_v2', '1');
      }
    });
    await page.goto('/');
    await expect(bannerAccept(page)).toBeVisible();
    await expectNoMeta(page, meta);
  });
});
