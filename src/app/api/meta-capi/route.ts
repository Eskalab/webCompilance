import { NextRequest, NextResponse, after } from 'next/server';
import { isValidConsentProof } from '@/lib/consent';
import { isMetaEventName } from '@/lib/meta/config';
import { buildCapiEvent, getClientIp, isCapiEnabled, isSameOrigin, rateLimited, sendCapiEvent } from '@/lib/meta/capi';

// Eventos de navegador replicados por CAPI (PageView, ViewContent, Contact).
// Lead NO entra por aquí: lo envía /api/lead con la decisión de la casilla tomada en servidor.
// Nunca recibe ni envía correo ni otros datos de usuario: solo fbp/fbc (cookies), IP y user agent.

const EVENT_ID_RE = /^[\w-]{8,64}$/;

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });

  const ip = getClientIp(request) ?? 'unknown';
  if (rateLimited(`capi:${ip}`, 60)) return new NextResponse(null, { status: 429 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  const { eventName, eventId, eventSourceUrl, customData, consent } = body;
  if (!isMetaEventName(eventName) || eventName === 'Lead') return new NextResponse(null, { status: 400 });
  if (typeof eventId !== 'string' || !EVENT_ID_RE.test(eventId)) return new NextResponse(null, { status: 400 });

  // REQ-L-01: sin consentimiento de marketing vigente no se envía nada.
  if (!isValidConsentProof(consent)) {
    console.info(`[meta-capi] dropped event=${eventName} reason=no_valid_marketing_consent`);
    return new NextResponse(null, { status: 204 });
  }
  // Sin token configurado: no-op silencioso.
  if (!isCapiEnabled()) {
    console.info(`[meta-capi] dropped event=${eventName} reason=capi_token_not_configured`);
    return new NextResponse(null, { status: 204 });
  }

  const event = buildCapiEvent({ request, eventName, eventId, eventSourceUrl, customData });
  after(() => sendCapiEvent(event, consent));

  return new NextResponse(null, { status: 204 });
}
