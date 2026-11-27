import { NextRequest, NextResponse, after } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { isValidConsentProof, LEAD_CONSENT_TEXT_VERSION } from '@/lib/consent';
import { buildCapiEvent, isCapiEnabled, isSameOrigin, sendCapiEvent } from '@/lib/meta/capi';
import { SECTORS } from '@/lib/sectors';
import { getLogoBase64 } from '@/lib/logo';
import { getICDLevel } from '@/lib/scanner/icd';

// Nivel de riesgo unificado en el Índice de Confianza Digital™ (5 niveles).
const scoreConfig = (score: number) => {
  const l = getICDLevel(score);
  return {
    level: l.nameEs,
    emoji: l.emoji,
    color: l.color,
    boxBg: l.bg,
    boxBorder: l.border,
    boxTextColor: l.color,
    title: `Índice de Confianza Digital™: ${l.emoji} ${l.nameEs}`,
    desc: l.interpretationEs,
  };
};

export async function POST(request: NextRequest) {
  let body: {
    name?: string; position?: string; email?: string; sector?: string; scanId?: string; url?: string; score?: number;
    acceptedData?: boolean; acceptedAdsMeta?: boolean;
    meta?: { eventId?: string; eventSourceUrl?: string; consent?: unknown };
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const { name, position, email, sector, scanId, url, score, meta } = body;

  if (!email || !email.includes('@')) {
    return NextResponse.json({ error: 'Valid email is required.' }, { status: 400 });
  }
  // REQ-L-15: la autorización de tratamiento es obligatoria también en servidor.
  if (body.acceptedData !== true) {
    return NextResponse.json({ error: 'Personal data authorization is required.' }, { status: 400 });
  }
  // Casilla opcional de publicidad con Meta: solo cuenta si es exactamente true.
  const acceptedAdsMeta = body.acceptedAdsMeta === true;
  const cookieConsent = isValidConsentProof(meta?.consent) ? meta!.consent as { consentId: string; version: string } : null;
  const now = new Date();

  // Guardamos la etiqueta legible del sector en vez del código interno
  const sectorLabel = sector ? (SECTORS.find((s) => s.value === sector)?.es ?? sector) : null;

  const city = request.headers.get('x-vercel-ip-city')
    ? decodeURIComponent(request.headers.get('x-vercel-ip-city')!)
    : null;
  const country = request.headers.get('x-vercel-ip-country') ?? null;

  // Persist lead to DB
  const baseData = {
    email,
    name: name ?? null,
    position: position ?? null,
    sector: sectorLabel,
    city,
    country,
    scanId: scanId ?? null,
    url: url ?? null,
    score: score ?? null,
  };
  try {
    await prisma.lead.create({
      data: {
        ...baseData,
        consentDataAt: now,
        consentAdsMetaAt: acceptedAdsMeta ? now : null,
        consentTextVersion: LEAD_CONSENT_TEXT_VERSION,
        cookieConsentId: cookieConsent?.consentId ?? null,
      },
    });
  } catch (err) {
    // Si la migración 20261127120000_add_consent_records aún no se aplicó (P2022: columna
    // inexistente) se guarda el lead sin los campos de consentimiento para no perderlo.
    const missingColumn =
      (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2022') ||
      (err instanceof Error && /column .* does not exist|consent_(data|ads_meta)_at|consent_text_version|cookie_consent_id/i.test(err.message));
    if (missingColumn) {
      console.error('[lead] consent columns missing: apply prisma migration 20261127120000_add_consent_records');
      await prisma.lead.create({ data: baseData });
    } else {
      throw err;
    }
  }

  // CAPI Lead (REQ-L-14): solo con consentimiento de marketing vigente. El correo hasheado va
  // únicamente si además la casilla opcional de publicidad está marcada.
  if (cookieConsent && isCapiEnabled() && isSameOrigin(request) && typeof meta?.eventId === 'string' && /^[\w-]{8,64}$/.test(meta.eventId)) {
    const event = buildCapiEvent({
      request,
      eventName: 'Lead',
      eventId: meta.eventId,
      eventSourceUrl: meta.eventSourceUrl,
      email: acceptedAdsMeta ? email : null,
    });
    after(() => sendCapiEvent(event, cookieConsent));
  }

  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) return NextResponse.json({ success: true });

  // Add contact to Brevo list (best-effort)
  try {
    const res = await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        email,
        attributes: {
          FIRSTNAME: name ?? '',
          JOB_TITLE: position ?? '',
          SECTOR: sectorLabel ?? '',
          SITE_URL: url ?? '',
          SCORE: score ?? 0,
          SCAN_ID: scanId ?? '',
          SOURCE: 'lcs-web-scanner',
          CITY: city ?? '',
          COUNTRY: country ?? '',
        },
        listIds: process.env.BREVO_LIST_IDS ? JSON.parse(process.env.BREVO_LIST_IDS) : [2],
        updateEnabled: true,
      }),
    });
    if (!res.ok) console.error('Brevo contacts error:', res.status, await res.text());
  } catch (err) {
    console.error('Brevo contacts error:', err);
  }

  // Send results email with PDF attachment (best-effort)
  try {
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://legalcompliance.tde.com.co';
    const resultUrl = `${baseUrl}/results?id=${scanId}`;
    const cfg = scoreConfig(score ?? 0);
    const waMessage = encodeURIComponent(
      `Hola, escaneé el sitio ${url} con el Scanner de TDE y mi Índice de Confianza Digital es ${score ?? 0} (${cfg.level}). Me gustaría agendar una consultoría gratuita.`
    );
    const waUrl = `https://wa.me/573143992911?text=${waMessage}`;

    // PDF attachment desactivado — Vercel free tier tiene límite de 10s por función
    // y Puppeteer tarda ~10-15s. Para activar: usar Vercel Pro (maxDuration: 60)
    // y descomentar el bloque de abajo.
    //
    // let attachment: { name: string; content: string }[] = [];
    // if (scanId) {
    //   try {
    //     const scan = await prisma.scan.findUnique({ where: { id: scanId } });
    //     if (scan) {
    //       const pdfHtml = renderPdfHtml(
    //         { id: scan.id, url: scan.url, scannedAt: scan.scannedAt.toISOString(), score: scan.score, checks: scan.checks as never, summary: scan.summary as never },
    //         'es'
    //       );
    //       const pdfBuffer = await generatePdfBuffer(pdfHtml);
    //       attachment = [{
    //         name: `reporte-tde-${(url ?? 'sitio').replace(/https?:\/\//, '').replace(/[^a-z0-9]/gi, '-')}.pdf`,
    //         content: pdfBuffer.toString('base64'),
    //       }];
    //     }
    //   } catch (pdfErr) {
    //     console.error('PDF generation error (continuing without attachment):', pdfErr);
    //   }
    // }

    const emailPayload = {
      sender: { name: 'TDE Transformación Digital', email: 'info@tde.com.co' },
      to: [{ email }],
      subject: `Tu reporte de seguridad para ${url}`,
      htmlContent: buildEmailHtml({ url: url ?? '', score: score ?? 0, cfg, resultUrl, waUrl, baseUrl }),
    };

    const emailRes = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'api-key': apiKey },
      body: JSON.stringify(emailPayload),
    });

    if (!emailRes.ok) console.error('Brevo email error:', emailRes.status, await emailRes.text());
  } catch (err) {
    console.error('Brevo email send error:', err);
  }

  return NextResponse.json({ success: true });
}

