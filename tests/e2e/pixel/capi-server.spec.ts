/**
 * PIXEL — ruta CAPI del servidor (REQ-L-01.5, 12, 15, 17, 18, 23).
 * Requiere el dev server PROTEGIDO que arranca playwright.config.ts: server-guard intercepta
 * toda llamada a Meta/Brevo (se registra en .e2e/outbound.jsonl), DATABASE_URL inalcanzable y
 * META_CAPI_TOKEN falso. Con un servidor ajeno (E2E_BASE_URL / reutilizado) estos tests se saltan.
 */
import { test, expect, acceptAll, settle, serverGuardActive, metaOutbound, findCapiRouteFiles, ALLOWED_USER_DATA } from './meta';
import { mockLeadApi, mockScanApi, submitLeadGate } from '../helpers';
import { FAKE_SCAN, FAKE_SCAN_ID } from '../fixtures/scan';
import { createHash, randomUUID } from 'node:crypto';
import type { APIRequestContext, Page } from '@playwright/test';
import type { MetaTracker } from './meta';

test.describe.configure({ mode: 'serial' });

const sha = (s: string) => createHash('sha256').update(s.trim().toLowerCase()).digest('hex');
const NAME = 'NombreCapiE2E';
const POSITION = 'CargoCapiE2E';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Json = Record<string, unknown>;
const mapDeep = (o: unknown, fn: (k: string, v: unknown) => [string, unknown] | null): unknown =>
  Array.isArray(o)
    ? o.map((x) => mapDeep(x, fn))
    : o && typeof o === 'object'
      ? Object.fromEntries(
          Object.entries(o).flatMap(([k, v]) => {
            const r = fn(k, v);
            return r ? [[r[0], mapDeep(r[1], fn)]] : [];
          }),
        )
      : o;
/** Pone un event_id único (para correlacionar con lo capturado por el server-guard, ya que otros tests corren en paralelo). */
function withId(body: unknown) {
  const id = `e2e-${randomUUID()}`;
  return { id, body: mapDeep(body, (k, v) => (/^event_?id$/i.test(k) ? [k, id] : [k, v])) };
}
const outboundWith = (t0: number, id: string) => metaOutbound(t0).filter((e) => (e.body ?? '').includes(id));

/** Captura una llamada real del navegador a la ruta CAPI (con consentimiento). */
async function captureCapiSample(page: Page, meta: MetaTracker) {
  await page.goto('/scanner');
  await acceptAll(page);
  await settle(page, 2500);
  test.skip(meta.capi.length === 0, 'el navegador no llama a ninguna ruta CAPI');
  return meta.capi[0];
}

async function post(request: APIRequestContext, baseURL: string, path: string, body: unknown) {
  return request.post(path, { data: body, headers: { 'content-type': 'application/json', origin: baseURL } });
}

test('existe una ruta CAPI en src/app/api', () => {
  expect(findCapiRouteFiles(), 'ruta CAPI (o usar E2E_CAPI_PATH)').not.toEqual([]);
});

