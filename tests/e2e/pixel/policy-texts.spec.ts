/**
 * PIXEL — textos legales (REQ-L-03, 04, 05, 08, 09, 10, 11, 16).
 * ESPERADO EN ROJO hasta que se publiquen los textos de la sección 3 de requisitos-legales-pixel.md.
 */
import { test, expect, openConfigure, rejectAll, consentVersionFromSource } from './meta';
import { mockScanApi } from '../helpers';
import { FAKE_SCAN_ID } from '../fixtures/scan';
import type { Page } from '@playwright/test';

const cookiesText = async (page: Page) => (await page.locator('#cookies').textContent()) ?? '';
const toEnglish = (page: Page) => page.getByRole('button', { name: 'Cambiar idioma' }).click().then(() => page.getByRole('option', { name: /English/ }).getByRole('button').click());

test.describe('Política de Cookies (/politicas#cookies)', () => {
  test('REQ-L-03 no trata "continuar navegando" como consentimiento (es/en)', async ({ page }) => {
    await page.goto('/politicas');
    await rejectAll(page);
    const es = (await page.locator('body').textContent()) ?? '';
    expect(es).not.toContain('continuación de la navegación');
    expect(await cookiesText(page)).toMatch(/Seguir navegando, desplazarse por la página o cerrar el banner\s+no\s+constituye autorización/);
    expect(await cookiesText(page)).toContain('Configurar cookies');
    await toEnglish(page);
    const en = (await page.locator('body').textContent()) ?? '';
    expect(en).not.toContain('continuing browsing');
    expect(await cookiesText(page)).toMatch(/Continuing to browse, scrolling or closing the banner does\s+not\s+constitute authorization/);
  });

  test('REQ-L-08/09 identifica a Meta, CAPI, cookies y transferencia a EE. UU.; lista cerrada', async ({ page }) => {
    await page.goto('/politicas');
    const t = await cookiesText(page);
    for (const s of ['Meta Platforms', 'API de Conversiones', '_fbp', '_fbc', 'Estados Unidos']) expect(t, s).toContain(s);
    expect(t).not.toMatch(/sin limitarse a/i);
    for (const tool of ['Google Analytics', 'Google Tag Manager', 'LinkedIn Insight']) {
      if (t.includes(tool)) expect(t, `${tool} debe marcarse como no utilizada`).toMatch(new RegExp(`${tool}[^.]*no utilizad`, 'i'));
    }
    await toEnglish(page);
    const en = await cookiesText(page);
    for (const s of ['Meta Platforms', 'Conversions API', '_fbp', '_fbc', 'United States']) expect(en, s).toContain(s);
  });

  test('REQ-L-10 informa duración de cookies y conservación del registro de consentimiento', async ({ page }) => {
    await page.goto('/politicas');
    const t = await cookiesText(page);
    expect(t).toMatch(/90 días/);
    expect(t).toMatch(/dos años|2 años/);
  });

  test('REQ-L-11 versión y fecha de vigencia, iguales a CONSENT_VERSION', async ({ page }) => {
    await page.goto('/politicas');
    const t = await cookiesText(page);
    const m = t.match(/Versión\s+([\w.]+)\.?\s*Vigente desde (el )?\d{4}-\d{2}-\d{2}/);
    expect(m, 'encabezado "Versión X. Vigente desde AAAA-MM-DD"').not.toBeNull();
    const v = consentVersionFromSource();
    expect(v, 'constante CONSENT_VERSION en src/').not.toBeNull();
    expect(v!.replace(/^v/i, '')).toContain(m![1].replace(/\.$/, ''));
  });
});

test.describe('Banner y centro de preferencias', () => {
  test('REQ-L-04 la primera capa menciona Meta y publicidad (es/en) y enlaza la política', async ({ page }) => {
    await page.goto('/');
    const banner = page.locator('div.fixed', { has: page.getByRole('button', { name: 'Aceptar todas' }) }).last();
    await expect(banner).toContainText('Meta');
    await expect(banner).toContainText('publicidad');
    await expect(banner.getByRole('link', { name: /Política de cookies/ })).toHaveAttribute('href', '/politicas#cookies');
    await toEnglish(page);
    const bannerEn = page.locator('div.fixed', { has: page.getByRole('button', { name: 'Accept all' }) }).last();
    await expect(bannerEn).toContainText('Meta');
    await expect(bannerEn).toContainText('advertising');
  });

  test('REQ-L-05/09 Marketing nombra a Meta y EE. UU.; Analíticas no menciona Meta', async ({ page }) => {
    await page.goto('/');
    await openConfigure(page);
    await page.getByRole('button', { name: /Marketing y publicidad/ }).click();
    await page.getByRole('button', { name: /^Analíticas/ }).click();
    const modal = page.locator('div.fixed.inset-0').last();
    await expect(modal).toContainText(/Píxel de Meta/);
    await expect(modal).toContainText('EE. UU.');
    const analyticsDesc = await page.getByText(/^Nos permiten contar las visitas/).textContent().catch(() => null);
    if (analyticsDesc) expect(analyticsDesc).not.toContain('Meta');
  });
});

test.describe('Formulario de lead', () => {
  test('REQ-L-16 "términos y condiciones" lleva a un documento con ese título (o la casilla no existe)', async ({ page, context }) => {
    await mockScanApi(page);
    await page.goto(`/results?id=${FAKE_SCAN_ID}`);
    await rejectAll(page);
    const terms = page.locator('#lead-gate label').filter({ hasText: /términos y condiciones/i });
    if ((await terms.count()) === 0) return; // casilla eliminada: cumple
    const href = await terms.getByRole('link').first().getAttribute('href');
    expect(href, 'no debe enlazar a /politicas genérica').not.toBe('/politicas');
    const p = await context.newPage();
    await p.goto(href!);
    await expect(p.getByRole('heading', { name: /Términos y condiciones/i }).first()).toBeVisible();
  });
});
