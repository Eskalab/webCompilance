import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import tls from 'node:tls';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { probePqTls, PQ_GROUP, type TlsProbeResult } from '@/lib/scanner/tls-probe';
import { pqTlsCheck } from '@/lib/scanner/checks/pq-tls';
import { ICD_AREAS } from '@/lib/scanner/icd';
import { FINDINGS } from '@/lib/scanner/findings';
import { ENGINE_VERSION } from '@/lib/scanner/scanner';
import type { ScanContext } from '@/lib/scanner/types';

// Servidores TLS locales (sin red externa): uno por cada comportamiento de servidor real.

let cert: Buffer;
let key: Buffer;
const servers: tls.Server[] = [];

function generateSelfSigned() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pq-tls-test-'));
  const keyPath = path.join(dir, 'key.pem');
  const certPath = path.join(dir, 'cert.pem');
  execFileSync('openssl', [
    'req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes',
    '-keyout', keyPath, '-out', certPath, '-days', '1', '-subj', '/CN=localhost',
  ], { stdio: 'ignore' });
  const result = { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) };
  fs.rmSync(dir, { recursive: true, force: true });
  return result;
}

function startServer(options: tls.TlsOptions): Promise<number> {
  return new Promise((resolve) => {
    const server = tls.createServer({ key, cert, ...options }, (socket) => socket.end());
    server.on('tlsClientError', () => {});
    servers.push(server);
    server.listen(0, '127.0.0.1', () => resolve((server.address() as net.AddressInfo).port));
  });
}

function closedPort(): Promise<number> {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address() as net.AddressInfo;
      srv.close(() => resolve(port));
    });
  });
}

beforeAll(() => {
  ({ key, cert } = generateSelfSigned());
});

afterAll(() => {
  for (const s of servers) s.close();
});

describe('sonda post-cuántica (probePqTls)', () => {
  it('detecta un servidor que negocia X25519MLKEM768', async () => {
    const port = await startServer({ ecdhCurve: `${PQ_GROUP}:X25519` });
    const r = await probePqTls('127.0.0.1', { port, timeoutMs: 3000 });
    expect(r.status).toBe('pq');
    expect(r.protocol).toBe('TLSv1.3');
  });

  it('marca como clásico un TLS 1.3 sin grupo post-cuántico', async () => {
    const port = await startServer({ ecdhCurve: 'X25519:prime256v1' });
    const r = await probePqTls('127.0.0.1', { port, timeoutMs: 3000 });
    expect(r.status).toBe('classic');
    expect(r.protocol).toBe('TLSv1.3');
  });

  it('marca un servidor que solo ofrece TLS 1.2', async () => {
    const port = await startServer({ maxVersion: 'TLSv1.2' });
    const r = await probePqTls('127.0.0.1', { port, timeoutMs: 3000 });
    expect(r.status).toBe('tls12');
    expect(r.protocol).toBe('TLSv1.2');
  });

  it('no confunde "sin PQ" con "inaccesible": puerto cerrado → unreachable', async () => {
    const port = await closedPort();
    const r = await probePqTls('127.0.0.1', { port, timeoutMs: 3000 });
    expect(r.status).toBe('unreachable');
  });

  it('el certificado inválido (autofirmado) no afecta la medición del intercambio de claves', async () => {
    // El servidor de prueba usa un certificado autofirmado: si la sonda lo validara, nunca daría 'pq'.
    const port = await startServer({ ecdhCurve: PQ_GROUP });
    const r = await probePqTls('127.0.0.1', { port, timeoutMs: 3000 });
    expect(r.status).toBe('pq');
  });
});

function ctx(tlsProbe: TlsProbeResult | null): ScanContext {
  return {
    url: 'https://ejemplo.co/', html: '<html></html>', robotsTxt: '', sitemapUrls: [], privacyPolicyContent: '',
    privacyPolicyUrl: null, allLinks: [], fetchErrors: [], responseHeaders: {}, tlsProbe,
  };
}

describe('control pq_tls', () => {
  const host = 'ejemplo.co';

  it.each([
    [{ status: 'pq', host, protocol: 'TLSv1.3' }, 'pass'],
    [{ status: 'classic', host, protocol: 'TLSv1.3' }, 'fail'],
    [{ status: 'tls12', host, protocol: 'TLSv1.2' }, 'fail'],
    [{ status: 'unreachable', host, error: 'ECONNREFUSED' }, 'skip'],
    [{ status: 'unsupported_runtime', host, error: 'Failed to set ECDH curve' }, 'skip'],
  ] as const)('%o → %s', async (probe, expected) => {
    const r = await pqTlsCheck.run(ctx(probe as TlsProbeResult));
    expect(r.status).toBe(expected);
    expect(r.checkId).toBe('pq_tls');
    expect(r.labelEs).toBe('Cifrado post-cuántico (TLS)');
  });

  it('un sitio sin HTTPS falla', async () => {
    const r = await pqTlsCheck.run(ctx(null));
    expect(r.status).toBe('fail');
  });

  it('califica duro: peso igual al control más pesado', () => {
    expect(pqTlsCheck.weight).toBe(10);
  });

  it('copy comercial: urgente, en presente y sin soluciones técnicas', async () => {
    const statuses = ['classic', 'tls12'] as const;
    const texts: string[] = [];
    for (const status of statuses) {
      const r = await pqTlsCheck.run(ctx({ status, host, protocol: status === 'classic' ? 'TLSv1.3' : 'TLSv1.2' }));
      texts.push(r.detailsEs, r.details, r.suggestionEs, r.suggestion);
      expect(r.suggestionEs).toContain('TDE');
    }
    const f = FINDINGS.pq_tls;
    texts.push(f.detectedOk.es, f.detectedBad.es, f.why.es, f.recOk.es, f.recBad.es, f.detectedBad.en, f.recBad.en);
    for (const t of texts) {
      expect(t).not.toMatch(/futur|cosechar|harvest|más adelante|later/i);
      expect(t).not.toMatch(/OpenSSL|nginx|Apache|Akamai|Fastly|activa el grupo|enable the hybrid/i);
    }
  });

  it('está en el área de seguridad del ICD, con copy ejecutivo, y el motor subió de versión', () => {
    expect(ICD_AREAS.find((a) => a.id === 'seguridad')?.checkIds).toContain('pq_tls');
    expect(FINDINGS.pq_tls?.title.es).toBe('Cifrado Post-Cuántico');
    expect(ENGINE_VERSION).toBeGreaterThanOrEqual(4);
  });

  it('el "por qué importa" cita a la NSA y enlaza fuentes oficiales por https', () => {
    const f = FINDINGS.pq_tls;
    expect(f.why.es).toContain('NSA');
    const urls = (f.sources ?? []).map((s) => new URL(s.url));
    expect(urls.length).toBeGreaterThanOrEqual(2);
    expect(urls.every((u) => u.protocol === 'https:')).toBe(true);
    expect(urls.some((u) => u.hostname === 'www.nsa.gov')).toBe(true);
  });
});
