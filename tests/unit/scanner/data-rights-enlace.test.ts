import { describe, it, expect } from 'vitest';
import { dataRightsCheck } from '@/lib/scanner/checks/data-rights';
import type { ScanContext, LinkInfo } from '@/lib/scanner/types';

const link = (text: string, href: string): LinkInfo => ({ text, href, location: 'footer' } as LinkInfo);
function ctx(links: LinkInfo[], sitemapUrls: string[] = []): ScanContext {
  return {
    url: 'https://www.ejemplo.co/', html: '', robotsTxt: '', sitemapUrls, privacyPolicyContent: '',
    privacyPolicyUrl: null, allLinks: links, fetchErrors: [], responseHeaders: {}, tlsProbe: null,
  };
}
const status = async (links: LinkInfo[], sm: string[] = []) => (await dataRightsCheck.run(ctx(links, sm))).status;

describe('data_rights: solo enlaces de derechos sobre los datos', () => {
  it('"derechos pecuniarios" de la Javeriana no es un enlace de derechos del titular', async () => {
    expect(await status([link('Acuerdo No. 793 Valores de matrícula', 'https://www.javeriana.edu.co/informacion/acuerdo-valores-de-matricula-y-otros-derechos-pecunarios')])).toBe('fail');
  });

  it('derechos de autor, derechos reservados y derechos del consumidor no cuentan', async () => {
    expect(await status([
      link('Derechos de autor', '/derechos-de-autor'),
      link('Todos los derechos reservados', '/'),
      link('Conoce tus derechos como consumidor', 'https://www.sic.gov.co/derechos'),
      link('Tus derechos', '/tus-derechos'),
    ])).toBe('fail');
  });

  it('una URL con solo "derechos" o "rights" ya no basta', async () => {
    expect(await status([link('Más información', '/derechos'), link('Info', '/rights')])).toBe('fail');
  });

  it('enlaces reales de derechos del titular siguen pasando', async () => {
    for (const l of [
      link('Derechos del titular', '/legal'),
      link('Habeas Data', '/legal/habeas'),
      link('Ejerce tus derechos', '/derechos-del-titular'),
      link('Formulario', '/ejercicio-de-derechos-arco'),
    ]) expect(await status([l]), l.text).toBe('pass');
  });

  it('sitemap: /derechos-del-titular pasa, /derechos-de-autor no', async () => {
    expect(await status([], ['https://www.ejemplo.co/derechos-del-titular'])).toBe('pass');
    expect(await status([], ['https://www.ejemplo.co/derechos-de-autor'])).toBe('fail');
  });
});
