import { Check, CheckResult, ScanContext } from '../types';

export const mixedContentCheck: Check = {
  id: 'mixed_content',
  label: 'Mixed Content',
  tier: 'free',
  description: 'Detects HTTP resources (images, scripts, CSS) loaded on an HTTPS page.',
  weight: 7,

  async run(context: ScanContext): Promise<CheckResult> {
    if (!context.url.startsWith('https://')) {
      return {
        checkId: this.id,
        status: 'skip',
        label: this.label,
        labelEs: 'Contenido Mixto',
        details: 'Site does not use HTTPS — mixed content check skipped.',
        detailsEs: 'El sitio no usa HTTPS — verificación omitida.',
        suggestion: '',
        suggestionEs: '',
        tier: this.tier,
        weight: this.weight,
        meta: {},
      };
    }

    if (!context.html) {
      return {
        checkId: this.id,
        status: 'warn',
        label: this.label,
        labelEs: 'Contenido Mixto',
        details: 'Could not fetch page HTML to verify mixed content.',
        detailsEs: 'No se pudo obtener el HTML para verificar contenido mixto.',
        suggestion: 'Manually verify that all resources (images, scripts, CSS) load over HTTPS.',
        suggestionEs: 'Verifica manualmente que todos los recursos (imágenes, scripts, CSS) carguen por HTTPS.',
        tier: this.tier,
        weight: this.weight,
        meta: {},
      };
    }

    // Match src="http://, href="http://, data="http:// — excluding same-origin relative URLs
    const { active, passive } = findInsecureResources(context.html);

    if (active.length === 0 && passive.length === 0) {
      return {
        checkId: this.id,
        status: 'pass',
        label: this.label,
        labelEs: 'Contenido Mixto',
        details: 'No mixed content detected. All resources appear to load over HTTPS.',
        detailsEs: 'No se detectó contenido mixto. Todos los recursos cargan por HTTPS.',
        suggestion: '',
        suggestionEs: '',
        tier: this.tier,
        weight: this.weight,
        meta: { found: [] },
      };
    }

    const examples = [...active, ...passive].slice(0, 3);
    const exEs = examples.map((r) => `${KIND_ES[r.kind]} ${r.url}`).join('; ');
    const exEn = examples.map((r) => `${r.kind} ${r.url}`).join('; ');

    // Scripts, iframes y hojas de estilo por http: el navegador los BLOQUEA y la
    // página se rompe → fail. Imágenes, video y audio: Chrome intenta pasarlos a
    // https solo; si no puede, no se ven y el candado se pierde → warn.
    if (active.length > 0) {
      return {
        checkId: this.id,
        status: 'fail',
        label: this.label,
        labelEs: 'Contenido Mixto',
        details: `Found ${active.length + passive.length} HTTP resource(s) loaded on an HTTPS page (${active.length} scripts, frames or stylesheets, which browsers block). Examples: ${exEn}.`,
        detailsEs: `Se encontraron ${active.length + passive.length} recurso(s) cargados por HTTP en una página HTTPS (${active.length} son scripts, marcos o estilos, que el navegador bloquea). Ejemplos: ${exEs}.`,
        suggestion: 'Change these resource URLs to HTTPS. Blocked scripts and stylesheets can break the page.',
        suggestionEs: 'Cambia estas direcciones a HTTPS. Los scripts y estilos bloqueados pueden romper la página.',
        tier: this.tier,
        weight: this.weight,
        meta: { found: examples.map((r) => r.url), active: active.length, passive: passive.length },
      };
    }

    return {
      checkId: this.id,
      status: 'warn',
      label: this.label,
      labelEs: 'Contenido Mixto',
      details: `Found ${passive.length} image or media file(s) loaded over HTTP on an HTTPS page. Browsers try to upgrade them; if they cannot, they are not shown and the padlock is lost. Examples: ${exEn}.`,
      detailsEs: `Se encontraron ${passive.length} imagen(es) o archivo(s) multimedia cargados por HTTP en una página HTTPS. El navegador intenta pasarlos a HTTPS; si no puede, no se muestran y se pierde el candado de seguridad. Ejemplos: ${exEs}.`,
      suggestion: 'Change these image or media URLs to HTTPS.',
      suggestionEs: 'Cambia estas direcciones de imágenes o multimedia a HTTPS.',
      tier: this.tier,
      weight: this.weight,
      meta: { found: examples.map((r) => r.url), active: 0, passive: passive.length },
    };
  },
};

