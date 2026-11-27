import { test, expect } from './fixtures';
import { MAIN_ROUTES, isIgnorableConsoleError, presetConsent } from '../helpers';

test.describe('Rutas principales', () => {
  for (const route of MAIN_ROUTES) {
    test(`${route} responde 200, tiene título y header/footer`, async ({ page }) => {
      await presetConsent(page, 'none'); // el banner no tapa nada
      const res = await page.goto(route);
      expect(res?.status(), `status de ${route}`).toBe(200);
      await expect(page).toHaveTitle(/\S/);
      await expect(page.locator('header').first()).toBeVisible();
      await expect(page.locator('footer').first()).toBeAttached();
    });
  }

  test('home carga sin errores de consola ni excepciones', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && !isIgnorableConsoleError(m.text())) errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('ruta inexistente responde 404', async ({ page }) => {
    const res = await page.goto('/ruta-que-no-existe-e2e');
    expect(res?.status()).toBe(404);
  });
});
