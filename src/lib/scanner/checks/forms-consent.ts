import { Check, CheckResult, ScanContext } from '../types';

const FORM_REGEX = /<form[\s>]/i;

// Mecanismos de autorización que se reconocen DENTRO de cada formulario.
const ACCEPTANCE_CLASS = /class\s*=\s*["'][^"']*(?:wpcf7-acceptance|wpforms-field-gdpr|gfield_consent|hs-form-booleancheckbox|elementor-field-type-acceptance|ff-el-tc|consent)/i;
const CONSENT_WORDS = /acepto|autorizo|consiento|tratamiento de (?:mis |los |sus )?datos|pol[ií]tica de (?:privacidad|datos|tratamiento)|aviso de privacidad|t[eé]rminos y condiciones|habeas data|datos personales|privacy policy|consent/i;
// "Al enviar aceptas…", "Al registrarte autorizas…": conducta inequívoca (Decreto 1377, art. 7).
const IMPLICIT_CONSENT = /al (?:enviar|registrar|suscrib|hacer clic|dar clic|continuar|diligenciar|completar)[^.]{0,160}(?:acept|autoriz|consient|tratamiento)|(?:acept|autoriz)\w*[^.]{0,100}(?:pol[ií]tica|tratamiento|datos personales|privacidad)/i;

const PERSONAL_NAME = /e-?mail|correo|tel[eé]fono|telefono|celular|phone|m[oó]vil|whatsapp|nombre|\bname\b|first.?name|last.?name|apellido|c[eé]dula|documento|identificaci|direcci[oó]n|mensaje|message|empresa|company/i;
// Campos con "name" que no son datos de una persona (nombre de la lista de deseos, cupón…).
const NOT_PERSONAL = /wishlist|lista|coupon|cup[oó]n|promo|product|producto|search|buscar|discount|gift|regalo|qty|quantity/i;
const SEARCH_ACTION = /\/search|\/buscar|[?&](?:s|q)=|\/busqueda|\/propiedades|\/inmuebles|\/catalogo/i;
const UTILITY_ACTION = /\/cart|\/localization|\/login|\/account|\/password|\/recover|\/checkout|\/wishlist|translate\.googleapis/i;

const FIELD_ES: Array<[RegExp, string]> = [
  [/e-?mail|correo/i, 'correo'],
  [/tel[eé]fono|telefono|celular|phone|m[oó]vil|whatsapp|\btel\b/i, 'teléfono'],
  [/nombre|\bname\b|apellido/i, 'nombre'],
  [/c[eé]dula|documento|identificaci/i, 'documento'],
  [/mensaje|message|textarea/i, 'mensaje'],
];

interface FormInfo {
  personal: boolean;
  consent: string | null;
  fields: string[];
  kind: 'datos' | 'buscador' | 'utilidad' | 'sin-campos' | 'acceso';
}

function attr(attrs: string, name: string): string {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(attrs);
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : '';
}

function stripTags(html: string): string {
  return html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
}

/** Analiza un formulario: si pide datos personales y si pide autorización. */
export function analyzeForm(formAttrs: string, inner: string, after: string): FormInfo {
  const action = attr(formAttrs, 'action');
  const role = attr(formAttrs, 'role');
  const fields: string[] = [];
  let visible = 0;
  let hasPassword = false;
  let hasSearchInput = false;
  let personal = false;
  const inputRe = /<(input|textarea|select)\b([^>]*)>/gi;
  let m: RegExpExecArray | null;
  while ((m = inputRe.exec(inner)) !== null) {
    const tag = m[1].toLowerCase();
    const a = m[2];
    const type = (attr(a, 'type') || (tag === 'input' ? 'text' : tag)).toLowerCase();
    if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) continue;
    if (type === 'checkbox' || type === 'radio') continue;
    visible++;
    if (type === 'password') { hasPassword = true; continue; }
    const desc = [attr(a, 'name'), attr(a, 'id'), attr(a, 'placeholder'), attr(a, 'autocomplete'), attr(a, 'aria-label')].join(' ');
    if (type === 'search' || /^(?:s|q|search|query|buscar|keyword|keywords)$/i.test(attr(a, 'name'))) { hasSearchInput = true; continue; }
    if (type === 'email' || type === 'tel' || tag === 'textarea' || (PERSONAL_NAME.test(desc) && !NOT_PERSONAL.test(desc))) {
      personal = true;
      const label = FIELD_ES.find(([re]) => re.test(`${type} ${tag} ${desc}`))?.[1];
      if (label && !fields.includes(label)) fields.push(label);
    }
  }

  let kind: FormInfo['kind'] = 'datos';
  if (role.toLowerCase() === 'search' || SEARCH_ACTION.test(action) || (hasSearchInput && !personal)) kind = 'buscador';
  else if (UTILITY_ACTION.test(action)) kind = 'utilidad';
  else if (hasPassword && visible <= 2) kind = 'acceso';
  else if (!personal) kind = visible === 0 ? 'sin-campos' : 'buscador';

  if (kind !== 'datos') return { personal: false, consent: null, fields, kind };

  // Autorización: casilla con texto de autorización, campo de aceptación de un
  // constructor de formularios o texto "al enviar aceptas…". Se mira el
  // formulario y lo que sigue justo después (a veces el aviso va debajo).
  const innerText = stripTags(inner);
  let consent: string | null = null;
  if (ACCEPTANCE_CLASS.test(inner)) consent = 'campo de aceptación';
  else if (/type\s*=\s*["']?checkbox/i.test(inner) && CONSENT_WORDS.test(innerText)) consent = 'casilla de autorización';
  else if (IMPLICIT_CONSENT.test(innerText + ' ' + stripTags(after).slice(0, 300))) consent = 'texto de autorización';
  return { personal: true, consent, fields, kind };
}

export function analyzeForms(rawHtml: string): FormInfo[] {
  // Las plantillas dentro de <script> o <template> (p. ej. la lista de deseos de
  // Magento) no son formularios en la página.
  const html = rawHtml
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<template\b[\s\S]*?<\/template>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  const out: FormInfo[] = [];
  const re = /<form\b([^>]*)>([\s\S]*?)(?:<\/form>|$)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const after = html.slice(re.lastIndex, re.lastIndex + 800);
    out.push(analyzeForm(m[1], m[2], after));
  }
  return out;
}

export const formsConsentCheck: Check = {
  id: 'forms_consent',
  label: 'Form Consent Checkboxes',
  tier: 'premium',
  description: 'Checks that contact and registration forms include a data consent checkbox.',
  weight: 5,

  async run(context: ScanContext): Promise<CheckResult> {
    const { html } = context;

    if (!html) {
      return {
        checkId: this.id,
        status: 'skip',
        label: this.label,
        labelEs: 'Consentimiento en Formularios',
        details: 'Could not fetch the page to scan for forms.',
        detailsEs: 'No se pudo obtener la página para buscar formularios.',
        suggestion: 'Make sure your site is publicly accessible.',
        suggestionEs: 'Asegúrate de que tu sitio sea accesible públicamente.',
        tier: this.tier,
        weight: this.weight,
        meta: {},
      };
    }

    const hasForms = FORM_REGEX.test(html);

    if (!hasForms) {
      return {
        checkId: this.id,
        status: 'pass',
        label: this.label,
        labelEs: 'Consentimiento en Formularios',
        details: 'No contact forms detected on the front page. No consent checkbox needed.',
        detailsEs: 'No se detectaron formularios de contacto en la página principal. No se necesita checkbox de consentimiento.',
        suggestion: '',
        suggestionEs: '',
        tier: this.tier,
        weight: this.weight,
        meta: { formsDetected: false },
      };
    }

    const forms = analyzeForms(html);
    const dataForms = forms.filter((f) => f.personal);

    if (dataForms.length === 0) {
      return {
        checkId: this.id,
        status: 'pass',
        label: this.label,
        labelEs: 'Consentimiento en Formularios',
        details: 'Forms on the front page (search, cart, etc.) do not collect personal data. No consent checkbox needed.',
        detailsEs: 'Los formularios de la página principal (buscador, carrito u otros) no piden datos personales. No se necesita autorización.',
        suggestion: '',
        suggestionEs: '',
        tier: this.tier,
        weight: this.weight,
        meta: { formsDetected: true, dataForms: 0, ignored: forms.map((f) => f.kind) },
      };
    }

    const missing = dataForms.filter((f) => !f.consent);
    if (missing.length === 0) {
      const sources = [...new Set(dataForms.map((f) => f.consent!))];
      return {
        checkId: this.id,
        status: 'pass',
        label: this.label,
        labelEs: 'Consentimiento en Formularios',
        details: `All ${dataForms.length} form(s) that collect personal data ask for consent (${sources.join(', ')}).`,
        detailsEs: `Los ${dataForms.length} formulario(s) que piden datos personales solicitan autorización (${sources.join(', ')}).`,
        suggestion: '',
        suggestionEs: '',
        tier: this.tier,
        weight: this.weight,
        meta: { formsDetected: true, dataForms: dataForms.length, consentSources: sources },
      };
    }

    const fields = [...new Set(missing.flatMap((f) => f.fields))];
    const pide = fields.length ? ` (piden ${fields.join(', ')})` : '';
    return {
      checkId: this.id,
      status: 'fail',
      label: this.label,
      labelEs: 'Consentimiento en Formularios',
      details: `${missing.length} of ${dataForms.length} form(s) collect personal data${fields.length ? ` (${fields.join(', ')})` : ''} without asking for data processing consent.`,
      detailsEs: `${missing.length} de ${dataForms.length} formulario(s) recogen datos personales${pide} sin pedir autorización para el tratamiento de datos.`,
      suggestion: 'Add a required checkbox to your forms with text like "I consent to the processing of my personal data according to the Privacy Policy". Most form builders have a GDPR/consent field type.',
      suggestionEs: 'Agrega un checkbox obligatorio a tus formularios con texto como "Acepto el tratamiento de mis datos personales según la Política de Privacidad". La mayoría de constructores de formularios tienen un campo tipo GDPR/consentimiento.',
      tier: this.tier,
      weight: this.weight,
      meta: { formsDetected: true, dataForms: dataForms.length, withoutConsent: missing.length, fields },
    };
  },
};
