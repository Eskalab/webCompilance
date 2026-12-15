import { describe, it, expect } from 'vitest';
import { mixedContentCheck, findInsecureResources } from '@/lib/scanner/checks/mixed-content';
import type { ScanContext } from '@/lib/scanner/types';

function ctx(html: string): ScanContext {
  return {
    url: 'https://www.ejemplo.co/', html, robotsTxt: '', sitemapUrls: [], privacyPolicyContent: '',
    privacyPolicyUrl: null, allLinks: [], fetchErrors: [], responseHeaders: {}, tlsProbe: null,
  };
}
const run = async (html: string) => mixedContentCheck.run(ctx(html));

describe('mixed_content: solo lo que el navegador carga', () => {
  it('enlaces <a href="http://"> a otras páginas NO son contenido mixto', async () => {
    const r = await run(`<a href="http://maps.google.com/?q=x">Mapa</a> <a href='http://www.sic.gov.co'>SIC</a>
      <a href="http://wa.me/57300">WhatsApp</a> <a href="http://bit.ly/x">promo</a>`);
    expect(r.status).toBe('pass');
  });

  it('<link> de WordPress (profile, canonical, alternate, shortlink) no cargan nada', async () => {
    const r = await run(`<link rel="profile" href="http://gmpg.org/xfn/11"><link rel="canonical" href="http://www.ejemplo.co/">
      <link rel="alternate" type="application/rss+xml" href="http://www.ejemplo.co/feed/"><link rel='shortlink' href='http://www.ejemplo.co/?p=1'>`);
    expect(r.status).toBe('pass');
  });

  it('direcciones escritas dentro de scripts, JSON o <noscript> no cuentan', async () => {
    const r = await run(`<script>var a = '<img src="http://x.com/a.png">'; var b = {"src":"http://x.com/b.js"};</script>
      <script type="application/json">{"href":"http://x.com"}</script>
      <noscript><img src="http://www.facebook.com/tr?id=1"></noscript>`);
    expect(r.status).toBe('pass');
  });

  it('<form action="http://"> no cuenta aquí (lo revisa form_security)', async () => {
    expect((await run('<form action="http://www.ejemplo.co/enviar"></form>')).status).toBe('pass');
  });

  it('imagen por http → warn, con la dirección en el detalle', async () => {
    const r = await run('<img src="http://arteoral.com/foto.jpg" alt="">');
    expect(r.status).toBe('warn');
    expect(r.detailsEs).toContain('imagen http://arteoral.com/foto.jpg');
  });

  it('imagen diferida (data-src), srcset, poster y fondo CSS cuentan como imagen → warn', () => {
    const { active, passive } = findInsecureResources(`<img data-src="http://a.co/1.jpg">
      <img src="https://a.co/ok.jpg" srcset="https://a.co/ok.jpg 1x, http://a.co/2.jpg 2x">
      <video poster="http://a.co/3.jpg"></video><div style="background:url('http://a.co/4.jpg')"></div>`);
    expect(active).toHaveLength(0);
    expect(passive.map((r) => r.url)).toEqual(['http://a.co/1.jpg', 'http://a.co/2.jpg', 'http://a.co/3.jpg', 'http://a.co/4.jpg']);
  });

  it('script, iframe u hoja de estilos por http → fail', async () => {
    for (const html of [
      '<script src="http://cdn.x.com/a.js"></script>',
      '<iframe src="http://www.youtube.com/embed/x"></iframe>',
      '<link rel="stylesheet" href="http://fonts.googleapis.com/css?family=Lato">',
      '<style>@import url("http://fonts.googleapis.com/css?family=Lato");</style>',
    ]) expect((await run(html)).status, html).toBe('fail');
  });

  it('mezcla de imagen y script → fail, cuenta ambos', async () => {
    const r = await run('<img src="http://a.co/1.jpg"><script src="http://a.co/a.js"></script>');
    expect(r.status).toBe('fail');
    expect(r.meta).toMatchObject({ active: 1, passive: 1 });
  });

  it('todo por https o relativo → pass', async () => {
    expect((await run('<img src="https://a.co/1.jpg"><script src="//a.co/a.js"></script><link rel="stylesheet" href="/s.css">')).status).toBe('pass');
  });

  it('atributos sin comillas y en mayúsculas', () => {
    expect(findInsecureResources('<IMG SRC=http://a.co/x.png>').passive).toHaveLength(1);
  });
});
