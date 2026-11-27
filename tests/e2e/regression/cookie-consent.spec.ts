import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';
import { readStoredConsent } from '../helpers';

// El texto del banner cambia con feat/meta-pixel (REQ-L-04): se identifica por sus botones.
const banner = (page: Page) => page.getByRole('button', { name: 'Rechazar todas', exact: true }).first();
const stored = (page: Page) => readStoredConsent(page);

test.describe('Banner de cookies', () => {
  test('aparece la primera vez', async ({ page }) => {
    await page.goto('/');
    await expect(banner(page)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Política de cookies' })).toHaveAttribute('href', '/politicas#cookies');
  });

  test('"Aceptar todas" lo oculta, guarda todo en true y no reaparece al recargar', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Aceptar todas' }).click();
    await expect(banner(page)).toBeHidden();
    expect((await stored(page))).toMatchObject({ necessary: true, analytics: true, marketing: true, preferences: true });
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(banner(page)).toBeHidden();
  });

  test('"Rechazar todas" lo oculta, guarda solo necesarias y no reaparece al recargar', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Rechazar todas' }).click();
    await expect(banner(page)).toBeHidden();
    expect((await stored(page))).toMatchObject({ necessary: true, analytics: false, marketing: false, preferences: false });
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(banner(page)).toBeHidden();
  });

  test('modal "Configurar" abre, permite activar una categoría y guarda', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Configurar', exact: true }).click();
    const modal = page.getByRole('heading', { name: 'Centro de preferencias de privacidad' });
    await expect(modal).toBeVisible();
    // 4 switches: necesarias (deshabilitado, siempre on), preferencias, analíticas, marketing
    const switches = page.getByRole('switch');
    await expect(switches).toHaveCount(4);
    await expect(switches.nth(0)).toBeDisabled();
    await expect(switches.nth(0)).toHaveAttribute('aria-checked', 'true');
    // activar marketing (última fila)
    await switches.nth(3).click();
    await expect(switches.nth(3)).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: 'Guardar mis preferencias', exact: true }).click();
    await expect(modal).toBeHidden();
    await expect(banner(page)).toBeHidden();
    const prefs = (await stored(page));
    expect(prefs).toMatchObject({ necessary: true, marketing: true, analytics: false, preferences: false });
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(banner(page)).toBeHidden();
  });
});
