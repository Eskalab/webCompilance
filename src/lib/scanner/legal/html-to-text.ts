// Convierte HTML crudo a texto plano para analizar señales legales.
// Sin dependencias externas: elimina scripts/estilos, tags y decodifica entidades comunes.

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&aacute;': 'á',
  '&eacute;': 'é',
  '&iacute;': 'í',
  '&oacute;': 'ó',
  '&uacute;': 'ú',
  '&ntilde;': 'ñ',
  '&Aacute;': 'Á',
  '&Eacute;': 'É',
  '&Iacute;': 'Í',
  '&Oacute;': 'Ó',
  '&Uacute;': 'Ú',
  '&Ntilde;': 'Ñ',
};

export function htmlToText(html: string): string {
  if (!html) return '';

  let text = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ');

  for (const [entity, char] of Object.entries(ENTITIES)) {
    text = text.split(entity).join(char);
  }
  // Entidades numéricas (&#225; → á)
  text = text.replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));

  return text.replace(/\s+/g, ' ').trim();
}

// Recorre un valor JSON y junta todas las cadenas de texto significativas.
function collectStrings(node: unknown, out: string[]): void {
  if (typeof node === 'string') {
    if (node.trim().length > 2) out.push(node);
  } else if (Array.isArray(node)) {
    for (const n of node) collectStrings(n, out);
  } else if (node && typeof node === 'object') {
    for (const n of Object.values(node)) collectStrings(n, out);
  }
}

// Extrae el texto embebido en JSON (SPAs de Next.js/React guardan el contenido
// en <script id="__NEXT_DATA__"> o en scripts application/json, no en el DOM visible).
export function extractEmbeddedJsonText(html: string): string {
  if (!html) return '';
  const blocks: string[] = [];
  const scriptRe = /<script\b[^>]*(?:id=["']__NEXT_DATA__["']|type=["']application\/json["'])[^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = scriptRe.exec(html)) !== null) {
    try {
      const out: string[] = [];
      collectStrings(JSON.parse(m[1].trim()), out);
      blocks.push(out.join(' '));
    } catch {
      /* JSON inválido: ignorar este bloque */
    }
  }
  // Las cadenas pueden traer HTML/entidades embebidos → limpiar con htmlToText.
  return htmlToText(blocks.join(' '));
}

// Texto para analizar una política: el visible más el embebido en JSON
// (SPAs de Next.js/React guardan el contenido en __NEXT_DATA__, no en el DOM).
// Si no hay JSON embebido, equivale al texto visible.
export function documentText(html: string): string {
  const visible = htmlToText(html);
  const embedded = extractEmbeddedJsonText(html);
  return embedded ? `${visible} ${embedded}`.trim() : visible;
}

// Quita un elemento completo (con sus hijos del mismo tipo) contando la
// profundidad de apertura/cierre: el regex perezoso se corta en el primer cierre
// cuando hay <div> anidados.
function removeElements(html: string, tag: string, attrTest?: (attrs: string) => boolean): string {
  const open = new RegExp(`<${tag}\\b([^>]*)>`, 'gi');
  const totalText = htmlToText(html).length;
  let out = '';
  let pos = 0;
  let m: RegExpExecArray | null;
  while ((m = open.exec(html)) !== null) {
    if (attrTest && !attrTest(m[1])) continue;
    const any = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
    any.lastIndex = open.lastIndex;
    let depth = 1;
    let end = html.length;
    let t: RegExpExecArray | null;
    while ((t = any.exec(html)) !== null) {
      depth += t[1] ? -1 : 1;
      if (depth === 0) {
        end = any.lastIndex;
        break;
      }
    }
    // Un "contenedor" que tiene más de la mitad del texto no es menú ni pie:
    // es el envoltorio de la página (p. ej. class="site has-header"). Se deja.
    if (totalText > 0 && htmlToText(html.slice(m.index, end)).length > totalText / 2) continue;
    out += html.slice(pos, m.index) + ' ';
    pos = end;
    open.lastIndex = end;
  }
  return out + html.slice(pos);
}

// Enlaces a redes sociales o mensajería: el ícono de "Facebook" en el pie no
// informa nada sobre el píxel de Facebook.
const SOCIAL_LINK =
  /<a\b[^>]*href=["'][^"']*(?:facebook\.com|fb\.com|instagram\.com|tiktok\.com|linkedin\.com|twitter\.com|x\.com\/|youtube\.com|youtu\.be|pinterest\.|wa\.me|whatsapp\.com|api\.whatsapp)[^"']*["'][^>]*>[\s\S]*?<\/a>/gi;

const CHROME_WORD = /(?:^|[\s_-])(?:footer|header|navbar|nav|menu|sidebar|widget-area)(?:[\s_-]|$)/i;
function isPageChrome(attrs: string): boolean {
  if (/data-elementor-type\s*=\s*["'](?:header|footer)["']/i.test(attrs)) return true;
  const re = /\b(?:class|id)\s*=\s*["']([^"']*)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrs)) !== null) if (CHROME_WORD.test(m[1])) return true;
  return false;
}

/**
 * Texto del CUERPO de una página de política: sin scripts, sin menú, cabecera,
 * pie, barras laterales ni enlaces a redes sociales. Sirve para saber qué dice la
 * política a un lector, no qué hay en el código de la página (que carga los mismos
 * rastreadores y pone el ícono de Facebook en el pie).
 * Si al quitar esas partes queda casi nada (tema raro), usa el texto completo
 * sin enlaces sociales.
 */
export function policyBodyText(html: string): string {
  if (!html) return '';
  const noSocial = html.replace(SOCIAL_LINK, ' ');
  let body = noSocial
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, ' ');
  for (const tag of ['nav', 'header', 'footer', 'aside']) body = removeElements(body, tag);
  for (const tag of ['div', 'section']) body = removeElements(body, tag, isPageChrome);
  const text = htmlToText(body);
  const full = documentText(noSocial);
  if (text.length < 400 && full.length >= 1000) return full;
  const embedded = extractEmbeddedJsonText(noSocial);
  return embedded ? `${text} ${embedded}`.trim() : text;
}
