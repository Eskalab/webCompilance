import { Check, CheckResult, ScanContext } from '../types';
import { policyBodyText } from '../legal/html-to-text';

interface ServiceConfig {
  scripts: string[];
  /**
   * Cómo puede nombrar la política a este servicio (o a su empresa), sobre el
   * TEXTO que lee una persona. Sin palabras genéricas como "analítica": decir
   * "usamos herramientas de analítica" no informa a quién se entregan los datos.
   */
  names: RegExp;
  country: string;
}

// "Google" a secas cuenta (nombra a la empresa que recibe los datos), salvo
// cuando es un producto que no tiene que ver con el rastreo: el navegador (las
// políticas explican cómo borrar cookies "en Google Chrome"), el mapa del pie,
// un televisor del menú de una tienda ("Google TV") o la red social Google Plus.
const GOOGLE =
  /\bgoogle\b(?!\s*(?:chrome|maps|play|fonts|drive|meet|forms|docs|workspace|tv|home|nest|plus|\+|pixel|store|pay|wallet|cloud|earth|translate|traductor)\b)|google\s+analytics|google\s+tag\s+manager/;

const KNOWN_SERVICES: Record<string, ServiceConfig> = {
  'Google Analytics': {
    scripts: ['google-analytics.com', 'googletagmanager.com', 'gtag/js', 'ga.js', 'analytics.js'],
    names: GOOGLE,
    country: 'United States',
  },
  'Facebook Pixel': {
    scripts: ['connect.facebook.net', 'fbevents.js', 'facebook.com/tr'],
    names: /facebook|\bmeta\s+(?:platforms|pixel|ads)\b|p[ií]xel\s+de\s+meta/,
    country: 'United States',
  },
  'Hotjar': {
    scripts: ['hotjar.com', 'static.hotjar.com'],
    names: /hotjar/,
    country: 'European Union',
  },
  'TikTok Pixel': {
    scripts: ['analytics.tiktok.com'],
    names: /tik\s?tok/,
    country: 'United States / Singapore',
  },
  'LinkedIn Insight': {
    scripts: ['snap.licdn.com', 'linkedin.com/insight'],
    names: /linkedin/,
    country: 'United States',
  },
  'Google Ads': {
    scripts: ['googleads.g.doubleclick.net', 'googlesyndication.com', 'googleadservices.com'],
    names: new RegExp(`${GOOGLE.source}|doubleclick|adwords`),
    country: 'United States',
  },
  'Microsoft Clarity': {
    scripts: ['clarity.ms'],
    names: /\bclarity\b|\bmicrosoft\b/,
    country: 'United States',
  },
  'Microsoft Ads (Bing)': {
    scripts: ['bat.bing.com'],
    names: /\bbing\b|\bmicrosoft\b/,
    country: 'United States',
  },
  'Pinterest Tag': {
    scripts: ['s.pinimg.com/ct', 'ct.pinterest.com'],
    names: /pinterest/,
    country: 'United States',
  },
  'Crisp': {
    scripts: ['client.crisp.chat'],
    names: /\bcrisp\b/,
    country: 'European Union',
  },
  'Intercom': {
    scripts: ['widget.intercom.io'],
    names: /intercom/,
    country: 'United States',
  },
  'HubSpot': {
    scripts: ['js.hs-scripts.com', 'js.hubspot.com'],
    names: /hubspot/,
    country: 'United States',
  },
};

const TRANSFER_KEYWORDS = [
  'transferencia internacional', 'international transfer',
  'transferencia de datos', 'data transfer',
  'datos fuera del país', 'datos al exterior',
  'servidores en el exterior', 'servidores fuera',
  'terceros países', 'cross-border', 'transfronterizo',
  'estados unidos', 'united states',
  'union europea', 'european union',
];