type Kind = 'script' | 'iframe' | 'stylesheet' | 'object' | 'image' | 'media' | 'icon';
const KIND_ES: Record<Kind, string> = {
  script: 'script', iframe: 'marco (iframe)', stylesheet: 'hoja de estilos', object: 'objeto embebido',
  image: 'imagen', media: 'video/audio', icon: 'ícono',
};
const ACTIVE: Kind[] = ['script', 'iframe', 'stylesheet', 'object'];

interface Insecure { kind: Kind; url: string }

const HTTP_URL = /^\s*http:\/\//i;

function attr(attrs: string, name: string): string | null {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(attrs);
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : null;
}

/**
 * Recursos que el navegador CARGA dentro de la página por http://. No cuentan:
 * enlaces <a href> (la persona hace clic y se va a otra página), <link> que no
 * cargan nada (profile, canonical, alternate, shortlink…), <form action> (lo
 * revisa form_security) ni direcciones escritas dentro de scripts o JSON.
 */
export function findInsecureResources(html: string): { active: Insecure[]; passive: Insecure[] } {
  // Cuerpo de scripts y <noscript> fuera (no son etiquetas que el navegador cargue
  // con JS activo); la etiqueta <script src> se conserva.
  const clean = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi, '$1</script>')
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ');
  const found: Insecure[] = [];
  const add = (kind: Kind, url: string | null) => {
    if (url && HTTP_URL.test(url)) found.push({ kind, url: url.trim() });
  };
  const tagRe = /<(img|script|iframe|frame|embed|object|video|audio|source|track|link|input)\b([^>]*)>/gi;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(clean)) !== null) {
    const tag = m[1].toLowerCase();
    const a = m[2];
    switch (tag) {
      case 'script': add('script', attr(a, 'src')); break;
      case 'iframe': case 'frame': add('iframe', attr(a, 'src')); break;
      case 'embed': add('object', attr(a, 'src')); break;
      case 'object': add('object', attr(a, 'data')); break;
      case 'img': {
        add('image', attr(a, 'src'));
        // Carga diferida de WordPress: el script copia data-src a src.
        add('image', attr(a, 'data-src'));
        add('image', attr(a, 'data-lazy-src'));
        const set = attr(a, 'srcset');
        if (set && /(?:^|,)\s*http:\/\//i.test(set)) add('image', set.split(',').map((x) => x.trim().split(/\s+/)[0]).find((u) => HTTP_URL.test(u)) ?? null);
        break;
      }
      case 'video': add('media', attr(a, 'src')); add('image', attr(a, 'poster')); break;
      case 'audio': case 'source': case 'track': add('media', attr(a, 'src')); break;
      case 'input':
        if ((attr(a, 'type') ?? '').toLowerCase() === 'image') add('image', attr(a, 'src'));
        break;
      case 'link': {
        const rel = (attr(a, 'rel') ?? '').toLowerCase();
        const as = (attr(a, 'as') ?? '').toLowerCase();
        const href = attr(a, 'href');
        if (/\bstylesheet\b/.test(rel)) add('stylesheet', href);
        else if (/\b(?:modulepreload|preload)\b/.test(rel)) add(as === 'image' || as === 'font' ? 'image' : 'script', href);
        else if (/\bicon\b|apple-touch-icon|\bmanifest\b/.test(rel)) add('icon', href);
        break;
      }
    }
  }
  // CSS en <style> o style="": @import carga una hoja (activo), url() una imagen.
  const css = [...clean.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((x) => x[1])
    .concat([...clean.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map((x) => x[1]));
  for (const block of css) {
    for (const im of block.matchAll(/@import\s+(?:url\()?\s*["']?(http:\/\/[^"')\s;]+)/gi)) add('stylesheet', im[1]);
    for (const u of block.matchAll(/url\(\s*["']?(http:\/\/[^"')\s]+)/gi)) {
      if (!/@import\s+url\(\s*["']?$/i.test(block.slice(0, u.index! + 4))) add('image', u[1]);
    }
  }
  const seen = new Set<string>();
  const unique = found.filter((r) => (seen.has(r.url) ? false : (seen.add(r.url), true)));
  return {
    active: unique.filter((r) => ACTIVE.includes(r.kind)),
    passive: unique.filter((r) => !ACTIVE.includes(r.kind)),
  };
}
