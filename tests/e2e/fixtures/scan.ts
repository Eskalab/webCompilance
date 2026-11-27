// Escaneo falso para /results: evita BD (Neon) y escaneos reales.
export const FAKE_SCAN_ID = 'e2e-fake-scan-0001';

const check = (checkId: string, status: 'pass' | 'warn' | 'fail') => ({
  checkId,
  status,
  label: checkId,
  labelEs: checkId,
  details: '',
  detailsEs: '',
  suggestion: '',
  suggestionEs: '',
  tier: 'free' as const,
  weight: 10,
  meta: {},
});

export const FAKE_SCAN = {
  id: FAKE_SCAN_ID,
  url: 'ejemplo-e2e.com',
  scannedAt: '2026-01-01T00:00:00.000Z',
  score: 55,
  checks: [
    check('privacy_policy', 'fail'),
    check('data_rights', 'warn'),
    check('cookie_banner', 'fail'),
    check('cookie_policy', 'warn'),
    check('forms_consent', 'fail'),
    check('third_party', 'warn'),
    check('ssl', 'pass'),
    check('mixed_content', 'pass'),
    check('form_security', 'pass'),
    check('security_headers', 'warn'),
  ],
  summary: { total: 10, pass: 3, warn: 4, fail: 3, durationMs: 1234 },
};
