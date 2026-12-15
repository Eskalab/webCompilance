import { describe, it, expect, vi, afterEach } from 'vitest';
import { dataRightsCheck } from '@/lib/scanner/checks/data-rights';
import { findReachableUrl } from '@/lib/reachable';
import type { ScanContext } from '@/lib/scanner/types';

const LONG = 'x'.repeat(300);

function ctx(over: Partial<ScanContext> = {}): ScanContext {
  return {
    url: 'https://www.ejemplo.gov.co/', html: '', robotsTxt: '', sitemapUrls: [],
    privacyPolicyContent: `<p>Política de privacidad del sitio. ${LONG}</p>`,
    privacyPolicyUrl: 'https://www.ejemplo.gov.co/privacidad',
    allLinks: [], fetchErrors: [], responseHeaders: {}, tlsProbe: null,
    ...over,
  };
}

describe('data_rights con otros documentos de la política', () => {
  it('sin documentos extra y sin derechos: fail (comportamiento previo)', async () => {
    expect((await dataRightsCheck.run(ctx())).status).toBe('fail');
  });

  it('derechos dentro de la Política de tratamiento aparte: warn, no fail', async () => {
    const r = await dataRightsCheck.run(ctx({
      extraPolicyDocs: [{ url: 'https://www.ejemplo.gov.co/tratamiento.pdf', fetched: true, text: `6. Derechos del titular ${LONG}` }],
    }));
    expect(r.status).toBe('warn');
    expect(r.meta).toMatchObject({ foundInPolicy: true, documentUrl: 'https://www.ejemplo.gov.co/tratamiento.pdf' });
  });

  it('PDF escaneado (sin texto): warn "no se pudo verificar", nunca "no se encontró"', async () => {
    const r = await dataRightsCheck.run(ctx({
      extraPolicyDocs: [{ url: 'https://www.ejemplo.gov.co/tratamiento.pdf', fetched: true, text: '' }],
    }));
    expect(r.status).toBe('warn');
    expect(r.detailsEs).toContain('no pudimos verificar');
    expect(r.detailsEs).not.toContain('No se encontró');
  });

  it('la política principal es un PDF escaneado: warn', async () => {
    const r = await dataRightsCheck.run(ctx({ privacyPolicyUrl: 'https://www.ejemplo.gov.co/politica.pdf', privacyPolicyContent: '' }));
    expect(r.status).toBe('warn');
    expect(r.meta).toMatchObject({ unreadableDocument: 'https://www.ejemplo.gov.co/politica.pdf' });
  });

  it('documento que no se pudo descargar: no cuenta como ilegible', async () => {
    const r = await dataRightsCheck.run(ctx({
      extraPolicyDocs: [{ url: 'https://www.ejemplo.gov.co/x.pdf', fetched: false, text: '' }],
    }));
    expect(r.status).toBe('fail');
  });
});

describe('findReachableUrl (respaldo con www)', () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubFetch(ok: (host: string) => boolean) {
    vi.stubGlobal('fetch', vi.fn(async (u: string) => {
      if (!ok(new URL(u).hostname)) throw new TypeError('fetch failed');
      return new Response(null, { status: 200 });
    }));
  }

  it('el dominio responde: se usa tal cual', async () => {
    stubFetch(() => true);
    expect((await findReachableUrl(new URL('https://ejemplo.co/')))?.hostname).toBe('ejemplo.co');
  });

  it('solo responde con www: se usa www', async () => {
    stubFetch((h) => h.startsWith('www.'));
    expect((await findReachableUrl(new URL('https://dian.gov.co/')))?.href).toBe('https://www.dian.gov.co/');
  });

  it('ninguno responde: null', async () => {
    stubFetch(() => false);
    expect(await findReachableUrl(new URL('https://noexiste.co/'))).toBeNull();
  });

  it('ya tiene www y no responde: no inventa www.www', async () => {
    const f = vi.fn(async () => { throw new TypeError('fetch failed'); });
    vi.stubGlobal('fetch', f);
    expect(await findReachableUrl(new URL('https://www.noexiste.co/'))).toBeNull();
    expect(f).toHaveBeenCalledTimes(1);
  });
});
