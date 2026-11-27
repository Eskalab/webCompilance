/**
 * PIXEL — eventos Lead / Contact / ViewContent y minimización (REQ-L-14, 15, 17, 19, 20, 21, 22).
 * ESPERADO EN ROJO hasta que feat/meta-pixel esté implementado.
 * /api/lead siempre interceptado (sin Brevo ni BD); /api/scan con escaneo falso.
 */
import { test, expect, PIXEL_ID, acceptAll, rejectAll, settle, expectOnlyAllowedEvents, metaStub, type MetaTracker } from './meta';
import { mockLeadApi, mockScanApi, submitLeadGate, OPTIONAL_CONSENT_LABEL } from '../helpers';
import { FAKE_SCAN, FAKE_SCAN_ID } from '../fixtures/scan';
import type { Request } from '@playwright/test';

const NAME = 'NombreSecretoE2E';
const POSITION = 'CargoSecretoE2E';
const EMAIL = 'qa-pixel-e2e@example.com';

/**
 * Señales de Lead: evento Pixel, llamada a la ruta CAPI con "Lead", o (diseño actual de
 * feat/meta-pixel) /api/lead con prueba de consentimiento + event_id para que el servidor envíe CAPI.
 */
function leadSignals(meta: MetaTracker, leadCalls: Request[] = []) {
  const viaLeadApi = leadCalls.filter((r) => /consent/i.test(r.postData() ?? '') && /event_?id/i.test(r.postData() ?? '')).length;
  return meta.events('Lead').length + meta.capiMentions('Lead').length + viaLeadApi;
}

function expectNoPersonalData(meta: MetaTracker, forbidden: string[]) {
  const blobs = [...meta.tr.map((t) => t.raw), ...meta.capi.map((c) => decodeURIComponent(c.body))];
  for (const b of blobs) for (const f of forbidden) expect(b, `"${f}" enviado a Meta/CAPI`).not.toContain(f);
}