test.describe('con servidor protegido', () => {
  test.beforeEach(() => {
    test.skip(!serverGuardActive(), 'server-guard inactivo (servidor reutilizado / E2E_BASE_URL): no es seguro llamar APIs del servidor');
  });

  test('REQ-L-01/12 la ruta CAPI rechaza o ignora eventos sin consentimiento vigente', async ({ page, request, meta, baseURL }) => {
    const sample = await captureCapiSample(page, meta);
    const original = sample.json as Json;

    // Control positivo: el mismo evento con consentimiento sí sale (si no, el test sería vacío).
    let t0 = Date.now();
    const ctl = withId(original);
    const ok = await post(request, baseURL!, sample.path, ctl.body);
    await wait(1500);
    expect(ok.status(), 'control positivo').toBeLessThan(300);
    expect(outboundWith(t0, ctl.id).length, 'control positivo: con consentimiento debe llegar a Meta (interceptado)').toBeGreaterThan(0);

    const variants: Record<string, unknown> = {
      'sin campo de consentimiento': mapDeep(original, (k, v) => (/consent/i.test(k) ? null : [k, v])),
      'marketing=false': mapDeep(original, (k, v) => (k === 'marketing' ? [k, false] : [k, v])),
      'versión anterior (v2)': mapDeep(original, (k, v) => (k === 'version' ? [k, 'v2'] : [k, v])),
      'consentId inválido': mapDeep(original, (k, v) => (/^consent_?id$/i.test(k) ? [k, 'fb.1.123.456'] : [k, v])),
    };
    for (const [label, body] of Object.entries(variants)) {
      t0 = Date.now();
      const v = withId(body);
      const res = await post(request, baseURL!, sample.path, v.body);
      await wait(1500);
      expect(outboundWith(t0, v.id), `${label} (status ${res.status()}): no debe llamar a Meta`).toHaveLength(0);
    }

    // Sin Origin (o de otro origen): 403 y nada sale
    t0 = Date.now();
    const f = withId(original);
    const foreign = await request.post(sample.path, { data: f.body, headers: { origin: 'https://evil.example' } });
    await wait(1000);
    expect(foreign.status()).toBe(403);
    expect(outboundWith(t0, f.id)).toHaveLength(0);
  });

  test('REQ-L-18 la ruta CAPI descarta nombre, cargo, URL escaneada y puntaje aunque el cliente los mande', async ({ page, request, meta, baseURL }) => {
    const sample = await captureCapiSample(page, meta);
    const v = withId(sample.json);
    const tampered = {
      ...(v.body as Json),
      name: NAME,
      position: POSITION,
      email: 'qa-capi-e2e@example.com',
      user_data: { fn: sha(NAME), ln: sha(POSITION), em: sha('qa-capi-e2e@example.com'), ph: '573000000000' },
      customData: { name: NAME, position: POSITION, url: FAKE_SCAN.url, score: 55, scanId: FAKE_SCAN_ID },
      eventSourceUrl: `${baseURL}/results?id=${FAKE_SCAN_ID}&download=true`,
    };
    const t0 = Date.now();
    await post(request, baseURL!, sample.path, tampered);
    await wait(1500);
    const sent = outboundWith(t0, v.id);
    expect(sent.length, 'el evento (consentido) debe salir, saneado').toBeGreaterThan(0);
    for (const e of sent) checkMetaPayload(e.body ?? '', [NAME, POSITION, sha(NAME), sha(POSITION), 'qa-capi-e2e', sha('qa-capi-e2e@example.com'), FAKE_SCAN_ID, FAKE_SCAN.url]);
  });

  test('REQ-L-17/18 lo que el servidor envía a Meta en el flujo real: solo campos permitidos', async ({ page }) => {
    const t0 = Date.now();
    await mockScanApi(page);
    await mockLeadApi(page);
    await page.goto('/scanner');
    await acceptAll(page);
    await page.getByPlaceholder(/./).first().fill(FAKE_SCAN.url);
    await page.locator('form button[type="submit"]').first().click();
    await expect(page).toHaveURL(new RegExp(FAKE_SCAN_ID));
    await submitLeadGate(page, { name: NAME, position: POSITION });
    await page.locator('a[aria-label="WhatsApp"]').click();
    await settle(page, 2500);
    const sent = metaOutbound(t0);
    expect(sent.length, 'eventos CAPI enviados (interceptados)').toBeGreaterThan(0);
    for (const e of sent) checkMetaPayload(e.body ?? '', [NAME, POSITION, sha(NAME), sha(POSITION), FAKE_SCAN_ID, FAKE_SCAN.url]);
  });

  test('REQ-L-15 /api/lead sin acceptedData responde 400', async ({ request, baseURL }) => {
    // Seguro: BD inalcanzable y Brevo bloqueado por el server-guard.
    const res = await request.post('/api/lead', {
      headers: { origin: baseURL! },
      data: { name: 'x', position: 'y', email: 'qa-e2e-400@example.com', sector: 'tecnologia', scanId: FAKE_SCAN_ID, url: FAKE_SCAN.url, score: 55 },
    });
    expect(res.status()).toBe(400);
  });

  test('REQ-L-23 límite de frecuencia en la ruta CAPI (429)', async ({ request, baseURL }) => {
    const [route] = findCapiRouteFiles();
    let got429 = false;
    for (let i = 0; i < 80 && !got429; i++) {
      const r = await request.post(route, { data: { eventName: 'PageView', eventId: `e2e-rl-${i}-xxxxxxxx` }, headers: { origin: baseURL! } });
      got429 = r.status() === 429;
    }
    expect(got429, '429 tras ~60 peticiones/min').toBe(true);
  });
});

function checkMetaPayload(body: string, forbidden: string[]) {
  for (const f of forbidden) expect(body, `no debe enviar ${f}`).not.toContain(f);
  expect(body, 'el token no es el real').not.toMatch(/EAA[A-Za-z0-9]{20,}/);
  let parsed: { data?: { user_data?: Json; event_source_url?: string; event_name?: string; custom_data?: Json }[] } = {};
  try { parsed = JSON.parse(body); } catch { try { parsed = { data: JSON.parse(new URLSearchParams(body).get('data') ?? '[]') }; } catch {} }
  expect(parsed.data?.length, `payload CAPI legible: ${body.slice(0, 200)}`).toBeGreaterThan(0);
  for (const ev of parsed.data ?? []) {
    expect(['PageView', 'ViewContent', 'Lead', 'Contact']).toContain(ev.event_name);
    for (const k of Object.keys(ev.user_data ?? {})) expect(ALLOWED_USER_DATA, `user_data.${k} no permitido`).toContain(k);
    if (ev.event_source_url) expect(ev.event_source_url, 'event_source_url sin query').not.toContain('?');
    expect(JSON.stringify(ev.custom_data ?? {})).not.toMatch(/ejemplo-e2e|"score"|"name"|"position"/);
  }
}