export const thirdPartyCheck: Check = {
  id: 'third_party',
  label: 'Third-Party Scripts Disclosure',
  tier: 'premium',
  description: 'Detects third-party tracking scripts and checks if they are disclosed in your privacy policy.',
  weight: 6,

  async run(context: ScanContext): Promise<CheckResult> {
    const { html, privacyPolicyContent, extraPolicyDocs = [] } = context;

    if (!html) {
      return {
        checkId: this.id,
        status: 'skip',
        label: this.label,
        labelEs: 'Divulgación de Scripts de Terceros',
        details: 'Could not fetch front page HTML to scan for scripts.',
        detailsEs: 'No se pudo obtener el HTML de la página principal para buscar scripts.',
        suggestion: 'Make sure your site is publicly accessible.',
        suggestionEs: 'Asegúrate de que tu sitio sea accesible públicamente.',
        tier: this.tier,
        weight: this.weight,
        meta: {},
      };
    }

    // Detect scripts in HTML
    const detected = detectScripts(html);

    if (detected.length === 0) {
      return {
        checkId: this.id,
        status: 'pass',
        label: this.label,
        labelEs: 'Divulgación de Scripts de Terceros',
        details: 'No third-party tracking scripts detected on your front page.',
        detailsEs: 'No se detectaron scripts de rastreo de terceros en tu página principal.',
        suggestion: '',
        suggestionEs: '',
        tier: this.tier,
        weight: this.weight,
        meta: {},
      };
    }

    // Se compara con lo que la política le DICE al lector: texto del cuerpo, sin
    // scripts, menú, pie ni íconos de redes (la página de la política carga los
    // mismos rastreadores y antes eso contaba como "divulgado"). También cuentan
    // los otros documentos de la política (p. ej. la de cookies).
    const privacyLower = [policyBodyText(privacyPolicyContent), ...extraPolicyDocs.map((d) => d.text)]
      .join(' ')
      .toLowerCase();
    const disclosed: string[] = [];
    const undisclosed: string[] = [];

    for (const service of detected) {
      if (isDisclosed(service, privacyLower)) {
        disclosed.push(service);
      } else {
        undisclosed.push(service);
      }
    }

    // Check for international transfer disclosure
    const mentionsTransfer = TRANSFER_KEYWORDS.some((kw) =>
      privacyLower.includes(kw),
    );

    const foreignServices = detected
      .filter((s) => KNOWN_SERVICES[s])
      .map((s) => `${s} (${KNOWN_SERVICES[s].country})`);

    if (undisclosed.length === 0) {
      const detailsEn = `Third-party scripts detected and all disclosed in privacy policy: ${disclosed.join(', ')}.`;
      const detailsEs = `Scripts de terceros detectados y todos divulgados en la política de privacidad: ${disclosed.join(', ')}.`;

      if (foreignServices.length > 0 && !mentionsTransfer) {
        return {
          checkId: this.id,
          status: 'warn',
          label: this.label,
          labelEs: 'Divulgación de Scripts de Terceros',
          details: detailsEn + ` However, international data transfer is not mentioned. Services processing data abroad: ${foreignServices.join(', ')}.`,
          detailsEs: detailsEs + ` Sin embargo, no se menciona la transferencia internacional de datos. Servicios que procesan datos en el exterior: ${foreignServices.join(', ')}.`,
          suggestion: 'Add an "International Data Transfer" section to your privacy policy explaining which services transfer data abroad and what safeguards are in place.',
          suggestionEs: 'Agrega una sección de "Transferencia Internacional de Datos" a tu política de privacidad explicando qué servicios transfieren datos al exterior y qué medidas de protección existen.',
          tier: this.tier,
          weight: this.weight,
          meta: { detected, disclosed, foreignServices },
        };
      }
      return {
        checkId: this.id,
        status: 'pass',
        label: this.label,
        labelEs: 'Divulgación de Scripts de Terceros',
        details: detailsEn,
        detailsEs,
        suggestion: '',
        suggestionEs: '',
        tier: this.tier,
        weight: this.weight,
        meta: { detected, disclosed },
      };
    }

    let detailsEn = `Third-party scripts detected but NOT mentioned in your privacy policy: ${undisclosed.join(', ')}.`;
    let detailsEs = `Scripts de terceros detectados pero NO mencionados en tu política de privacidad: ${undisclosed.join(', ')}.`;
    if (disclosed.length > 0) {
      detailsEn += ` Already disclosed: ${disclosed.join(', ')}.`;
      detailsEs += ` Ya divulgados: ${disclosed.join(', ')}.`;
    }

    // Ninguno nombrado → no cumple (lcs-checks-reference). Algunos → parcial.
    const noneDisclosed = disclosed.length === 0;
    if (noneDisclosed && !privacyPolicyContent) {
      detailsEn = `Third-party scripts detected (${undisclosed.join(', ')}), but we found no privacy policy that discloses them.`;
      detailsEs = `Scripts de terceros detectados (${undisclosed.join(', ')}), pero no encontramos una política de privacidad que los informe.`;
    }
    return {
      checkId: this.id,
      status: noneDisclosed ? 'fail' : 'warn',
      label: this.label,
      labelEs: 'Divulgación de Scripts de Terceros',
      details: detailsEn,
      detailsEs,
      suggestion: 'Update your privacy policy to mention all third-party services that collect visitor data. Include the service name, what data it collects, and why. Most LATAM data protection laws require this disclosure.',
      suggestionEs: 'Actualiza tu política de privacidad para mencionar todos los servicios de terceros que recopilan datos de visitantes. Incluye el nombre del servicio, qué datos recopila y por qué. La mayoría de leyes de protección de datos en LATAM requieren esta divulgación.',
      tier: this.tier,
      weight: this.weight,
      meta: { detected, disclosed, undisclosed, foreignServices },
    };
  },
};

function detectScripts(html: string): string[] {
  const found: string[] = [];
  for (const [service, config] of Object.entries(KNOWN_SERVICES)) {
    for (const pattern of config.scripts) {
      if (html.toLowerCase().includes(pattern.toLowerCase())) {
        found.push(service);
        break;
      }
    }
  }
  return found;
}

function isDisclosed(service: string, privacyContent: string): boolean {
  if (!privacyContent || !KNOWN_SERVICES[service]) return false;
  return KNOWN_SERVICES[service].names.test(privacyContent);
}
