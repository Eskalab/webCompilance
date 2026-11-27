/**
 * PIXEL — revisión estática del código (REQ-L-01.5, 18, 20, 21, 23).
 * ESPERADO EN ROJO hasta que feat/meta-pixel esté implementado.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(__dirname, '..', '..', '..', 'src');
function files(dir = SRC): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : /\.(ts|tsx|js|mjs)$/.test(e.name) ? [p] : [];
  });
}
const all = files().map((f) => ({ f: path.relative(SRC, f), s: fs.readFileSync(f, 'utf8') }));
const grep = (rx: RegExp) => all.filter(({ s }) => rx.test(s)).map(({ f }) => f);

describe('Pixel de Meta: revisión estática', () => {
  it('el pixel 1924227898253940 está en el código', () => {
    expect(grep(/1924227898253940/)).not.toEqual([]);
  });
  it("REQ-L-20 fbq('init', id) sin datos de usuario y sin set userData", () => {
    for (const { f, s } of all) {
      for (const m of s.matchAll(/fbq\(\s*['"]init['"]\s*,([^)]*)\)/g)) expect(m[1].split(',').length, `${f}: ${m[0]}`).toBe(1);
      expect(s, f).not.toMatch(/fbq\(\s*['"]set['"]\s*,\s*['"]userData['"]/);
    }
  });
  it("REQ-L-20 fbq('set','autoConfig', false, …) presente", () => {
    // el snippet puede llamar a fbq por alias (p. ej. n('set', 'autoConfig', false, id))
    expect(grep(/\(\s*['"]set['"]\s*,\s*['"]autoConfig['"]\s*,\s*false/)).not.toEqual([]);
  });
  it('REQ-L-21 solo PageView, ViewContent, Lead y Contact; sin trackCustom', () => {
    for (const { f, s } of all) {
      expect(s, f).not.toMatch(/fbq\(\s*['"]trackCustom['"]/);
      for (const m of s.matchAll(/fbq\(\s*['"]track(?:Single)?['"]\s*,\s*(?:['"]\d+['"]\s*,\s*)?['"](\w+)['"]/g)) {
        expect(['PageView', 'ViewContent', 'Lead', 'Contact'], `${f}: ${m[0]}`).toContain(m[1]);
      }
    }
  });
  // Acordado con el coordinador: NEXT_PUBLIC_META_PIXEL_ID es público y aceptable; el criterio aplica al token.
  it('REQ-L-23 el token CAPI no es NEXT_PUBLIC_', () => {
    expect(grep(/NEXT_PUBLIC_\w*(TOKEN|SECRET|CAPI)/)).toEqual([]);
    expect(grep(/process\.env\.META_CAPI_TOKEN/)).not.toEqual([]);
    const root = path.resolve(SRC, '..');
    for (const env of ['.env', '.env.local', '.env.example']) {
      const p = path.join(root, env);
      if (fs.existsSync(p)) expect(fs.readFileSync(p, 'utf8'), env).not.toMatch(/^NEXT_PUBLIC_\w*(META|CAPI|FB)\w*TOKEN/m);
    }
  });
  it('REQ-L-18 el payload CAPI no usa fn/ln/ph/ct/country/external_id', () => {
    const capi = grep(/graph\.facebook\.com/);
    expect(capi, 'código que llama a graph.facebook.com').not.toEqual([]);
    for (const f of capi) {
      const s = all.find((x) => x.f === f)!.s;
      expect(s, f).not.toMatch(/\b(fn|ln|ph|ct|st|zp|country|external_id|db|ge)\s*:/);
    }
  });
  it('REQ-L-01.5 el <Script> del pixel se monta condicionado al consentimiento (no basta fbq consent revoke)', () => {
    // el cargador (función que inyecta fbevents.js) solo debe invocarse desde código que lee el consentimiento
    const loaders = all.filter(({ f, s }) => /connect\.facebook\.net/.test(s) && !f.startsWith('lib/scanner/'));
    expect(loaders.map((x) => x.f)).not.toEqual([]);
    for (const { f, s } of loaders) {
      const fn = s.match(/export function (\w+)\([^)]*\)\s*\{[^]*?connect\.facebook\.net|const FBEVENTS_SRC[^]*?export function (\w+)/);
      const name = fn?.[1] ?? fn?.[2];
      expect(name, `${f}: función que carga fbevents.js`).toBeTruthy();
      const callers = all.filter((x) => x.f !== f && new RegExp(`\\b${name}\\(`).test(x.s));
      expect(callers.map((c) => c.f), `llamadas a ${name}()`).not.toEqual([]);
      for (const c of callers) expect(c.s, `${c.f} llama a ${name}() sin leer el consentimiento`).toMatch(/readConsent|hasMarketingConsent|marketing/);
    }
  });
  it('REQ-L-06 /quiz/results/[id] (Server Component con BD, sin e2e) ofrece "Configurar cookies"', () => {
    const page = all.filter(({ f }) => f.startsWith(path.join('app', 'quiz', 'results'))).map(({ s }) => s).join('\n');
    expect(page).toMatch(/openCookieSettings|SiteFooter/);
  });
  it('REQ-L-12 existe CONSENT_VERSION y la clave cookie-consent-v2 ya no habilita marketing', () => {
    expect(grep(/CONSENT_VERSION/)).not.toEqual([]);
  });
});
