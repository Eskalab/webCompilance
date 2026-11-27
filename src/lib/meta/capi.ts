import { createHash } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { META_PIXEL_ID, sanitizeCustomData, type MetaCustomData, type MetaEventName } from './config';

// API de Conversiones de Meta (servidor a servidor).
// - Token solo en process.env.META_CAPI_TOKEN (nunca NEXT_PUBLIC_, nunca en logs). Sin token: no-op.
// - Versión de Graph API configurable; v24.0 (oct-2025) es la estable usada por defecto.
//   Verificar en https://developers.facebook.com/docs/graph-api/changelog antes de que caduque.
const GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION || 'v24.0';

export function isCapiEnabled() {
  return Boolean(process.env.META_CAPI_TOKEN);
}

/** SHA-256 hex del correo normalizado (trim + minúsculas), como exige Meta. */
export function hashEmail(email: string) {
  return createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

/** Origen + ruta, sin query string ni hash (REQ-L-17). */
export function sanitizeEventSourceUrl(raw: unknown, expectedHost: string | null): string | undefined {
  if (typeof raw !== 'string') return undefined;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return undefined;
    if (expectedHost && u.host !== expectedHost) return undefined;
    return `${u.origin}${u.pathname}`;
  } catch {
    return undefined;
  }
}

const FB_COOKIE_RE = /^fb\.\d\.\d{10,16}\.[\w-]{1,500}$/;

export function getRequestHost(request: NextRequest) {
  return request.headers.get('x-forwarded-host') || request.headers.get('host');
}

/** Solo acepta peticiones del propio sitio (cabecera Origin igual al host). */
export function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get('origin');
  const host = getRequestHost(request);
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function getClientIp(request: NextRequest) {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip') || undefined;
}

export interface CapiUserData {
  em?: string[];
  fbp?: string;
  fbc?: string;
  client_ip_address?: string;
  client_user_agent?: string;
}

export interface CapiEvent {
  event_name: MetaEventName;
  event_time: number;
  event_id: string;
  action_source: 'website';
  event_source_url?: string;
  user_data: CapiUserData;
  custom_data?: MetaCustomData;
}

/**
 * Construye el evento con la lista cerrada de claves permitidas (REQ-L-18): en user_data solo
 * em (si procede), fbp, fbc, IP y user agent. Nunca nombre, cargo, ciudad, país ni teléfono.
 */
export function buildCapiEvent(input: {
  request: NextRequest;
  eventName: MetaEventName;
  eventId: string;
  eventSourceUrl?: unknown;
  customData?: unknown;
  /** Correo en claro; solo se pasa si hay consentimiento de marketing Y casilla de publicidad. */
  email?: string | null;
}): CapiEvent {
  const { request } = input;
  const fbp = request.cookies.get('_fbp')?.value;
  const fbc = request.cookies.get('_fbc')?.value;
  const ua = request.headers.get('user-agent');
  const ip = getClientIp(request);

  const user_data: CapiUserData = {};
  if (input.email) user_data.em = [hashEmail(input.email)];
  if (fbp && FB_COOKIE_RE.test(fbp)) user_data.fbp = fbp;
  if (fbc && FB_COOKIE_RE.test(fbc)) user_data.fbc = fbc;
  if (ip) user_data.client_ip_address = ip;
  if (ua) user_data.client_user_agent = ua.slice(0, 512);

  const event: CapiEvent = {
    event_name: input.eventName,
    event_time: Math.floor(Date.now() / 1000),
    event_id: input.eventId,
    action_source: 'website',
    user_data,
  };
  const url = sanitizeEventSourceUrl(input.eventSourceUrl, getRequestHost(request));
  if (url) event.event_source_url = url;
  const cd = sanitizeCustomData(input.customData);
  if (cd) event.custom_data = cd;
  return event;
}

/** Envía a Graph API. Registra solo metadatos (nunca el token ni datos de usuario). */
export async function sendCapiEvent(event: CapiEvent, consent: { consentId: string; version: string }) {
  const token = process.env.META_CAPI_TOKEN;
  if (!token) return;
  const body: Record<string, unknown> = { data: [event] };
  if (process.env.META_CAPI_TEST_EVENT_CODE) body.test_event_code = process.env.META_CAPI_TEST_EVENT_CODE;
  const logCtx = `event=${event.event_name} event_id=${event.event_id} consent_id=${consent.consentId} version=${consent.version} em=${event.user_data.em ? 'yes' : 'no'}`;
  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(token)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
    );
    if (!res.ok) {
      const text = (await res.text()).slice(0, 300);
      console.error(`[meta-capi] error status=${res.status} ${logCtx} ${text}`);
    } else {
      console.info(`[meta-capi] sent ${logCtx}`);
    }
  } catch (err) {
    console.error(`[meta-capi] network error ${logCtx}`, err instanceof Error ? err.message : '');
  }
}

// Límite de frecuencia simple en memoria (por instancia; suficiente para frenar abuso básico).
const buckets = new Map<string, number[]>();
export function rateLimited(key: string, limit: number, windowMs = 60_000) {
  const now = Date.now();
  const arr = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    buckets.set(key, arr);
    return true;
  }
  arr.push(now);
  buckets.set(key, arr);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (!v.some((t) => now - t < windowMs)) buckets.delete(k);
  }
  return false;
}
