import { test, expect } from './fixtures';
import { mockLeadApi, mockScanApi, presetConsent, submitLeadGate } from '../helpers';
import { FAKE_SCAN_ID } from '../fixtures/scan';

// /api/scan y /api/scan/[id] usan Neon + crawler: se interceptan con un escaneo falso.
// /api/lead escribe en BD y envía a Brevo: siempre interceptado.

test('formulario del escáner -> /results (API mockeada)', async ({ page }) => {
  await presetConsent(page, 'none');
  await mockScanApi(page);
  await page.goto('/scanner');
  await page.getByPlaceholder(/./).first().fill('ejemplo-e2e.com');
  await page.locator('form button[type="submit"]').first().click();
  await expect(page).toHaveURL(new RegExp(`/results\\?id=${FAKE_SCAN_ID}`));
  await expect(page.locator('#lead-gate')).toBeVisible();
});

test('LeadGate envía /api/lead (interceptado) y desbloquea el resultado', async ({ page }) => {
  await presetConsent(page, 'none');
  await mockScanApi(page);
  const calls = await mockLeadApi(page);
  await page.goto(`/results?id=${FAKE_SCAN_ID}`);
  await submitLeadGate(page);
  await expect(page.locator('#lead-gate')).toBeHidden();
  expect(calls).toHaveLength(1);
  const body = calls[0].postDataJSON();
  expect(body).toMatchObject({ email: 'qa-e2e@example.com', scanId: FAKE_SCAN_ID, score: 55 });
  // resultado desbloqueado: se ve el puntaje
  await expect(page.getByText('55', { exact: true }).first()).toBeVisible();
});