test.describe('Lead (REQ-L-14, 15, 18, 22)', () => {
  test('con consentimiento: enviar el LeadGate dispara Lead, sin nombre/cargo ni ud[em]', async ({ page, meta }) => {
    await mockScanApi(page);
    const leadCalls = await mockLeadApi(page);
    await page.goto(`/results?id=${FAKE_SCAN_ID}`);
    await acceptAll(page);
    await settle(page);
    await submitLeadGate(page, { name: NAME, position: POSITION, email: EMAIL });
    await expect.poll(() => leadSignals(meta, leadCalls), { message: meta.summary() }).toBeGreaterThan(0);
    expect(leadCalls).toHaveLength(1);
    expectNoPersonalData(meta, [NAME, POSITION]);
    // sin la casilla publicitaria el Pixel de navegador no envía el correo
    for (const t of meta.tr) expect(t.raw).not.toContain(EMAIL);
    expectOnlyAllowedEvents(meta);
  });

  test('sin consentimiento ("Rechazar"): no hay Lead ni CAPI, pero el lead se envía', async ({ page, meta }) => {
    await mockScanApi(page);
    const leadCalls = await mockLeadApi(page);
    await page.goto(`/results?id=${FAKE_SCAN_ID}`);
    await rejectAll(page);
    await submitLeadGate(page);
    await expect(page.locator('#lead-gate')).toBeHidden();
    await settle(page);
    expect(leadCalls).toHaveLength(1);
    expect(leadSignals(meta, leadCalls), 'sin prueba de consentimiento ni event_id hacia /api/lead').toBe(0);
    expect(meta.anyMetaTraffic(), meta.summary()).toBe(0);
    expect(meta.capi).toHaveLength(0);
  });

  test('sin decisión en el banner: no hay Lead', async ({ page, meta }) => {
    await mockScanApi(page);
    const leadCalls = await mockLeadApi(page);
    await page.goto(`/results?id=${FAKE_SCAN_ID}`);
    await submitLeadGate(page);
    await settle(page);
    expect(leadSignals(meta, leadCalls)).toBe(0);
    expect(meta.anyMetaTraffic(), meta.summary()).toBe(0);
  });

  test('REQ-L-14 casilla opcional de Meta: existe, desmarcada, y no bloquea "Desbloquear"', async ({ page }) => {
    await mockScanApi(page);
    await page.goto(`/results?id=${FAKE_SCAN_ID}`);
    await rejectAll(page);
    const gate = page.locator('#lead-gate');
    const optional = gate.locator('label').filter({ hasText: OPTIONAL_CONSENT_LABEL }).filter({ has: page.locator('input[type="checkbox"]') });
    await expect(optional).toHaveCount(1);
    await expect(optional).toContainText('Meta Platforms');
    await expect(optional).toContainText(/Estados Unidos|EE\. ?UU\./);
    await expect(optional.locator('input[type="checkbox"]')).not.toBeChecked();
    await expect(optional.getByRole('link')).toHaveAttribute('href', /\/politicas#cookies/);
    // marcar solo las obligatorias habilita el botón
    const inputs = gate.locator('input[type="text"]');
    await inputs.nth(0).fill('A'); await inputs.nth(1).fill('B');
    await gate.locator('input[type="email"]').fill(EMAIL);
    await gate.locator('select').selectOption({ index: 1 });
    const labels = gate.locator('label').filter({ has: page.locator('input[type="checkbox"]') });
    for (let i = 0; i < (await labels.count()); i++) {
      if (!OPTIONAL_CONSENT_LABEL.test((await labels.nth(i).textContent()) ?? '')) await labels.nth(i).locator('input').check();
    }
    await expect(gate.locator('button[type="submit"]')).toBeEnabled();
  });

  test('REQ-L-15 el formulario envía las casillas a /api/lead', async ({ page }) => {
    await mockScanApi(page);
    const calls = await mockLeadApi(page);
    await page.goto(`/results?id=${FAKE_SCAN_ID}`);
    await rejectAll(page);
    await submitLeadGate(page, { ads: true });
    await expect.poll(() => calls.length).toBe(1);
    const body = calls[0].postDataJSON();
    expect(body.acceptedData).toBe(true);
    expect(body.acceptedAdsMeta).toBe(true);
  });

  test('REQ-L-22 el quiz no dispara Lead aunque haya consentimiento', async ({ page, meta }) => {
    await page.route('**/api/quiz', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'e2e', score: 50, level: 'medio' }) }));
    await page.goto('/quiz');
    await acceptAll(page);
    for (let i = 0; i < 10; i++) {
      const form = page.locator('form input[type="email"]');
      if (await form.isVisible().catch(() => false)) break;
      await page.locator('div.space-y-3 > button').first().click();
      await page.locator('button.flex-1').last().click();
    }
    await page.locator('form input').first().fill(NAME);
    await page.locator('form input[type="email"]').fill(EMAIL);
    await page.locator('form button[type="submit"]').click();
    await settle(page);
    expect(leadSignals(meta), meta.summary()).toBe(0);
    expectOnlyAllowedEvents(meta);
    expectNoPersonalData(meta, [NAME, EMAIL]);
  });
});

test.describe('Contact al clic en WhatsApp (REQ-L-19)', () => {
  test('botón flotante: Contact sin href ni texto del mensaje', async ({ page, meta }) => {
    await page.goto('/');
    await acceptAll(page);
    await expect.poll(() => meta.events('PageView').length).toBeGreaterThan(0);
    await page.locator('a[aria-label="WhatsApp"]').click();
    await expect.poll(() => meta.events('Contact').length + meta.capiMentions('Contact').length, { message: meta.summary() }).toBeGreaterThan(0);
    for (const c of meta.events('Contact')) {
      expect(c.raw).not.toMatch(/wa\.me|text=|asesor[ií]a sobre cumplimiento/i);
      expect(c.params.id).toBe(PIXEL_ID);
    }
    expectNoPersonalData(meta, ['wa.me', 'me gustaría recibir asesoría']);
    expectOnlyAllowedEvents(meta);
  });

  test('sin consentimiento el clic en WhatsApp no envía nada', async ({ page, meta }) => {
    await page.goto('/');
    await rejectAll(page);
    await page.locator('a[aria-label="WhatsApp"]').click();
    await settle(page);
    expect(meta.anyMetaTraffic(), meta.summary()).toBe(0);
    expect(meta.capi).toHaveLength(0);
  });

  test('/contacto con campos llenos: Contact no lleva lo escrito', async ({ page, meta }) => {
    await page.goto('/contacto');
    await acceptAll(page);
    await page.getByPlaceholder('Tu nombre').fill(NAME);
    await page.getByPlaceholder(/Tu empresa/).fill('EmpresaSecretaE2E');
    await page.getByPlaceholder(/En qué podemos ayudarte/).fill('MensajeSecretoE2E');
    await page.getByRole('link', { name: /ENVIAR POR WHATSAPP/ }).click();
    await settle(page);
    expectNoPersonalData(meta, [NAME, 'EmpresaSecretaE2E', 'MensajeSecretoE2E', 'wa.me', 'text=']);
    expectOnlyAllowedEvents(meta);
  });
});

