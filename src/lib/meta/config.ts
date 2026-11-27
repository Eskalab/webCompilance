// El ID del Pixel es público (aparece en cada petición del navegador); el token de CAPI NO:
// ese vive solo en process.env.META_CAPI_TOKEN del servidor (ver src/lib/meta/capi.ts).
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '1924227898253940';

/** Únicos eventos permitidos (REQ-L-21). */
export const META_EVENTS = ['PageView', 'ViewContent', 'Lead', 'Contact'] as const;
export type MetaEventName = (typeof META_EVENTS)[number];

/** Únicas claves permitidas en custom_data (REQ-L-17/18): valores fijos, nunca URL, puntaje ni scanId. */
export const ALLOWED_CUSTOM_DATA_KEYS = ['content_name', 'content_category', 'channel'] as const;
export type MetaCustomData = Partial<Record<(typeof ALLOWED_CUSTOM_DATA_KEYS)[number], string>>;

/** Rutas donde el Pixel de navegador no se carga ni envía nada (la URL lleva el id del reporte). */
export function isBrowserPixelBlockedPath(pathname: string) {
  return pathname === '/results' || pathname.startsWith('/results/');
}

/** Rutas que disparan ViewContent. */
export const VIEW_CONTENT_PATHS: Record<string, MetaCustomData> = {
  '/scanner': { content_name: 'escaner_legal', content_category: 'scanner' },
  '/productos/escaner-legal': { content_name: 'escaner_legal_landing', content_category: 'scanner' },
};

export function isMetaEventName(v: unknown): v is MetaEventName {
  return typeof v === 'string' && (META_EVENTS as readonly string[]).includes(v);
}

export function sanitizeCustomData(v: unknown): MetaCustomData | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const out: MetaCustomData = {};
  for (const k of ALLOWED_CUSTOM_DATA_KEYS) {
    const val = (v as Record<string, unknown>)[k];
    if (typeof val === 'string' && /^[a-z0-9_]{1,40}$/.test(val)) out[k] = val;
  }
  return Object.keys(out).length ? out : undefined;
}
