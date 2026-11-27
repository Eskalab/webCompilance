// Consentimiento de cookies (compartido cliente/servidor, sin dependencias de navegador al importar).
//
// IMPORTANTE (REQ-L-12): cualquier cambio en los proveedores o finalidades de las categorías
// (sobre todo Marketing) obliga a subir CONSENT_VERSION y actualizar la Política de Cookies.
// Con una versión nueva el banner reaparece y los consentimientos anteriores dejan de valer.

export const CONSENT_STORAGE_KEY = 'cookie-consent-v3';
/** Claves antiguas: se ignoran (no sirven para activar Marketing) y se borran al decidir. */
export const LEGACY_CONSENT_KEYS = ['cookie-consent-v2'];
/** Debe coincidir con la versión mostrada en /politicas#cookies (REQ-L-11). */
export const CONSENT_VERSION = '3.0';
/** Fecha de vigencia de la Política de Cookies v3.0. Actualizar al publicar en producción. */
export const COOKIE_POLICY_EFFECTIVE_DATE = '2026-11-27';
/** Versión del texto de las casillas de los formularios del escáner (REQ-L-15). */
export const LEAD_CONSENT_TEXT_VERSION = '2026-11-27.2';

/** Evento de ventana que se emite cada vez que se guarda una decisión. detail: StoredConsent */
export const CONSENT_CHANGE_EVENT = 'tde:cookie-consent-change';
/** Evento de ventana para reabrir el centro de preferencias. */
export const OPEN_COOKIE_SETTINGS_EVENT = 'tde:open-cookie-settings';

export type ConsentMethod = 'accept_all' | 'reject_all' | 'custom';

export interface CookieCategories {
  necessary: boolean;
  analytics: boolean;
  marketing: boolean;
  preferences: boolean;
}

export interface StoredConsent extends CookieCategories {
  version: string;
  timestamp: string; // ISO-8601
  locale: 'es' | 'en';
  method: ConsentMethod;
  consentId: string; // UUID aleatorio de esta decisión (no es el _fbp)
}

/** Lo que el cliente adjunta a cada evento CAPI para demostrar la base del envío. */
export interface ConsentProof {
  marketing: boolean;
  version: string;
  consentId: string;
}

export function isValidStoredConsent(v: unknown): v is StoredConsent {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    o.version === CONSENT_VERSION &&
    typeof o.timestamp === 'string' &&
    typeof o.consentId === 'string' &&
    typeof o.marketing === 'boolean' &&
    typeof o.analytics === 'boolean' &&
    typeof o.preferences === 'boolean'
  );
}

/** Lee el consentimiento vigente. Devuelve null si no hay decisión o si es de otra versión. */
export function readConsent(): StoredConsent | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidStoredConsent(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function hasMarketingConsent(): boolean {
  return readConsent()?.marketing === true;
}

export function consentProof(c: StoredConsent | null = readConsent()): ConsentProof | null {
  if (!c || !c.marketing) return null;
  return { marketing: true, version: c.version, consentId: c.consentId };
}

/** Validación en servidor del consentimiento recibido con un evento. */
export function isValidConsentProof(v: unknown): v is ConsentProof {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    o.marketing === true &&
    o.version === CONSENT_VERSION &&
    typeof o.consentId === 'string' &&
    /^[0-9a-f-]{36}$/i.test(o.consentId)
  );
}

export function openCookieSettings() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
}

/** Suscripción para useSyncExternalStore: cambios de decisión en esta pestaña y en otras. */
export function subscribeConsent(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === CONSENT_STORAGE_KEY) cb();
  };
  window.addEventListener(CONSENT_CHANGE_EVENT, cb);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CONSENT_CHANGE_EVENT, cb);
    window.removeEventListener('storage', onStorage);
  };
}
