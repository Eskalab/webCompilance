import { Check, CheckResult, ScanContext } from '../types';
import { documentText } from '../legal/html-to-text';

// Menos texto que esto = documento ilegible (PDF escaneado como imagen).
const MIN_READABLE_LENGTH = 200;

// Página o sección de derechos del titular (habeas data / derechos ARCO).
// Fundamento: Ley 1581/2012 art. 8 y Decreto 1377/2013 art. 13 num. 3.

// Solo frases que hablan de derechos SOBRE LOS DATOS. Antes bastaba la palabra
// "derechos" en la URL o "tus derechos" en el texto, y pasaban enlaces como
// "valores de matrícula y otros derechos pecuniarios" (Javeriana) o "conoce tus
// derechos como consumidor".
const URL_KEYWORDS = [
  'derechos del titular', 'derechos titular', 'derechos de los titulares', 'derechos arco',
  'ejercer derechos', 'ejercicio de derechos', 'ejercer sus derechos', 'ejercer tus derechos',
  'habeas data', 'data subject rights', 'privacy rights', 'direitos do titular', 'direitos titular',
];

const TEXT_KEYWORDS = [
  'derechos arco', 'derechos del titular', 'derechos de los titulares', 'ejercer derechos',
  'ejercer tus derechos', 'ejercer sus derechos', 'ejercicio de derechos', 'data subject rights',
  'your privacy rights', 'direitos do titular', 'habeas data',
];

// Aunque coincida una frase, estos enlaces no son de datos personales.
const NOT_DATA_RIGHTS = /autor|reservad|copyright|propiedad intelectual|pecuni|matr[ií]cula|consumidor|garant[ií]a|devoluci|retracto/i;

const POLICY_CONTENT_KEYWORDS = [
  'derechos del titular', 'derechos que le asisten', 'ejercer sus derechos',
  'conocer, actualizar y rectificar', 'habeas data', 'derechos arco',
];

