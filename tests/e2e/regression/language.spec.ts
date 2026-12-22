import { test, expect } from './fixtures';
import { presetConsent } from '../helpers';

test('cambio de idioma ES -> EN -> ES se aplica y persiste', async ({ page }) => {
  await presetConsent(page, 'none');
  await page.goto('/');
  const footer = page.locator('footer');
  await expect(footer.getByRole('heading', { name: 'Navegación' })).toBeVisible();

  await page.getByRole('button', { name: 'Cambiar idioma' }).click().then(() => page.getByRole('option', { name: /English/ }).getByRole('button').click());
  await expect(footer.getByRole('heading', { name: 'Navigation' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(await page.evaluate(() => localStorage.getItem('locale'))).toBe('en');

  await page.reload();
  await expect(footer.getByRole('heading', { name: 'Navigation' })).toBeVisible();

  await page.getByRole('button', { name: 'Change language' }).click();
  await page.getByRole('option', { name: /Español/ }).getByRole('button').click();
  await expect(footer.getByRole('heading', { name: 'Navegación' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
});

test('el banner de cookies se traduce al inglés', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('locale', 'en'));
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Accept all' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reject all' })).toBeVisible();
});
