'use client';

import { useLanguage } from '@/contexts/language';
import { consentProof } from '@/lib/consent';
import { newEventId, sanitizedPageUrl, trackMetaEvent } from '@/lib/meta/client';

/** Casillas de autorización de los formularios del escáner (lead-gate y lead-gate-modal). */
export function LeadConsentFields({
  acceptedData,
  setAcceptedData,
  acceptedAdsMeta,
  setAcceptedAdsMeta,
}: {
  acceptedData: boolean;
  setAcceptedData: (v: boolean) => void;
  acceptedAdsMeta: boolean;
  setAcceptedAdsMeta: (v: boolean) => void;
}) {
  const { t } = useLanguage();
  const linkClass = 'text-[#0f8b8d] underline hover:text-[#0c7475]';
  return (
    <>
      <label className="flex items-start gap-2 text-left cursor-pointer">
        <input
          type="checkbox"
          name="acceptedData"
          checked={acceptedData}
          onChange={(e) => setAcceptedData(e.target.checked)}
          className="mt-0.5 accent-[#0f8b8d] w-4 h-4 shrink-0"
        />
        <span className="text-xs text-gray-600 leading-relaxed">
          {t('data_checkbox')}{' '}
          <a href="/politicas#privacidad" target="_blank" rel="noopener noreferrer" className={linkClass}>
            {t('data_link')}
          </a>
          {t('data_checkbox_after')}
        </span>
      </label>
      <label className="flex items-start gap-2 text-left cursor-pointer">
        <input
          type="checkbox"
          name="acceptedAdsMeta"
          checked={acceptedAdsMeta}
          onChange={(e) => setAcceptedAdsMeta(e.target.checked)}
          className="mt-0.5 accent-[#0f8b8d] w-4 h-4 shrink-0"
        />
        <span className="text-xs text-gray-600 leading-relaxed">
          {t('ads_meta_checkbox')}{' '}
          <a href="/politicas#cookies" target="_blank" rel="noopener noreferrer" className={linkClass}>
            {t('ads_meta_link')}
          </a>
        </span>
      </label>
    </>
  );
}

/**
 * Envía el lead a /api/lead con las casillas y, si hay consentimiento de marketing, el event_id
 * compartido para que el Lead de CAPI (servidor) y el del Pixel se dedupliquen.
 * Devuelve true si el servidor respondió OK.
 */
export async function submitLead(data: {
  name: string;
  position: string;
  email: string;
  sector: string;
  scanId: string;
  url: string;
  score: number;
  acceptedData: boolean;
  acceptedAdsMeta: boolean;
}) {
  const proof = consentProof();
  const eventId = proof ? newEventId() : undefined;
  const res = await fetch('/api/lead', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...data,
      meta: proof ? { eventId, eventSourceUrl: sanitizedPageUrl(), consent: proof } : undefined,
    }),
  });
  if (res.ok && eventId) {
    // Solo navegador (CAPI ya lo envió /api/lead). En /results el Pixel no envía nada (REQ-L-17).
    trackMetaEvent('Lead', undefined, { eventId, capi: false });
  }
  return res.ok;
}
