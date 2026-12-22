/**
 * PIXEL — revocación (REQ-L-06, 07).
 * ESPERADO EN ROJO hasta que feat/meta-pixel esté implementado.
 */
import { test, expect, acceptAll, rejectAll, settingsLink, openSettings, categorySwitch, setSwitch, savePrefs, MARKETING, fbCookies, settle } from './meta';
import { mockScanApi } from '../helpers';
import { FAKE_SCAN_ID } from '../fixtures/scan';

const PAGES = ['/', '/scanner', `/results?id=${FAKE_SCAN_ID}`, '/blog/ransomware-empresas-colombia', '/contacto', '/politicas'];

test.describe('REQ-L-06 Reabrir configuración desde cualquier página', () => {
  for (const p of PAGES) {
    test(`enlace "Configurar cookies" en ${p} abre el modal con lo guardado`, async ({ page }) => {
      await mockScanApi(page);
      await page.goto('/');
      await acceptAll(page);
      await page.goto(p);
      await expect(settingsLink(page)).toBeVisible();
      await openSettings(page);
      await expect(categorySwitch(page, MARKETING)).toHaveAttribute('aria-checked', 'true');
    });
  }

  // /quiz/results/[id] es un Server Component que lee la BD (prisma.quizResponse) en el servidor:
  // no se puede interceptar con page.route. Solo corre con un id real y un servidor con BD
  // (lectura, sin escrituras): E2E_BASE_URL=http://localhost:3000 E2E_QUIZ_RESULT_ID=<id>.
  // Cobertura estática en tests/unit/pixel/meta-static.test.ts.
  test('enlace "Configurar cookies" en /quiz/results/[id]', async ({ page }) => {
    const id = process.env.E2E_QUIZ_RESULT_ID;
    test.skip(!id, 'requiere BD: definir E2E_QUIZ_RESULT_ID (y E2E_BASE_URL de un servidor con BD)');
    await page.goto('/');
    await acceptAll(page);
    await page.goto(`/quiz/results/${id}`);
    await expect(settingsLink(page)).toBeVisible();
    await openSettings(page);
    await expect(categorySwitch(page, MARKETING)).toHaveAttribute('aria-checked', 'true');
  });

  test('el enlace está en el footer (es) y se traduce (en: "Cookie settings")', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('footer').getByText(/^Configurar cookies$/)).toBeVisible();
    await page.getByRole('button', { name: 'Cambiar idioma' }).click().then(() => page.getByRole('option', { name: /English/ }).getByRole('button').click());
    await expect(page.locator('footer').getByText(/^Cookie settings$/)).toBeVisible();
  });

  test('/politicas#cookies tiene un botón propio para configurar cookies', async ({ page }) => {
    await page.goto('/politicas#cookies');
    await rejectAll(page);
    await page.waitForLoadState('networkidle');
    const btn = page.locator('#cookies').getByRole('button', { name: /Configurar cookies|configurar/i })
      .or(page.locator('#cookies').getByRole('link', { name: /Configurar cookies/i })).first();
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(page.getByRole('heading', { name: /Centro de preferencias de privacidad/ })).toBeVisible();
  });
});

test.describe('REQ-L-07 La revocación es inmediata y limpia _fbp/_fbc', () => {
  for (const how of ['Rechazar todas', 'toggle Marketing + Guardar'] as const) {
    test(`revocar con "${how}" detiene envíos y borra cookies`, async ({ page, context, meta }) => {
      await page.goto('/');
      await acceptAll(page);
      await expect.poll(() => meta.events('PageView').length, { message: meta.summary() }).toBeGreaterThan(0);
      const host = new URL(page.url()).hostname;
      await context.addCookies([{ name: '_fbc', value: 'fb.1.1700000000000.e2eclick', domain: host, path: '/' }]);

      await openSettings(page);
      if (how === 'Rechazar todas') {
        await page.getByRole('button', { name: 'Rechazar todas' }).last().click(); // 1 clic
      } else {
        await setSwitch(page, MARKETING, false); // 2 clics
        await savePrefs(page);
      }
      await settle(page);
      expect(await fbCookies(context), '_fbp/_fbc deben borrarse').toEqual([]);

      meta.reset();
      // mismo documento: el fbevents.js en memoria no debe seguir enviando
      await page.locator('a[aria-label="WhatsApp"]').click().catch(() => {});
      await settle(page, 800);
      for (const p of ['/blog', '/scanner', '/quienes-somos']) {
        await page.goto(p);
        await settle(page, 800);
      }
      expect(meta.tr, `envíos tras revocar: ${meta.summary()}`).toHaveLength(0);
      expect(meta.capi, 'CAPI tras revocar').toHaveLength(0);
      expect(await fbCookies(context)).toEqual([]);
    });
  }
});