test.describe('Minimización (REQ-L-17, 20, 21)', () => {
  test('REQ-L-17 flujo /scanner -> /results?id -> WhatsApp: nada lleva el id, el dominio ni query strings', async ({ page, meta }) => {
    await mockScanApi(page);
    await mockLeadApi(page);
    await page.goto('/scanner');
    await acceptAll(page);
    await page.getByPlaceholder(/./).first().fill(FAKE_SCAN.url);
    await page.locator('form button[type="submit"]').first().click();
    await expect(page).toHaveURL(/\/results\?id=/);
    await expect(page.locator('#lead-gate')).toBeVisible();
    await submitLeadGate(page);
    await page.locator('a[aria-label="WhatsApp"]').click();
    await settle(page);
    expectNoPersonalData(meta, [FAKE_SCAN_ID, FAKE_SCAN.url, 'download=', 'text=']);
    for (const t of meta.tr) {
      for (const k of ['dl', 'rl']) if (t.params[k]) expect(t.params[k], `${t.ev} ${k} con query string`).not.toContain('?');
      for (const [k, v] of Object.entries(t.params)) if (k.startsWith('cd[')) expect(v).not.toMatch(/\b55\b|ejemplo-e2e/);
    }
    for (const c of meta.capi) {
      const m = c.body.match(/"event_source_url"\s*:\s*"([^"]*)"/);
      if (m) expect(m[1], 'event_source_url sin parámetros').not.toContain('?');
    }
    expectOnlyAllowedEvents(meta);
  });

  test('REQ-L-17 ViewContent del escáner sin URL escaneada, puntaje ni scanId', async ({ page, meta }) => {
    await page.goto('/scanner');
    await acceptAll(page);
    await expect.poll(() => meta.events('ViewContent').length + meta.capiMentions('ViewContent').length, { message: meta.summary() }).toBeGreaterThan(0);
    for (const v of meta.events('ViewContent')) expect(Object.keys(v.params).filter((k) => /content_ids|content_name/.test(k)).map((k) => v.params[k]).join(' ')).not.toMatch(/https?:|\d{2,}/);
  });

  test('REQ-L-20 init sin datos de usuario, sin set userData y autoConfig=false antes de init', async ({ page, meta }) => {
    test.skip(!!process.env.E2E_REAL_FBEVENTS, 'requiere el stub para inspeccionar las llamadas fbq');
    await page.goto('/');
    await acceptAll(page);
    await expect.poll(() => meta.events('PageView').length).toBeGreaterThan(0);
    const stub = await metaStub(page);
    expect(stub, 'fbq no se cargó').not.toBeNull();
    const inits = stub!.calls.filter((c) => c[0] === 'init');
    expect(inits).toHaveLength(1);
    expect(inits[0][1]).toBe(PIXEL_ID);
    expect(inits[0].length, "fbq('init', id) sin tercer argumento").toBe(2);
    expect(stub!.calls.some((c) => c[0] === 'set' && c[1] === 'userData')).toBe(false);
    expect(stub!.autoConfig[PIXEL_ID], "fbq('set','autoConfig',false,id)").toBe(false);
    expect(stub!.autoConfigBeforeInit[PIXEL_ID], 'autoConfig antes de init').toBe(true);
    const eventName = (t: unknown[]) => (t[0] === 'trackSingle' || t[0] === 'trackSingleCustom' ? t[2] : t[1]);
    for (const t of stub!.calls.filter((call) => /^track/.test(String(call[0])))) {
      expect(['PageView', 'ViewContent', 'Lead', 'Contact']).toContain(String(eventName(t)));
    }
  });

  test('REQ-L-21 el quiz no envía respuestas ni eventos personalizados', async ({ page, meta }) => {
    await page.goto('/quiz');
    await acceptAll(page);
    await page.locator('div.space-y-3 > button').first().click();
    await page.locator('button.flex-1').last().click();
    await settle(page);
    expectOnlyAllowedEvents(meta);
    for (const t of meta.tr) expect(Object.keys(t.params).filter((k) => k.startsWith('cd['))).toEqual([]);
  });
});
