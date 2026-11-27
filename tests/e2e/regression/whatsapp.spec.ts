import { test, expect } from './fixtures';
import { WHATSAPP_PHONE, presetConsent } from '../helpers';

test('botón flotante de WhatsApp apunta a wa.me con el número de TDE', async ({ page }) => {
  await presetConsent(page, 'none');
  await page.goto('/');
  const btn = page.locator('a[aria-label="WhatsApp"]');
  await expect(btn).toBeVisible();
  const href = await btn.getAttribute('href');
  expect(href).toMatch(new RegExp(`^https://wa\\.me/${WHATSAPP_PHONE}(\\?|$)`));
  await expect(btn).toHaveAttribute('target', '_blank');
  await expect(btn).toHaveAttribute('rel', /noopener/);
});
