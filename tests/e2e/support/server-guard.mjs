// Precarga del dev server de e2e (NODE_OPTIONS=--import). Garantiza que, durante los
// tests, el servidor NUNCA hable con Meta (graph.facebook.com / facebook.com) ni con Brevo:
// las llamadas se registran en .e2e/outbound.jsonl y se responden con un éxito falso.
// También deja un marcador (.e2e/server-guard.pids) para que los tests sepan que el
// servidor corre protegido (si se reutiliza un server ajeno, esos tests se saltan).
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';

const dir = path.resolve(process.cwd(), '.e2e');
fs.mkdirSync(dir, { recursive: true });
const LOG = path.join(dir, 'outbound.jsonl');
try {
  fs.appendFileSync(path.join(dir, 'server-guard.pids'), process.pid + '\n');
} catch {}

const BLOCKED = /(^|\.)(facebook\.com|facebook\.net|fbcdn\.net|brevo\.com|sendinblue\.com)$/i;
const log = (entry) => {
  try { fs.appendFileSync(LOG, JSON.stringify({ ts: Date.now(), pid: process.pid, ...entry }) + '\n'); } catch {}
};

const origFetch = globalThis.fetch;
if (origFetch && !globalThis.__e2eGuard) {
  globalThis.__e2eGuard = true;
  globalThis.fetch = async function guardedFetch(input, init) {
    let url = '';
    try { url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url; } catch {}
    let host = '';
    try { host = new URL(url).hostname; } catch {}
    if (host && BLOCKED.test(host)) {
      let body = init && init.body;
      try {
        if (body == null && typeof Request !== 'undefined' && input instanceof Request) body = await input.clone().text();
        else if (body instanceof URLSearchParams) body = body.toString();
        else if (body && typeof body !== 'string') body = typeof body.text === 'function' ? await body.text() : String(body);
      } catch { body = '[unreadable]'; }
      const method = (init && init.method) || (input && input.method) || 'GET';
      log({ via: 'fetch', url, method, body: body ?? null });
      const meta = /facebook/i.test(host);
      return new Response(JSON.stringify(meta ? { events_received: 1, fbtrace_id: 'e2e-guard' } : { messageId: 'e2e-guard' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return origFetch.apply(this, arguments);
  };

  // Clientes basados en http/https (p. ej. axios del SDK de Meta): se redirigen a un puerto cerrado.
  for (const mod of [http, https]) {
    for (const fn of ['request', 'get']) {
      const orig = mod[fn];
      mod[fn] = function guarded(...args) {
        const a0 = args[0];
        let host = '';
        try {
          host = typeof a0 === 'string' ? new URL(a0).hostname : a0 instanceof URL ? a0.hostname : (a0 && (a0.hostname || a0.host)) || '';
        } catch {}
        if (host && BLOCKED.test(String(host).split(':')[0])) {
          log({ via: `node:${fn}`, url: String(typeof a0 === 'string' || a0 instanceof URL ? a0 : host + (a0.path || '')), method: (a0 && a0.method) || 'GET', body: '[http body no capturado]' });
          return orig.call(mod, 'http://127.0.0.1:9/e2e-blocked');
        }
        return orig.apply(mod, args);
      };
    }
  }
}