// Compara por palabra completa: normaliza los separadores de URL (- / _ .) a
// espacios para que 'arco' matchee en 'derechos-arco' pero NO dentro de
// 'narcotrafico'. Sirve para keywords de una o varias palabras.
function urlIncludesKeyword(href: string, keywords: string[]): boolean {
  const normalized = ` ${href.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
  return keywords.some((kw) => normalized.includes(` ${kw.replace(/-/g, ' ')} `));
}

export const dataRightsCheck: Check = {
  id: 'data_rights',
  label: 'Data Subject Rights (Habeas Data)',
  tier: 'free',
  description: 'Checks that your site informs visitors how to exercise their data rights (Ley 1581, art. 8).',
  weight: 4,

  async run(context: ScanContext): Promise<CheckResult> {
    const { allLinks, sitemapUrls, privacyPolicyContent } = context;

    // 1. Link o página dedicada a derechos del titular
    for (const link of allLinks) {
      const lowerText = link.text.toLowerCase();
      if (NOT_DATA_RIGHTS.test(lowerText) || NOT_DATA_RIGHTS.test(link.href)) continue;
      if (TEXT_KEYWORDS.some((kw) => lowerText.includes(kw)) || urlIncludesKeyword(link.href, URL_KEYWORDS)) {
        return {
          checkId: this.id,
          status: 'pass',
          label: this.label,
          labelEs: 'Derechos del Titular (Habeas Data)',
          details: `Data rights link found: "${link.text}" → ${link.href} (location: ${link.location}).`,
          detailsEs: `Enlace de derechos del titular encontrado: "${link.text}" → ${link.href} (ubicación: ${link.location}).`,
          suggestion: '',
          suggestionEs: '',
          tier: this.tier,
          weight: this.weight,
          meta: { href: link.href, text: link.text, location: link.location },
        };
      }
    }

    for (const url of sitemapUrls) {
      if (!NOT_DATA_RIGHTS.test(url) && urlIncludesKeyword(url, URL_KEYWORDS)) {
        return {
          checkId: this.id,
          status: 'pass',
          label: this.label,
          labelEs: 'Derechos del Titular (Habeas Data)',
          details: `Data rights page found in sitemap: ${url}.`,
          detailsEs: `Página de derechos del titular encontrada en el sitemap: ${url}.`,
          suggestion: 'Consider adding a visible link in your footer so data subjects can find it easily.',
          suggestionEs: 'Considera agregar un enlace visible en el footer para que los titulares la encuentren fácilmente.',
          tier: this.tier,
          weight: this.weight,
          meta: { sitemapUrl: url },
        };
      }
    }

    // 2. Derechos mencionados dentro de la política de tratamiento
    const policyLower = privacyPolicyContent.toLowerCase();
    if (policyLower && POLICY_CONTENT_KEYWORDS.some((kw) => policyLower.includes(kw))) {
      return {
        checkId: this.id,
        status: 'warn',
        label: this.label,
        labelEs: 'Derechos del Titular (Habeas Data)',
        details: 'Data subject rights are mentioned inside your privacy policy, but there is no dedicated page or visible link explaining how to exercise them.',
        detailsEs: 'Los derechos del titular se mencionan dentro de tu política de tratamiento, pero no hay una página dedicada o enlace visible que explique cómo ejercerlos.',
        suggestion: 'Add a dedicated section or page explaining how data subjects can exercise their rights (access, correction, deletion, revocation) and through which channel, with the legal response times (10/15 business days).',
        suggestionEs: 'Agrega una sección o página dedicada que explique cómo el titular puede ejercer sus derechos (conocer, actualizar, rectificar, suprimir, revocar) y por qué canal, con los plazos legales de respuesta (10/15 días hábiles).',
        tier: this.tier,
        weight: this.weight,
        meta: { foundInPolicy: true },
      };
    }

    // 3. Derechos dentro de otro documento de la política (p. ej. la Política de
    //    tratamiento en PDF aparte de la página de privacidad)
    const extraDocs = context.extraPolicyDocs ?? [];
    const docWithRights = extraDocs.find((d) => {
      const lower = d.text.toLowerCase();
      return POLICY_CONTENT_KEYWORDS.some((kw) => lower.includes(kw));
    });
    if (docWithRights) {
      return {
        checkId: this.id,
        status: 'warn',
        label: this.label,
        labelEs: 'Derechos del Titular (Habeas Data)',
        details: `Data subject rights are mentioned in a policy document (${docWithRights.url}), but there is no dedicated page or visible link explaining how to exercise them.`,
        detailsEs: `Los derechos del titular se mencionan en un documento de tu política (${docWithRights.url}), pero no hay una página dedicada o enlace visible que explique cómo ejercerlos.`,
        suggestion: 'Add a dedicated section or page explaining how data subjects can exercise their rights (access, correction, deletion, revocation) and through which channel, with the legal response times (10/15 business days).',
        suggestionEs: 'Agrega una sección o página dedicada que explique cómo el titular puede ejercer sus derechos (conocer, actualizar, rectificar, suprimir, revocar) y por qué canal, con los plazos legales de respuesta (10/15 días hábiles).',
        tier: this.tier,
        weight: this.weight,
        meta: { foundInPolicy: true, documentUrl: docWithRights.url },
      };
    }

    // 4. Hay un documento de política que no se puede leer (PDF escaneado como
    //    imagen): no afirmamos que falten los derechos, decimos que no se pudo verificar.
    const policyIsUnreadablePdf =
      !!context.privacyPolicyUrl &&
      /\.pdf(?:$|\?)/i.test(context.privacyPolicyUrl) &&
      documentText(privacyPolicyContent).length < MIN_READABLE_LENGTH;
    const unreadableDoc = policyIsUnreadablePdf
      ? context.privacyPolicyUrl!
      : extraDocs.find((d) => d.fetched && d.text.trim().length < MIN_READABLE_LENGTH)?.url;
    if (unreadableDoc) {
      return {
        checkId: this.id,
        status: 'warn',
        label: this.label,
        labelEs: 'Derechos del Titular (Habeas Data)',
        details: `Your site links a policy document (${unreadableDoc}) that cannot be read as text (for example, a scanned PDF), so we could not verify whether it explains data subject rights. A scanned document is also hard to read for people and assistive technologies.`,
        detailsEs: `Tu sitio enlaza un documento de la política (${unreadableDoc}) que no se puede leer como texto (por ejemplo, un PDF escaneado), así que no pudimos verificar si explica los derechos del titular. Un documento escaneado también es difícil de leer para las personas y las tecnologías de asistencia.`,
        suggestion: 'Publish the policy as text (a web page or a text PDF) and add a visible section explaining how data subjects can exercise their rights and through which channel.',
        suggestionEs: 'Publica la política como texto (página web o PDF con texto) y agrega una sección visible que explique cómo el titular puede ejercer sus derechos y por qué canal.',
        tier: this.tier,
        weight: this.weight,
        meta: { unreadableDocument: unreadableDoc },
      };
    }

    return {
      checkId: this.id,
      status: 'fail',
      label: this.label,
      labelEs: 'Derechos del Titular (Habeas Data)',
      details: 'No information found about data subject rights (access, correction, deletion, revocation). Ley 1581 (art. 8) grants these rights and your site must inform how to exercise them.',
      detailsEs: 'No se encontró información sobre los derechos del titular (conocer, actualizar, rectificar, suprimir, revocar). La Ley 1581 (art. 8) otorga estos derechos y tu sitio debe informar cómo ejercerlos.',
      suggestion: 'Create a data rights section or page with the channel to submit requests (e.g. a dedicated email) and the legal response times: 10 business days for queries, 15 for claims.',
      suggestionEs: 'Crea una sección o página de derechos del titular con el canal para radicar solicitudes (ej. un email dedicado) y los plazos legales de respuesta: 10 días hábiles para consultas, 15 para reclamos.',
      tier: this.tier,
      weight: this.weight,
      meta: {},
    };
  },
};
