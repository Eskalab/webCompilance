# Tests del Pixel de Meta + CAPI (rama feat/meta-pixel)

ESTADO: **ESPERADO EN ROJO** hasta que la implementación esté terminada. Cada test cita el
requisito legal (REQ-L-xx) de `requisitos-legales-pixel.md` que verifica.

- Nada sale a Meta: `connect.facebook.net` se sirve con `tests/e2e/support/fbevents-stub.js`;
  `facebook.com/tr`, `graph.facebook.com` y `wa.me` se interceptan. En el servidor,
  `tests/e2e/support/server-guard.mjs` intercepta fetch/http hacia Meta y Brevo y lo registra en `.e2e/outbound.jsonl`.
- El dev server de e2e arranca con `DATABASE_URL` inalcanzable (no se escribe en Neon) y sin `BREVO_API_KEY`.
- `E2E_REAL_FBEVENTS=1` deja pasar solo `fbevents.js` real (para ver dl/rl/autoConfig reales; los /tr siguen bloqueados).
- `E2E_CAPI_PATH=/api/...` fija la ruta CAPI si la detección automática (`/api/*meta|capi|conversion|fb|pixel|event*`) no la encuentra.

Correr: `npm run test:e2e:pixel` (o `npx playwright test --project=pixel -g "REQ-L-01"`).
