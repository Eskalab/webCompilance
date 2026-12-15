import { describe, it, expect } from 'vitest';
import { formsConsentCheck, analyzeForms } from '@/lib/scanner/checks/forms-consent';
import type { ScanContext } from '@/lib/scanner/types';

function ctx(html: string): ScanContext {
  return {
    url: 'https://www.ejemplo.co/', html, robotsTxt: '', sitemapUrls: [], privacyPolicyContent: '',
    privacyPolicyUrl: null, allLinks: [], fetchErrors: [], responseHeaders: {}, tlsProbe: null,
  };
}
const run = async (html: string) => formsConsentCheck.run(ctx(html));

const CONTACTO = (extra = '') => `<form action="/contacto" method="post">
  <input type="text" name="nombre"><input type="email" name="correo"><input type="tel" name="celular">
  <textarea name="mensaje"></textarea>${extra}<button type="submit">Enviar</button></form>`;

describe('forms_consent: solo formularios que piden datos personales', () => {
  it('buscador de WordPress → pass (no pide datos)', async () => {
    const r = await run('<form role="search" action="https://www.ejemplo.co/"><input type="search" name="s"></form>');
    expect(r.status).toBe('pass');
    expect(r.detailsEs).toContain('no piden datos personales');
  });

  it('buscador de propiedades, carrito y selector de país de Shopify → pass', async () => {
    const r = await run(`<form action="https://inmo.co/propiedades" method="get"><select name="ciudad"></select><input name="precio_max"></form>
      <form action="/cart/add" method="post"><input type="hidden" name="id" value="1"><button>Agregar</button></form>
      <form action="/localization" method="post"><input type="hidden" name="country_code"></form>
      <form action="/search"><input name="q"></form>`);
    expect(r.status).toBe('pass');
  });

  it('formulario sin campos e inicio de sesión → pass', async () => {
    expect((await run('<form></form><form action="/ingresar"><input type="email" name="user"><input type="password" name="pass"></form>')).status).toBe('pass');
  });

  it('contacto sin autorización → fail, diciendo qué datos pide', async () => {
    const r = await run(CONTACTO());
    expect(r.status).toBe('fail');
    expect(r.detailsEs).toContain('correo');
    expect(r.detailsEs).toContain('teléfono');
  });

  it('casilla con texto en etiqueta aparte → pass', async () => {
    const r = await run(CONTACTO('<input type="checkbox" id="c1" required><label for="c1">Autorizo el tratamiento de mis datos personales</label>'));
    expect(r.status).toBe('pass');
  });

  it('texto "Al enviar aceptas la política…" junto al botón → pass', async () => {
    const r = await run(CONTACTO('<p>Al enviar este formulario aceptas nuestra <a href="/politica">política de tratamiento de datos</a>.</p>'));
    expect(r.status).toBe('pass');
  });

  it('campo de aceptación de Contact Form 7 → pass', async () => {
    expect((await run(CONTACTO('<span class="wpcf7-form-control wpcf7-acceptance"><input type="checkbox" name="acc"></span>'))).status).toBe('pass');
  });

  it('una casilla "Recordarme" no es autorización, aunque abajo haya un enlace a la política en el pie', async () => {
    const r = await run(CONTACTO('<input type="checkbox" name="remember"> Recordarme') + '<footer><a href="/privacidad">Política de privacidad</a></footer>');
    expect(r.status).toBe('fail');
  });

  it('un formulario con autorización y otro de boletín sin ella → fail (se revisa uno por uno)', async () => {
    const r = await run(CONTACTO('<input type="checkbox"> Acepto la política de privacidad') +
      '<form action="/boletin"><input type="email" name="email" placeholder="Tu correo"><button>Suscribirme</button></form>');
    expect(r.status).toBe('fail');
    expect(r.detailsEs).toContain('1 de 2');
  });

  it('plantillas dentro de <script> y la lista de deseos no son formularios de datos (Alpina)', async () => {
    const r = await run(`<script type="text/x-magento-template"><form action="/wishlist"><input name="x"></form></script>
      <form id="popup-wishlist"><input id="wishlist-name" class="input-text"></form>`);
    expect(r.status).toBe('pass');
  });

  it('sin formularios → pass (comportamiento previo)', async () => {
    expect((await run('<div>Hola</div>')).status).toBe('pass');
  });

  it('analyzeForms clasifica cada formulario', () => {
    const kinds = analyzeForms(`<form role="search"><input name="s"></form><form action="/cart"></form>${CONTACTO()}`).map((f) => f.kind);
    expect(kinds).toEqual(['buscador', 'utilidad', 'datos']);
  });
});
