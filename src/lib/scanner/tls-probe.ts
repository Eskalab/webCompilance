import tls from 'node:tls';

// ─────────────────────────────────────────────────────────────────────────────
// Sonda de intercambio de claves post-cuántico en TLS 1.3.
//
// No basta con "estar detrás de Cloudflare": se abre una conexión real ofreciendo
// SOLO el grupo híbrido X25519MLKEM768 (X25519 + ML-KEM-768, FIPS 203). Si el
// servidor completa el handshake, lo soporta; si no, se repite con los grupos
// clásicos para distinguir "cifrado clásico" de "sitio inaccesible".
//
// El certificado NO se valida aquí (rejectUnauthorized: false): eso es trabajo del
// control SSL. Esta sonda solo mide el intercambio de claves.
//
// Requiere OpenSSL >= 3.5 en el runtime (Node 24.5+/26). Si el runtime no conoce el
// grupo, devuelve 'unsupported_runtime' y el control se omite en vez de fallar.
// ─────────────────────────────────────────────────────────────────────────────

export const PQ_GROUP = 'X25519MLKEM768';

export type TlsProbeStatus =
  | 'pq' // negocia X25519MLKEM768
  | 'classic' // TLS 1.3 solo con intercambio clásico
  | 'tls12' // no ofrece TLS 1.3 (TLS 1.2 o anterior)
  | 'unreachable' // no se pudo establecer ninguna conexión TLS
  | 'unsupported_runtime'; // nuestro runtime no soporta ML-KEM

export interface TlsProbeResult {
  status: TlsProbeStatus;
  host: string;
  /** Protocolo negociado en la conexión que sí funcionó (p. ej. TLSv1.3) */
  protocol?: string;
  error?: string;
}

interface HandshakeOk {
  ok: true;
  protocol: string | null;
}
interface HandshakeFail {
  ok: false;
  error: string;
  unsupported?: boolean;
}

function handshake(
  host: string,
  port: number,
  timeoutMs: number,
  options: { groups?: string; tls13Only?: boolean },
): Promise<HandshakeOk | HandshakeFail> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (r: HandshakeOk | HandshakeFail) => {
      if (settled) return;
      settled = true;
      resolve(r);
    };

    let socket: tls.TLSSocket;
    try {
      socket = tls.connect({
        host,
        port,
        servername: isIp(host) ? undefined : host,
        rejectUnauthorized: false,
        ...(options.groups ? { ecdhCurve: options.groups } : {}),
        ...(options.tls13Only ? { minVersion: 'TLSv1.3' as const } : {}),
      });
    } catch (err) {
      // OpenSSL sin el grupo: tls.connect lanza de forma síncrona al crear el contexto.
      done({ ok: false, error: err instanceof Error ? err.message : String(err), unsupported: true });
      return;
    }

    const timer = setTimeout(() => {
      socket.destroy();
      done({ ok: false, error: 'timeout' });
    }, timeoutMs);

    socket.once('secureConnect', () => {
      clearTimeout(timer);
      const protocol = socket.getProtocol();
      socket.end();
      done({ ok: true, protocol });
    });
    socket.once('error', (err: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      socket.destroy();
      done({ ok: false, error: err.code ?? err.message });
    });
  });
}

function isIp(host: string): boolean {
  return /^[\d.]+$/.test(host) || host.includes(':');
}

export async function probePqTls(
  host: string,
  { port = 443, timeoutMs = 5000 }: { port?: number; timeoutMs?: number } = {},
): Promise<TlsProbeResult> {
  const pq = await handshake(host, port, timeoutMs, { groups: PQ_GROUP, tls13Only: true });
  if (pq.ok) return { status: 'pq', host, protocol: pq.protocol ?? undefined };
  if (pq.unsupported) return { status: 'unsupported_runtime', host, error: pq.error };

  // El servidor rechazó el grupo post-cuántico (o la conexión falló): ¿responde con
  // los grupos clásicos? Así se separa "sin PQ" de "inaccesible".
  const classic = await handshake(host, port, timeoutMs, {});
  if (!classic.ok) return { status: 'unreachable', host, error: classic.error };
  if (classic.protocol === 'TLSv1.3') return { status: 'classic', host, protocol: classic.protocol };
  return { status: 'tls12', host, protocol: classic.protocol ?? undefined };
}
