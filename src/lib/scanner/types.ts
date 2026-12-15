import type { TlsProbeResult } from './tls-probe';

export interface ScanContext {
  url: string;
  html: string;
  robotsTxt: string;
  sitemapUrls: string[];
  privacyPolicyContent: string;
  privacyPolicyUrl: string | null;
  /** Otros documentos de la política enlazados desde la página (texto legible o '') */
  extraPolicyDocs?: ExtraPolicyDoc[];
  allLinks: LinkInfo[];
  fetchErrors: string[];
  responseHeaders: Record<string, string>;
  /** Intercambio de claves TLS del host final; null si el sitio no usa HTTPS */
  tlsProbe: TlsProbeResult | null;
}

export interface ExtraPolicyDoc {
  url: string;
  /** false si no se pudo descargar */
  fetched: boolean;
  /** Texto legible del documento; '' si es un PDF escaneado (imagen) o no se descargó */
  text: string;
}

export interface LinkInfo {
  href: string;
  text: string;
  location: 'footer' | 'nav' | 'body';
}

export interface CheckResult {
  checkId: string;
  status: 'pass' | 'fail' | 'warn' | 'skip';
  label: string;
  labelEs: string;
  details: string;
  detailsEs: string;
  suggestion: string;
  suggestionEs: string;
  tier: 'free' | 'premium';
  weight: number;
  meta: Record<string, unknown>;
}

export interface ScanResponse {
  id: string;
  url: string;
  scannedAt: string;
  score: number;
  checks: CheckResult[];
  summary: {
    total: number;
    pass: number;
    warn: number;
    fail: number;
    /** Duración del análisis en ms. Ausente en scans cacheados viejos. */
    durationMs?: number;
  };
}

export interface Check {
  id: string;
  label: string;
  tier: 'free' | 'premium';
  description: string;
  weight: number;
  run(context: ScanContext): Promise<CheckResult>;
}