function buildEmailHtml(p: {
  url: string;
  score: number;
  cfg: ReturnType<typeof scoreConfig>;
  resultUrl: string;
  waUrl: string;
  baseUrl: string;
}) {
  const logoSrc = getLogoBase64();

  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f7f8fa;font-family:Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f8fa;padding:40px 16px">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:24px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08)">

        <!-- Logo strip -->
        <tr><td style="background:#ffffff;padding:24px 40px;text-align:center;border-bottom:1px solid #f3f4f6">
          ${logoSrc ? `<img src="${logoSrc}" alt="TDE Transformación Digital Empresarial" style="height:48px;width:auto;display:block;margin:0 auto" />` : `<p style="color:#1e2a52;font-size:20px;font-weight:bold;margin:0">TDE Transformación Digital Empresarial</p>`}
        </td></tr>

        <!-- Header banner -->
        <tr><td style="background:linear-gradient(120deg,#1e2a52 0%,#1e2a52 38%,#2d7d9a 50%,#1e2a52 62%,#1e2a52 100%);padding:24px 40px;text-align:center">
          <p style="color:#ffffff;font-size:20px;font-weight:bold;margin:0">Reporte de Seguridad Digital</p>
        </td></tr>

        <!-- Score box -->
        <tr><td style="padding:40px 40px 24px;text-align:center">
          <p style="color:#6b7280;font-size:14px;margin:0 0 8px">Sitio analizado</p>
          <p style="color:#1f2d3d;font-size:16px;font-weight:bold;margin:0 0 32px;word-break:break-all">${p.url}</p>
          <div style="display:inline-block;background:${p.cfg.boxBg};border:2px solid ${p.cfg.boxBorder};border-radius:20px;padding:24px 40px">
            <p style="color:${p.cfg.color};font-size:56px;font-weight:bold;margin:0;line-height:1">${p.score}</p>
            <p style="color:${p.cfg.boxTextColor};font-size:14px;font-weight:600;margin:8px 0 0">${p.cfg.level}</p>
          </div>
        </td></tr>

        <!-- Status message -->
        <tr><td style="padding:0 40px 32px">
          <div style="background:${p.cfg.boxBg};border-left:4px solid ${p.cfg.color};border-radius:12px;padding:20px 24px">
            <p style="color:#1f2d3d;font-size:16px;font-weight:bold;margin:0 0 8px">${p.cfg.title}</p>
            <p style="color:#4b5563;font-size:14px;line-height:1.6;margin:0">${p.cfg.desc}</p>
          </div>
        </td></tr>

        <!-- CTAs -->
        <tr><td style="padding:0 40px 40px;text-align:center">
          <a href="${p.resultUrl}" style="display:inline-block;background:#1e2a52;color:#ffffff;font-size:15px;font-weight:bold;padding:14px 32px;border-radius:50px;text-decoration:none;margin-bottom:12px">Ver reporte online</a>
          <br>
          <a href="${p.resultUrl}&download=true" style="display:inline-block;background:#0f8b8d;color:#ffffff;font-size:15px;font-weight:bold;padding:14px 32px;border-radius:50px;text-decoration:none;margin-bottom:12px;margin-top:4px">Descargar PDF</a>
          <br>
          <a href="${p.waUrl}" style="display:inline-block;background:#25d366;color:#ffffff;font-size:15px;font-weight:bold;padding:14px 32px;border-radius:50px;text-decoration:none;margin-top:4px">Hablar con un experto por WhatsApp</a>
        </td></tr>

        <!-- Footer -->
        <tr><td style="background:#f3f4f6;padding:24px 40px;text-align:center;border-top:1px solid #e5e7eb">
          <p style="color:#9ca3af;font-size:12px;margin:0">© ${new Date().getFullYear()} TDE Transformación Digital Empresarial · Bogotá, Colombia</p>
          <p style="color:#9ca3af;font-size:11px;margin:6px 0 0">+57 314 399 2911 · info@tde.com.co</p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
