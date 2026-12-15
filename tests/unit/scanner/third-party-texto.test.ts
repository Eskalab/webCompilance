import { describe, it, expect } from 'vitest';
import { thirdPartyCheck } from '@/lib/scanner/checks/third-party';
import { policyBodyText } from '@/lib/scanner/legal/html-to-text';
import type { ScanContext } from '@/lib/scanner/types';

const LONG = 'Tratamos tus datos conforme a la Ley 1581 de 2012. '.repeat(30);
const GA = '<script async src="https://www.googletagmanager.com/gtag/js?id=G-X"></script>';
const FB = '<script src="https://connect.facebook.net/en_US/fbevents.js"></script>';

// Página de política "típica": carga los mismos rastreadores y tiene íconos de redes en el pie.
function page(body: string) {
  return `<html><head>${GA}${FB}</head><body>
    <header class="site-header"><nav><a href="/">Inicio</a></nav></header>
    <main><h1>Política de privacidad</h1><p>${body}</p><p>${LONG}</p></main>
    <footer><a href="https://facebook.com/empresa">Facebook</a> <a href="https://instagram.com/empresa">Instagram</a></footer>
  </body></html>`;
}

function ctx(over: Partial<ScanContext> = {}): ScanContext {
  return {
    url: 'https://www.ejemplo.co/', html: `<html><head>${GA}${FB}</head><body>Inicio</body></html>`,
    robotsTxt: '', sitemapUrls: [], privacyPolicyContent: page(''),
    privacyPolicyUrl: 'https://www.ejemplo.co/privacidad',
    allLinks: [], fetchErrors: [], responseHeaders: {}, tlsProbe: null,
    ...over,
  };
}

describe('third_party: lo que la política le dice al lector', () => {
  it('los scripts y el ícono de Facebook de la propia página NO cuentan como divulgación → fail', async () => {
    const r = await thirdPartyCheck.run(ctx());
    expect(r.status).toBe('fail');
    expect(r.meta).toMatchObject({ undisclosed: ['Google Analytics', 'Facebook Pixel'] });
  });

  it('"herramientas de analítica" no nombra a nadie → fail', async () => {
    const r = await thirdPartyCheck.run(ctx({ privacyPolicyContent: page('Usamos herramientas de analítica y analytics.') }));
    expect(r.status).toBe('fail');
  });

  it('nombra solo a uno → warn con el que falta', async () => {
    const r = await thirdPartyCheck.run(ctx({ privacyPolicyContent: page('Usamos Google Analytics para medir visitas.') }));
    expect(r.status).toBe('warn');
    expect(r.meta).toMatchObject({ disclosed: ['Google Analytics'], undisclosed: ['Facebook Pixel'] });
  });

  it('nombra a todos y menciona la transferencia internacional → pass', async () => {
    const r = await thirdPartyCheck.run(ctx({
      privacyPolicyContent: page('Usamos Google Analytics y el píxel de Meta (Facebook). Hay transferencia internacional de datos a Estados Unidos.'),
    }));
    expect(r.status).toBe('pass');
  });

  it('nombra a todos pero no la transferencia → warn (como antes)', async () => {
    const r = await thirdPartyCheck.run(ctx({ privacyPolicyContent: page('Usamos servicios de Google y Facebook.') }));
    expect(r.status).toBe('warn');
    expect(r.detailsEs).toContain('transferencia internacional');
  });

  it('"Google Chrome" (instrucciones para borrar cookies) no nombra a Google como receptor', async () => {
    const r = await thirdPartyCheck.run(ctx({
      html: `<html><head>${GA}</head></html>`,
      privacyPolicyContent: page('Para borrar cookies en Google Chrome vaya a Configuración.'),
    }));
    expect(r.status).toBe('fail');
  });

  it('"Google TV" del menú o "Google Plus" de una plantilla no nombran a Google Analytics', async () => {
    const r = await thirdPartyCheck.run(ctx({
      html: `<html><head>${GA}</head></html>`,
      privacyPolicyContent: page('Sistema operativo Google TV. Datos de fuentes públicas como Google Plus. Ubicación en Google Maps.'),
    }));
    expect(r.status).toBe('fail');
  });

  it('cuenta lo que dice la política de cookies (otro documento)', async () => {
    const r = await thirdPartyCheck.run(ctx({
      html: `<html><head>${GA}</head></html>`,
      extraPolicyDocs: [{ url: 'https://www.ejemplo.co/cookies', fetched: true, text: 'Cookies de Google Analytics (_ga). Transferencia internacional a Estados Unidos.' }],
    }));
    expect(r.status).toBe('pass');
  });

  it('rastreadores sin ninguna política → fail con mensaje claro', async () => {
    const r = await thirdPartyCheck.run(ctx({ privacyPolicyContent: '', privacyPolicyUrl: null }));
    expect(r.status).toBe('fail');
    expect(r.detailsEs).toContain('no encontramos una política');
  });

  it('sin rastreadores → pass', async () => {
    const r = await thirdPartyCheck.run(ctx({ html: '<html><body>Hola</body></html>' }));
    expect(r.status).toBe('pass');
  });

  it('detecta Pinterest y Bing', async () => {
    const r = await thirdPartyCheck.run(ctx({
      html: '<script src="https://s.pinimg.com/ct/core.js"></script><script src="https://bat.bing.com/bat.js"></script>',
    }));
    expect(r.meta).toMatchObject({ undisclosed: ['Microsoft Ads (Bing)', 'Pinterest Tag'] });
  });
});

describe('policyBodyText', () => {
  it('quita menú, pie de WordPress/Elementor y enlaces a redes, conserva el cuerpo', () => {
    const html = `<div class="elementor-location-header"><a href="/">Menú</a></div>
      <div id="content"><p>Usamos Hotjar.</p><p>${LONG}</p></div>
      <div data-elementor-type="footer"><div><a href="https://www.facebook.com/x">Síguenos en Facebook</a></div><p>Pie</p></div>`;
    const t = policyBodyText(html);
    expect(t).toContain('Usamos Hotjar');
    expect(t).not.toContain('Facebook');
    expect(t).not.toContain('Pie');
    expect(t).not.toContain('Menú');
  });

  it('no borra un envoltorio que contiene la página (class con "header")', () => {
    const html = `<div class="site has-header"><p>Usamos TikTok.</p><p>${LONG}</p></div>`;
    expect(policyBodyText(html)).toContain('Usamos TikTok');
  });

  it('texto plano (PDF) pasa igual', () => {
    expect(policyBodyText('Política en PDF: usamos Google Analytics.')).toContain('Google Analytics');
  });
});
