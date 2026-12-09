import { Check, CheckResult, ScanContext } from '../types';
import { PQ_GROUP } from '../tls-probe';

// Cifrado post-cuántico: el servidor debe negociar el grupo híbrido X25519MLKEM768
// en TLS 1.3. Peso alto a propósito (es el gancho comercial del escáner). Se mide el
// handshake real, no el proveedor.
//
// Copy: urgente y en presente, respaldado por el aviso de la NSA (2 dic. 2026).
// Sin soluciones técnicas: la forma de cerrarlo es el servicio de TDE.

const CTA = {
  en: 'This is a serious gap that requires immediate attention. Contact TDE and our team will review it with you.',
  es: 'Es una brecha grave que requiere atención inmediata. Escríbenos y el equipo de TDE la revisa contigo.',
};

export const pqTlsCheck: Check = {
  id: 'pq_tls',
  label: 'Post-Quantum Encryption (TLS)',
  tier: 'free',
  description: `Verifies that the server negotiates post-quantum key exchange (${PQ_GROUP}) on TLS 1.3.`,
  weight: 10,

  async run(context: ScanContext): Promise<CheckResult> {
    const base = {
      checkId: this.id,
      label: this.label,
      labelEs: 'Cifrado post-cuántico (TLS)',
      tier: this.tier,
      weight: this.weight,
    };
    const probe = context.tlsProbe;
    const meta = { group: PQ_GROUP, probe: probe ? { status: probe.status, host: probe.host, protocol: probe.protocol ?? null } : null };

    if (!probe) {
      return {
        ...base,
        status: 'fail',
        details: 'Your site does not use HTTPS: it has neither post-quantum nor basic encryption. Your customers\' information travels exposed.',
        detailsEs: 'Tu sitio no usa HTTPS: no tiene cifrado post-cuántico ni cifrado básico. La información de tus clientes viaja expuesta.',
        suggestion: CTA.en,
        suggestionEs: CTA.es,
        meta,
      };
    }

    switch (probe.status) {
      case 'pq':
        return {
          ...base,
          status: 'pass',
          details: `Your site negotiates post-quantum key exchange (${PQ_GROUP}) over TLS 1.3, the standard the NSA has called on organizations to adopt immediately.`,
          detailsEs: `Tu sitio negocia intercambio de claves post-cuántico (${PQ_GROUP}) sobre TLS 1.3, el estándar que la NSA pidió adoptar de inmediato.`,
          suggestion: '',
          suggestionEs: '',
          meta,
        };

      case 'classic':
        return {
          ...base,
          status: 'fail',
          details: 'Your site only uses classical key exchange, the encryption the NSA has called to replace immediately. The information your customers send today travels with encryption that is no longer the standard, and it is exposed right now.',
          detailsEs: 'Tu sitio solo usa intercambio de claves clásico, el cifrado que la NSA pidió reemplazar de inmediato. La información que tus clientes envían hoy viaja con un cifrado que ya no es el estándar y queda expuesta desde ya.',
          suggestion: CTA.en,
          suggestionEs: CTA.es,
          meta,
        };

      case 'tls12':
        return {
          ...base,
          status: 'fail',
          details: `Your site only offers ${probe.protocol ?? 'TLS 1.2 or older'}: outdated encryption that cannot be post-quantum. It is the kind of encryption the NSA has called to replace immediately, and your customers' information is exposed right now.`,
          detailsEs: `Tu sitio solo ofrece ${probe.protocol ?? 'TLS 1.2 o anterior'}: un cifrado desactualizado que no puede ser post-cuántico. Es el tipo de cifrado que la NSA pidió reemplazar de inmediato, y la información de tus clientes queda expuesta desde ya.`,
          suggestion: CTA.en,
          suggestionEs: CTA.es,
          meta,
        };

      case 'unreachable':
        return {
          ...base,
          status: 'skip',
          details: 'We could not open a TLS connection to verify the key exchange.',
          detailsEs: 'No pudimos abrir una conexión TLS para verificar el intercambio de claves.',
          suggestion: '',
          suggestionEs: '',
          meta,
        };

      case 'unsupported_runtime':
        // Problema de nuestro runtime (OpenSSL < 3.5), no del sitio: no penaliza.
        console.error('[pq_tls] runtime sin soporte de ML-KEM:', probe.error);
        return {
          ...base,
          status: 'skip',
          details: 'Post-quantum verification is temporarily unavailable.',
          detailsEs: 'La verificación post-cuántica no está disponible en este momento.',
          suggestion: '',
          suggestionEs: '',
          meta,
        };
    }
  },
};
