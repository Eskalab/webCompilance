import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { CONSENT_VERSION } from '@/lib/consent';
import { getClientIp, isSameOrigin, rateLimited } from '@/lib/meta/capi';

// Registro en servidor de cada decisión sobre cookies (REQ-L-13).
// Cada decisión (incluida una revocación) crea una fila nueva; nunca se sobrescribe.
// No guarda IP ni identificadores de Meta.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const METHODS = new Set(['accept_all', 'reject_all', 'custom']);

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  const ip = getClientIp(request) ?? 'unknown';
  if (rateLimited(`consent:${ip}`, 20)) return new NextResponse(null, { status: 429 });

  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  if (
    typeof b.consentId !== 'string' || !UUID_RE.test(b.consentId) ||
    b.version !== CONSENT_VERSION ||
    typeof b.method !== 'string' || !METHODS.has(b.method) ||
    typeof b.analytics !== 'boolean' || typeof b.marketing !== 'boolean' || typeof b.preferences !== 'boolean'
  ) {
    return new NextResponse(null, { status: 400 });
  }

  const clientTs = typeof b.timestamp === 'string' ? new Date(b.timestamp) : null;

  try {
    await prisma.cookieConsent.create({
      data: {
        id: b.consentId,
        version: b.version,
        method: b.method,
        necessary: true,
        analytics: b.analytics,
        marketing: b.marketing,
        preferences: b.preferences,
        locale: b.locale === 'en' ? 'en' : 'es',
        clientTimestamp: clientTs && !Number.isNaN(clientTs.getTime()) ? clientTs : null,
      },
    });
  } catch (err) {
    // Tabla aún no migrada o id duplicado: no se rompe la experiencia del usuario.
    console.error('[consent] could not persist consent record', err instanceof Error ? err.message.slice(0, 200) : '');
    return new NextResponse(null, { status: 202 });
  }

  return new NextResponse(null, { status: 201 });
}
