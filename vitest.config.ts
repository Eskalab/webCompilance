import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    // tests/unit/regression: debe estar en verde. tests/unit/pixel: ESPERADO EN ROJO hasta implementar el Pixel.
    environment: 'node',
  },
});
