import { consentProof, readConsent } from '@/lib/consent';
import { isBrowserPixelBlockedPath, type MetaCustomData, type MetaEventName } from './config';

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  push?: unknown;
  loaded?: boolean;
  version?: string;
  disablePushState?: boolean;
  allowDuplicatePageViews?: boolean;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

const META_COOKIES = ['_fbp', '_fbc'];

export function newEventId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Origen + ruta, sin query string ni hash (REQ-L-17). */
export function sanitizedPageUrl() {
  return `${window.location.origin}${window.location.pathname}`;
}

/**
 * El Pixel de navegador envía la URL completa (dl) del documento. Solo se usa cuando la URL no
 * tiene query string y no estamos en /results; en otro caso el evento va únicamente por CAPI,
 * con la URL saneada en el servidor.
 */
export function isBrowserPixelAllowedHere() {
  return !isBrowserPixelBlockedPath(window.location.pathname) && window.location.search === '';
}

function cookieDomainCandidates(hostname: string) {
  const parts = hostname.split('.');
  const out: string[] = [];
  for (let i = 0; i < parts.length - 1; i++) out.push(parts.slice(i).join('.'));
  return out;
}

/** Borra _fbp y _fbc del host actual y de todos sus dominios padre (REQ-L-07). */
export function clearMetaCookies() {
  const host = window.location.hostname;
  for (const name of META_COOKIES) {
    document.cookie = `${name}=; Max-Age=0; path=/`;
    for (const d of cookieDomainCandidates(host)) {
      document.cookie = `${name}=; Max-Age=0; path=/; domain=.${d}`;
      document.cookie = `${name}=; Max-Age=0; path=/; domain=${d}`;
    }
  }
}

function readCookie(name: string) {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : undefined;
}

function firstPartyCookieDomain() {
  const host = window.location.hostname;
  return host === 'tde.com.co' || host.endsWith('.tde.com.co') ? '; domain=.tde.com.co' : '';
}

/**
 * Crea _fbp / _fbc (formato documentado por Meta) si faltan, para que CAPI pueda enviarlos
 * aunque el Pixel de navegador no esté cargado en esta página. Solo se llama con consentimiento.
 */
export function ensureMetaCookies() {
  const maxAge = 90 * 24 * 60 * 60;
  const domain = firstPartyCookieDomain();
  const now = Date.now();
  if (!readCookie('_fbp')) {
    const rnd = Math.floor(Math.random() * 1e10);
    document.cookie = `_fbp=fb.1.${now}.${rnd}; Max-Age=${maxAge}; path=/; SameSite=Lax${domain}`;
  }
  const fbclid = new URLSearchParams(window.location.search).get('fbclid');
  if (fbclid && /^[\w-]{1,500}$/.test(fbclid)) {
    const current = readCookie('_fbc');
    if (!current || !current.endsWith(`.${fbclid}`)) {
      document.cookie = `_fbc=fb.1.${now}.${fbclid}; Max-Age=${maxAge}; path=/; SameSite=Lax${domain}`;
    }
  }
}

/**
 * Envía un evento de Meta respetando el consentimiento vigente:
 * - Pixel de navegador solo si ya está cargado y la URL es segura (sin query, fuera de /results).
 * - CAPI (servidor) con el mismo event_id para deduplicar, salvo `capi: false` (p. ej. Lead,
 *   que lo envía /api/lead).
 * Nunca envía datos de usuario desde el navegador (sin Advanced Matching).
 */
export function trackMetaEvent(
  name: MetaEventName,
  customData?: MetaCustomData,
  opts: { eventId?: string; capi?: boolean } = {},
) {
  const consent = readConsent();
  const proof = consentProof(consent);
  if (!proof) return;

  const eventId = opts.eventId ?? newEventId();

  if (window.fbq && isBrowserPixelAllowedHere()) {
    window.fbq('track', name, customData ?? {}, { eventID: eventId });
  }

  if (opts.capi === false) return;
  try {
    void fetch('/api/meta-capi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        eventName: name,
        eventId,
        eventSourceUrl: sanitizedPageUrl(),
        customData,
        consent: proof,
      }),
    }).catch(() => {});
  } catch {
    // best-effort
  }
}

const FBEVENTS_SRC = 'https://connect.facebook.net/en_US/fbevents.js';

/**
 * Define el stub de fbq, encola autoConfig=false + init y solo después inyecta fbevents.js
 * (mismo orden que el snippet oficial de Meta). Se inyecta a mano y no con next/script para
 * garantizar que el stub y la configuración existen antes de que el script se ejecute.
 * Solo se llama con consentimiento de Marketing vigente.
 */
export function loadPixel(pixelId: string) {
  if (window.fbq) return;
  const n = function (...args: unknown[]) {
    if (n.callMethod) n.callMethod(...args);
    else n.queue!.push(args);
  } as Fbq;
  window.fbq = n;
  if (!window._fbq) window._fbq = n;
  n.push = n;
  n.loaded = true;
  n.version = '2.0';
  n.queue = [];
  // SPA: los PageView los dispara nuestro código en cada navegación, con URL controlada;
  // se desactiva el seguimiento automático de history.pushState del Pixel.
  n.disablePushState = true;
  n.allowDuplicatePageViews = true;
  // REQ-L-20: sin eventos automáticos (SubscribedButtonClick, Microdata) y sin Advanced Matching.
  n('set', 'autoConfig', false, pixelId);
  n('init', pixelId);

  const script = document.createElement('script');
  script.async = true;
  script.src = FBEVENTS_SRC;
  script.id = 'meta-pixel-fbevents';
  document.head.appendChild(script);
}
