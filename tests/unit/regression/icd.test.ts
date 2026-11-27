import { describe, it, expect } from 'vitest';
import { getICDLevel, ICD_AREAS } from '@/lib/scanner/icd';

describe('Índice de Confianza Digital (regresión)', () => {
  it('cada puntaje 0..100 cae en exactamente un nivel', () => {
    for (let s = 0; s <= 100; s++) {
      const l = getICDLevel(s);
      expect(l, `score ${s}`).toBeTruthy();
      expect(s).toBeGreaterThanOrEqual(l.min);
      expect(s).toBeLessThanOrEqual(l.max);
    }
  });
  it('define las 4 áreas', () => {
    expect(ICD_AREAS.map((a) => a.id)).toEqual(['privacidad', 'seguridad', 'cookies', 'transparencia']);
  });
});
