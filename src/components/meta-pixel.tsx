'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { readConsent, subscribeConsent } from '@/lib/consent';
import { META_PIXEL_ID, VIEW_CONTENT_PATHS } from '@/lib/meta/config';
import { ensureMetaCookies, isBrowserPixelAllowedHere, loadPixel, trackMetaEvent } from '@/lib/meta/client';

/**
 * Pixel de Meta + réplica por CAPI, condicionado al consentimiento de Marketing (REQ-L-01/02/05).
 * - Sin consentimiento vigente no se inyecta fbevents.js, no existe window.fbq y no se envía nada.
 * - Al aceptar (evento CONSENT_CHANGE_EVENT) se carga en la misma vista y se envía PageView.
 * - La revocación la gestiona cookie-consent.tsx (borra _fbp/_fbc y recarga la página).
 * - En /results y en URLs con query string no se carga ni dispara el Pixel de navegador; los
 *   eventos van solo por CAPI con la URL saneada (REQ-L-17).
 */
export default function MetaPixel() {
  const pathname = usePathname();
  const marketing = useSyncExternalStore(subscribeConsent, () => readConsent()?.marketing === true, () => false);
  const lastTracked = useRef<string | null>(null);

  // PageView (+ ViewContent) en cada navegación del App Router.
  useEffect(() => {
    if (!marketing) return;
    if (lastTracked.current === pathname) return;
    lastTracked.current = pathname;

    ensureMetaCookies();
    if (isBrowserPixelAllowedHere()) loadPixel(META_PIXEL_ID);
    trackMetaEvent('PageView');
    const vc = VIEW_CONTENT_PATHS[pathname];
    if (vc) trackMetaEvent('ViewContent', vc);
  }, [marketing, pathname]);

  // Contact: clic en cualquier enlace de WhatsApp (delegación global). No se envía el enlace,
  // su texto ni datos de formularios (REQ-L-19).
  useEffect(() => {
    if (!marketing) return;
    function onClick(e: MouseEvent) {
      const target = e.target as Element | null;
      const a = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a) return;
      let host = '';
      try {
        host = new URL(a.href).hostname;
      } catch {
        return;
      }
      if (host === 'wa.me' || host === 'api.whatsapp.com' || host === 'web.whatsapp.com') {
        trackMetaEvent('Contact', { channel: 'whatsapp' });
      }
    }
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [marketing]);

  return null;
}
