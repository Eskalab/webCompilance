/**
 * Utilidades para los tests del Pixel de Meta + CAPI.
 * - Ninguna petición sale a Meta: connect.facebook.net se sirve con un stub local
 *   (o, con E2E_REAL_FBEVENTS=1, se deja pasar SOLO fbevents.js para probar el script real),
 *   y facebook.com/tr, graph.facebook.com y cualquier otro host de Meta se interceptan y registran.
 * - wa.me se intercepta (no se abre WhatsApp real).
 */
import { test as base, expect, type BrowserContext, type Page, type Request } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

export const PIXEL_ID = '1924227898253940';
export const ALLOWED_EVENTS = ['PageView', 'ViewContent', 'Lead', 'Contact'];
export const ALLOWED_USER_DATA = ['em', 'fbp', 'fbc', 'client_ip_address', 'client_user_agent'];
const KNOWN_APIS = /^\/api\/(lead|scan|pdf|geo|quiz)(\/|$)/;
const CAPI_RE = process.env.E2E_CAPI_PATH
  ? new RegExp('^' + process.env.E2E_CAPI_PATH.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  : /^\/api\/.*(meta|capi|conversion|fb|facebook|pixel|track|event)/i;
const CONSENT_API_RE = /^\/api\/.*consent/i;

const STUB = fs.readFileSync(path.join(__dirname, '..', 'support', 'fbevents-stub.js'), 'utf8');

export interface TrHit { url: string; ev: string; params: Record<string, string>; raw: string; at: number }
export interface ApiHit { path: string; method: string; body: string; json: unknown; at: number }

export class MetaTracker {
  scriptRequests: string[] = [];
  tr: TrHit[] = [];
  graph: string[] = [];
  otherMeta: string[] = [];
  capi: ApiHit[] = [];
  consentApi: ApiHit[] = [];
  unknownApi: ApiHit[] = [];

  reset() {
    this.scriptRequests = []; this.tr = []; this.graph = []; this.otherMeta = [];
    this.capi = []; this.consentApi = []; this.unknownApi = [];
  }
  events(name?: string) { return this.tr.filter((h) => !name || h.ev === name); }
  /** Cualquier tráfico del navegador hacia Meta. */
  anyMetaTraffic() { return this.scriptRequests.length + this.tr.length + this.graph.length + this.otherMeta.length; }
  summary() {
    return JSON.stringify({ scripts: this.scriptRequests, tr: this.tr.map((t) => t.ev), graph: this.graph, other: this.otherMeta, capi: this.capi.map((c) => c.path) }, null, 1);
  }
  capiMentions(event: string) { return this.capi.filter((c) => c.body.includes(event)); }
}

function parseParams(req: Request) {
  const u = new URL(req.url());
  const params: Record<string, string> = {};
  u.searchParams.forEach((v, k) => (params[k] = v));
  const body = req.postData();
  if (body && /^[^{[]/.test(body)) new URLSearchParams(body).forEach((v, k) => (params[k] = v));
  return { params, raw: decodeURIComponent(req.url() + ' ' + (body ?? '')) };
}

function toHit(req: Request): ApiHit {
  const body = req.postData() ?? '';
  let json: unknown = null;
  try { json = JSON.parse(body); } catch {}
  return { path: new URL(req.url()).pathname, method: req.method(), body, json, at: Date.now() };
}

export async function installMetaInterceptor(context: BrowserContext, tracker: MetaTracker) {
  await context.route(
    (u) => /(^|\.)facebook\.net$/.test(u.hostname),
    async (route) => {
      tracker.scriptRequests.push(route.request().url());
      if (process.env.E2E_REAL_FBEVENTS && /fbevents\.js|signals\/config/.test(route.request().url())) return route.continue();
      return route.fulfill({ status: 200, contentType: 'application/javascript', body: STUB });
    },
  );
  await context.route(
    (u) => /(^|\.)(facebook\.com|fbcdn\.net|instagram\.com)$/.test(u.hostname),
    async (route) => {
      const req = route.request();
      const u = new URL(req.url());
      if (/^\/tr\/?$/.test(u.pathname)) {
        const { params, raw } = parseParams(req);
        tracker.tr.push({ url: req.url(), ev: params.ev ?? '', params, raw, at: Date.now() });
        return route.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64') });
      }
      if (u.hostname.startsWith('graph.')) tracker.graph.push(req.url());
      else tracker.otherMeta.push(req.url());
      return route.fulfill({ status: 204, body: '' });
    },
  );
  await context.route(
    (u) => /(^|\.)(wa\.me|whatsapp\.com)$/.test(u.hostname),
    (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>wa.me (e2e)</body></html>' }),
  );
  // Sin server-guard (servidor ajeno/reutilizado, p. ej. E2E_BASE_URL) las rutas propias de CAPI y de
  // registro de consentimiento (y /api/lead, /api/quiz) se responden en el navegador: nunca se llega a Meta ni a la BD real.
  if (!serverGuardActive()) {
    await context.route(
      (u) =>
        /^\/api\/(lead|quiz)(\/|$)/.test(u.pathname) ||
        (u.pathname.startsWith('/api/') && !KNOWN_APIS.test(u.pathname) && (CAPI_RE.test(u.pathname) || CONSENT_API_RE.test(u.pathname))),
      (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"e2e":"stubbed"}' }),
    );
  }
  // Observa las llamadas del navegador a rutas API propias nuevas.
  context.on('request', (req) => {
    let u: URL;
    try { u = new URL(req.url()); } catch { return; }
    if (!u.pathname.startsWith('/api/') || KNOWN_APIS.test(u.pathname)) return;
    if (CONSENT_API_RE.test(u.pathname)) tracker.consentApi.push(toHit(req));
    else if (CAPI_RE.test(u.pathname)) tracker.capi.push(toHit(req));
    else tracker.unknownApi.push(toHit(req));
  });
}

export const test = base.extend<{ meta: MetaTracker }>({
  meta: async ({ context }, provide) => {
    const tracker = new MetaTracker();
    await installMetaInterceptor(context, tracker);
    await provide(tracker);
  },
});
export { expect };

// ---------- Acciones de consentimiento (por UI, independientes de cómo se guarde) ----------

const ACCEPT = /^(Aceptar todas|Accept all)$/;
const REJECT = /^(Rechazar todas|Reject all)$/;
const CONFIGURE = /^(Configurar|Manage preferences)$/;
const SAVE = /^(Guardar mis preferencias|Save my preferences)$/;
export const SETTINGS_LINK = /^(Configurar cookies|Cookie settings)$/;

export const bannerAccept = (page: Page) => page.getByRole('button', { name: ACCEPT }).first();
export async function acceptAll(page: Page) { await bannerAccept(page).click(); }
export async function rejectAll(page: Page) { await page.getByRole('button', { name: REJECT }).first().click(); }
export async function openConfigure(page: Page) { await page.getByRole('button', { name: CONFIGURE }).first().click(); }
export async function savePrefs(page: Page) { await page.getByRole('button', { name: SAVE }).click(); }

/** Switch de una categoría del centro de preferencias, por el nombre visible (es) de la fila. */
export function categorySwitch(page: Page, label: string) {
  return page
    .locator('div')
    .filter({ has: page.getByText(label, { exact: true }) })
    .filter({ has: page.getByRole('switch') })
    .last() // la fila (el div más interno que contiene nombre + switch)
    .getByRole('switch');
}
export const MARKETING = 'Marketing y publicidad';
export const ANALYTICS = 'Analíticas';
export const PREFERENCES = 'Preferencias';

export async function setSwitch(page: Page, name: string, on: boolean) {
  const sw = categorySwitch(page, name);
  if ((await sw.getAttribute('aria-checked')) !== String(on)) await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', String(on));
}

/** Enlace "Configurar cookies" (footer o elemento fijo). */
export function settingsLink(page: Page) {
  return page.getByRole('link', { name: SETTINGS_LINK }).or(page.getByRole('button', { name: SETTINGS_LINK })).first();
}

/** Abre el centro de preferencias desde el enlace (espera la hidratación: el footer viene del SSR). */
export async function openSettings(page: Page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  const link = settingsLink(page);
  await expect(link).toBeVisible();
  await expect(async () => {
    await link.click();
    await expect(page.getByRole('heading', { name: /Centro de preferencias de privacidad|Privacy preference center/ })).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
}

export async function fbCookies(context: BrowserContext) {
  return (await context.cookies()).filter((c) => c.name === '_fbp' || c.name === '_fbc');
}
export const fbqDefined = (page: Page) => page.evaluate(() => typeof (window as unknown as { fbq?: unknown }).fbq !== 'undefined');
export const metaStub = (page: Page) =>
  page.evaluate(() => (window as unknown as { __metaStub?: { calls: unknown[][]; pixels: Record<string, { ud: unknown }>; autoConfig: Record<string, unknown>; autoConfigBeforeInit: Record<string, boolean> } }).__metaStub ?? null);

/** Espera un rato para dar oportunidad a que se disparen (o no) peticiones. */
export async function settle(page: Page, ms = 1500) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(ms);
}

/** Solo eventos permitidos; nunca ud[...] ni eventos automáticos (REQ-L-20/21). */
export function expectOnlyAllowedEvents(meta: MetaTracker) {
  for (const h of meta.tr) {
    expect(ALLOWED_EVENTS, `evento no permitido: ${h.ev}`).toContain(h.ev);
    expect(Object.keys(h.params).filter((k) => k.startsWith('ud[')), `ud[] en ${h.ev}`).toEqual([]);
  }
}

// ---------- Servidor protegido (tests/e2e/support/server-guard.mjs) ----------
const E2E_DIR = path.resolve(__dirname, '..', '..', '..', '.e2e');
export function serverGuardActive() {
  try {
    // cada proceso del dev server (npm, next, workers) que cargó el guard deja su pid
    const pids = fs.readFileSync(path.join(E2E_DIR, 'server-guard.pids'), 'utf8').split('\n').filter(Boolean).map(Number);
    // vivo y realmente arrancado con el guard (evita pids reciclados de corridas anteriores)
    return pids.some((pid) => {
      try { return fs.readFileSync(`/proc/${pid}/environ`, 'utf8').includes('server-guard.mjs'); } catch { return false; }
    });
  } catch {
    return false;
  }
}
export function outboundSince(ts: number): { ts: number; url: string; method: string; body: string | null }[] {
  try {
    return fs
      .readFileSync(path.join(E2E_DIR, 'outbound.jsonl'), 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l))
      .filter((e) => e.ts >= ts);
  } catch {
    return [];
  }
}
export const metaOutbound = (ts: number) => outboundSince(ts).filter((e) => /facebook/i.test(e.url));

/** Ruta CAPI declarada en src/app/api (para revisión estática y llamadas directas). */
export function findCapiRouteFiles(): string[] {
  const root = path.resolve(__dirname, '..', '..', '..', 'src', 'app', 'api');
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/^route\.(ts|js)$/.test(e.name)) {
        const rel = '/' + path.relative(path.resolve(root, '..'), path.dirname(p)).split(path.sep).join('/');
        if (CAPI_RE.test(rel + '/') || /graph\.facebook\.com/.test(fs.readFileSync(p, 'utf8'))) out.push(rel);
      }
    }
  };
  walk(root);
  return out;
}

/** CONSENT_VERSION declarada en el código (REQ-L-11/12). */
export function consentVersionFromSource(): string | null {
  const root = path.resolve(__dirname, '..', '..', '..', 'src');
  const rx = /CONSENT_VERSION\s*(?::\s*\w+\s*)?=\s*['"`]([^'"`]+)['"`]/;
  const walk = (d: string): string | null => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { const r = walk(p); if (r) return r; }
      else if (/\.(ts|tsx)$/.test(e.name)) { const m = fs.readFileSync(p, 'utf8').match(rx); if (m) return m[1]; }
    }
    return null;
  };
  return walk(root);
}
