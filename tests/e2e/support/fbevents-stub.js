/* eslint-disable */
/* Sustituto de connect.facebook.net/.../fbevents.js para e2e (nunca se carga el real).
 * Procesa la cola de fbq igual que el script real, registra cada llamada en
 * window.__metaStub y emite GET https://www.facebook.com/tr/?id=&ev=&dl=&rl=&cd[..]&ud[..]
 * (interceptadas por Playwright), para poder contar eventos y revisar parámetros. */
(function () {
  var w = window;
  var f = w.fbq;
  if (!f) {
    f = w.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
    f.queue = []; f.push = f; w._fbq = f;
  }
  var log = (w.__metaStub = w.__metaStub || { calls: [], pixels: {}, autoConfig: {}, autoConfigBeforeInit: {}, consent: null, loads: 0 });
  log.loads++;
  function getCookie(n) { var m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? m[1] : null; }
  function cookies() {
    if (!getCookie('_fbp')) document.cookie = '_fbp=fb.1.' + Date.now() + '.' + Math.floor(Math.random() * 1e10) + '; path=/; max-age=7776000; SameSite=Lax';
    var m = location.search.match(/[?&]fbclid=([^&]+)/);
    if (m) document.cookie = '_fbc=fb.1.' + Date.now() + '.' + m[1] + '; path=/; max-age=7776000; SameSite=Lax';
  }
  function send(pid, ev, cd, opts) {
    if (log.consent === 'revoke') return;
    var p = new URLSearchParams();
    p.set('id', pid); p.set('ev', ev); p.set('dl', location.href); p.set('rl', document.referrer);
    p.set('ts', String(Date.now()));
    var ud = log.pixels[pid] && log.pixels[pid].ud;
    if (ud) for (var k in ud) p.set('ud[' + k + ']', String(ud[k]));
    if (cd) for (var c in cd) p.set('cd[' + c + ']', typeof cd[c] === 'object' ? JSON.stringify(cd[c]) : String(cd[c]));
    if (opts && opts.eventID) p.set('eid', String(opts.eventID));
    var fbp = getCookie('_fbp'); if (fbp) p.set('fbp', fbp);
    new Image().src = 'https://www.facebook.com/tr/?' + p.toString();
  }
  function handle(args) {
    var a = Array.prototype.slice.call(args);
    try { log.calls.push(JSON.parse(JSON.stringify(a))); } catch (e) { log.calls.push([String(a[0]), String(a[1])]); }
    var m = a[0];
    if (m === 'init') { log.pixels[a[1]] = { ud: a[2] || null }; cookies(); }
    else if (m === 'set' && a[1] === 'autoConfig') { log.autoConfig[a[3]] = a[2]; log.autoConfigBeforeInit[a[3]] = !log.pixels[a[3]]; }
    else if (m === 'set' && a[1] === 'userData') { for (var id in log.pixels) log.pixels[id].ud = Object.assign({}, log.pixels[id].ud, a[2]); }
    else if (m === 'consent') { log.consent = a[1]; }
    else if (m === 'track' || m === 'trackCustom') { for (var pid in log.pixels) send(pid, a[1], a[2], a[3]); }
    else if (m === 'trackSingle' || m === 'trackSingleCustom') { send(a[1], a[2], a[3], a[4]); }
  }
  f.callMethod = function () { handle(arguments); };
  var q = f.queue || []; f.queue = [];
  for (var i = 0; i < q.length; i++) handle(q[i]);
  f.loaded = true; f.version = '2.9.e2e-stub';
})();
