export type Locale = 'es' | 'en';

export const translations = {
  // Landing page
  hero_title: {
    es: '¿Tu sitio web cumple con la ley?',
    en: 'Is your website legally compliant?',
  },
  hero_subtitle: {
    es: 'Escanea tu sitio y verifica el cumplimiento de protección de datos personales en Latinoamérica. Gratis, en segundos, sin instalar nada.',
    en: 'Scan your site and check data protection compliance in Latin America. Free, in seconds, no installation needed.',
  },
  feature_ssl: {
    es: 'Conexión encriptada',
    en: 'Encrypted connection',
  },
  feature_cookie: {
    es: 'Consentimiento de cookies',
    en: 'Cookie consent',
  },
  feature_legal: {
    es: 'Políticas Legales',
    en: 'Legal Policies',
  },
  feature_legal_desc: {
    es: 'Privacidad, términos, cookies',
    en: 'Privacy, terms, cookies',
  },

  // Country pills
  country_label: {
    es: 'Normativa de:',
    en: 'Regulations of:',
  },

  // Scan form
  placeholder_url: {
    es: 'ejemplo.com',
    en: 'example.com',
  },
  btn_scan: {
    es: 'Escanear',
    en: 'Scan',
  },
  btn_scanning: {
    es: 'Escaneando...',
    en: 'Scanning...',
  },
  error_invalid_url: {
    es: 'Ingresa una URL válida',
    en: 'Enter a valid URL',
  },
  error_scan: {
    es: 'Error al escanear',
    en: 'Scan error',
  },
  error_connection: {
    es: 'Error de conexión. Intenta de nuevo.',
    en: 'Connection error. Please try again.',
  },

  // Results page
  loading: {
    es: 'Cargando...',
    en: 'Loading...',
  },
  loading_result: {
    es: 'Cargando resultado...',
    en: 'Loading result...',
  },
  scan_another: {
    es: '← Escanear otro sitio',
    en: '← Scan another site',
  },
  scan_result: {
    es: 'Resultado del escaneo',
    en: 'Scan Result',
  },
  passed: {
    es: 'aprobados',
    en: 'passed',
  },
  warnings: {
    es: 'advertencias',
    en: 'warnings',
  },
  failed: {
    es: 'fallidos',
    en: 'failed',
  },
  download_pdf: {
    es: 'Descargar reporte PDF',
    en: 'Download PDF report',
  },
  compliance_score: {
    es: 'Puntaje de Cumplimiento',
    en: 'Compliance Score',
  },

  // Check card status labels
  status_pass: {
    es: 'APROBADO',
    en: 'PASS',
  },
  status_warn: {
    es: 'ADVERTENCIA',
    en: 'WARNING',
  },
  status_fail: {
    es: 'FALLO',
    en: 'FAIL',
  },
  status_skip: {
    es: 'OMITIDO',
    en: 'SKIP',
  },
  premium_locked: {
    es: 'Ingresa tu email para ver el detalle completo',
    en: 'Enter your email to see full details',
  },

  // Lead gate
  unlock_title: {
    es: 'Desbloquea el reporte completo',
    en: 'Unlock the full report',
  },
  unlock_desc: {
    es: 'Recibe las recomendaciones detalladas, el análisis de scripts de terceros y el reporte en PDF.',
    en: 'Get detailed recommendations, third-party script analysis, and the PDF report.',
  },
  unlock_btn: {
    es: 'Desbloquear',
    en: 'Unlock',
  },
  unlock_sending: {
    es: 'Enviando...',
    en: 'Sending...',
  },
  legal_group_politica: {
    es: 'Política de Datos Personales',
    en: 'Personal Data Policy',
  },
  legal_group_aviso: {
    es: 'Política de Privacidad',
    en: 'Privacy Policy',
  },
  legal_group_cookies: {
    es: 'Consentimiento de Cookies',
    en: 'Cookie Consent',
  },
  legal_group_locked: {
    es: 'Se desbloquea con tu email',
    en: 'Unlocks with your email',
  },
  name_placeholder: {
    es: 'Nombre',
    en: 'Name',
  },
  position_placeholder: {
    es: 'Cargo',
    en: 'Position',
  },
  corporate_email_placeholder: {
    es: 'Email corporativo',
    en: 'Corporate email',
  },
  sector_placeholder: {
    es: 'Selecciona tu sector',
    en: 'Select your sector',
  },
  error_invalid_email: {
    es: 'Ingresa un email válido',
    en: 'Enter a valid email',
  },
  error_name_required: {
    es: 'Ingresa tu nombre',
    en: 'Enter your name',
  },
  error_position_required: {
    es: 'Ingresa tu cargo',
    en: 'Enter your position',
  },
  error_sector_required: {
    es: 'Selecciona tu sector',
    en: 'Select your sector',
  },
  error_send: {
    es: 'Error al enviar. Intenta de nuevo.',
    en: 'Error sending. Please try again.',
  },
  // Casillas del formulario del escáner (textos del documento legal, sección 3.3).
  // Si cambian, subir LEAD_CONSENT_TEXT_VERSION en src/lib/consent.ts.
  data_checkbox: {
    es: 'Autorizo a Transformación Digital Empresarial – TDE a tratar mi nombre, cargo, correo y sector para enviarme el reporte del escáner, contactarme sobre él y enviarme información de sus servicios, conforme a su',
    en: 'I authorize Transformación Digital Empresarial – TDE to process my name, job title, email and sector to send me the scanner report, contact me about it and send me information about its services, under its',
  },
  data_link: {
    es: 'Política de Tratamiento de Datos Personales',
    en: 'Personal Data Policy',
  },
  data_checkbox_after: {
    es: '. Puedo consultar, actualizar, suprimir mis datos o revocar esta autorización en pqrs@tde.com.co.',
    en: '. I may access, update, delete my data or withdraw this authorization at pqrs@tde.com.co.',
  },
  error_data: {
    es: 'Debes autorizar el tratamiento de tus datos personales',
    en: 'You must authorize the processing of your personal data',
  },
  ads_meta_checkbox: {
    es: '(Opcional) Autorizo a TDE a enviar mi correo electrónico, transformado de forma irreversible mediante una función de hash (SHA-256), a Meta Platforms, Inc. (Facebook e Instagram), en Estados Unidos, para medir la efectividad de sus anuncios y mostrarme publicidad de TDE en esas plataformas. Puedo revocar esta autorización en cualquier momento en pqrs@tde.com.co.',
    en: '(Optional) I authorize TDE to send my email address, irreversibly transformed using a hash function (SHA-256), to Meta Platforms, Inc. (Facebook and Instagram) in the United States, to measure the effectiveness of its ads and show me TDE advertising on those platforms. I may withdraw this authorization at any time at pqrs@tde.com.co.',
  },
  ads_meta_link: {
    es: 'Más información',
    en: 'Learn more',
  },
  cookie_settings: {
    es: 'Configurar cookies',
    en: 'Cookie settings',
  },

  // Footer
  footer: {
    es: 'TDE — Transformación Digital Empresarial',
    en: 'TDE — Digital Business Transformation',
  },

  // Topbar
  topbar_talk_advisor: {
    es: 'Habla con un asesor',
    en: 'Talk to an advisor',
  },
  topbar_follow_us: {
    es: 'Síguenos',
    en: 'Follow us',
  },

  // Nav / Header
  nav_what_we_do: {
    es: 'Que Hacemos',
    en: 'What We Do',
  },
  nav_services: {
    es: 'Servicios',
    en: 'Services',
  },
  nav_training: {
    es: 'Capacitaciones',
    en: 'Training',
  },
  nav_blog: {
    es: 'Blog',
    en: 'Blog',
  },
  nav_policies: {
    es: 'Nuestras Políticas',
    en: 'Our Policies',
  },
  nav_contact: {
    es: 'Contacto',
    en: 'Contact',
  },
  scan_strip: {
    es: '¿Tu sitio web cumple la Ley 1581? Escanéalo gratis aquí',
    en: 'Does your website comply with Law 1581? Scan it for free here',
  },
  scan_strip_short: {
    es: 'Escanea gratis tu sitio web',
    en: 'Scan your website for free',
  },
  nav_svc_ecommerce_data: {
    es: 'Manejo de Datos Personales para el Comercio Electrónico',
    en: 'Personal Data Management for E-Commerce',
  },
  nav_svc_horizontal: {
    es: 'Manejo de Datos Personales para Propiedad Horizontal',
    en: 'Personal Data Management for Condominiums',
  },
  nav_svc_medical: {
    es: 'Protección de Datos Personales para Consultorios Médicos',
    en: 'Personal Data Protection for Medical Offices',
  },
  nav_svc_legal_ecommerce: {
    es: 'Asesorías Jurídicas para Comercio Electrónico',
    en: 'Legal Advisory for E-Commerce',
  },
  nav_svc_audit: {
    es: 'Auditoria Interna en Seguridad de la Información',
    en: 'Internal Information Security Audit',
  },
  nav_svc_threats: {
    es: 'Amenazas & Vulnerabilidades en la Seguridad de la Información',
    en: 'Threats & Vulnerabilities in Information Security',
  },

  // Landing – Hero
  hero_page_title: {
    es: 'Escáner Legal',
    en: 'Legal Scanner',
  },
  hero_badge: {
    es: 'Plataforma de cumplimiento legal web',
    en: 'Web legal compliance platform',
  },
  hero_title_main: {
    es: 'Analiza si tu sitio cumple con privacidad y legalidad digital',
    en: 'Check if your site meets digital privacy and legal standards',
  },
  hero_subtitle_main: {
    es: 'Detectamos automáticamente problemas relacionados con cookies, privacidad, tracking, SSL y cumplimiento normativo para tu página web.',
    en: 'We automatically detect issues related to cookies, privacy, tracking, SSL and regulatory compliance for your website.',
  },
  badge_no_registration: {
    es: 'Sin registros',
    en: 'No registration',
  },
  badge_instant_result: {
    es: 'Resultado inmediato',
    en: 'Instant result',
  },
  badge_safe_scan: {
    es: 'Escaneo seguro',
    en: 'Safe scan',
  },

  // Landing – Features
  features_label: {
    es: 'Plataforma Compliance',
    en: 'Compliance Platform',
  },
  features_title: {
    es: 'Todo lo que necesitas analizar',
    en: 'Everything you need to analyze',
  },
  features_desc: {
    es: 'Detectamos automáticamente problemas legales, técnicos y de privacidad en sitios web empresariales.',
    en: 'We automatically detect legal, technical and privacy issues on business websites.',
  },
  feat_ssl_title: {
    es: 'SSL y Seguridad',
    en: 'SSL & Security',
  },
  feat_ssl_desc: {
    es: 'Validamos HTTPS, certificados y configuraciones seguras.',
    en: 'We validate HTTPS, certificates and secure configurations.',
  },
  feat_cookies_title: {
    es: 'Cookies y Consentimiento',
    en: 'Cookies & Consent',
  },
  feat_cookies_desc: {
    es: 'Detectamos banners inválidos y trackers sin autorización.',
    en: 'We detect invalid banners and unauthorized trackers.',
  },
  feat_legal_title: {
    es: 'Documentos Legales',
    en: 'Legal Documents',
  },
  feat_legal_desc: {
    es: 'Verificamos políticas, términos y cumplimiento normativo.',
    en: 'We verify policies, terms and regulatory compliance.',
  },
  feat_tracking_title: {
    es: 'Tracking y Scripts',
    en: 'Tracking & Scripts',
  },
  feat_tracking_desc: {
    es: 'Analizamos Google Analytics, Meta Pixel y rastreadores.',
    en: 'We analyze Google Analytics, Meta Pixel and trackers.',
  },

  // Landing – How it works
  how_label: {
    es: 'Cómo funciona',
    en: 'How it works',
  },
  how_title: {
    es: 'Escaneo en 3 pasos',
    en: 'Scan in 3 steps',
  },
  step1_title: {
    es: 'Ingresa tu dominio',
    en: 'Enter your domain',
  },
  step1_desc: {
    es: 'Escribe la URL de tu sitio web.',
    en: 'Type your website URL.',
  },
  step2_title: {
    es: 'Analizamos automáticamente',
    en: 'We analyze automatically',
  },
  step2_desc: {
    es: 'Escaneamos cookies, scripts y documentos.',
    en: 'We scan cookies, scripts and documents.',
  },
  step3_title: {
    es: 'Obtén tu reporte',
    en: 'Get your report',
  },
  step3_desc: {
    es: 'Visualiza riesgos y oportunidades de mejora.',
    en: 'View risks and improvement opportunities.',
  },

  // Landing – CTA
  cta_title: {
    es: 'Escanea tu sitio ahora',
    en: 'Scan your site now',
  },
  cta_subtitle: {
    es: 'Obtén un diagnóstico automático de cumplimiento legal y privacidad web.',
    en: 'Get an automatic legal compliance and web privacy diagnostic.',
  },

  // Landing – Footer
  footer_platform: {
    es: 'Plataforma',
    en: 'Platform',
  },
  footer_products: {
    es: 'Productos',
    en: 'Products',
  },
  footer_contact: {
    es: 'Contacto',
    en: 'Contact',
  },
  footer_desc: {
    es: 'Plataforma de análisis de cumplimiento legal y privacidad para empresas digitales.',
    en: 'Legal compliance and privacy analysis platform for digital businesses.',
  },
  footer_scanning: {
    es: 'Escaneo',
    en: 'Scanning',
  },
  footer_compliance: {
    es: 'Compliance',
    en: 'Compliance',
  },
  footer_privacy: {
    es: 'Privacidad',
    en: 'Privacy',
  },
  footer_reports: {
    es: 'Reportes',
    en: 'Reports',
  },

  // Results page
  site_analyzed: {
    es: 'Sitio analizado',
    en: 'Site analyzed',
  },
  scan_complete: {
    es: 'Escaneo completo',
    en: 'Scan complete',
  },
  compliance_high: {
    es: 'Cumplimiento alto',
    en: 'High compliance',
  },
  risk_medium: {
    es: 'Riesgo medio',
    en: 'Medium risk',
  },
  risk_high: {
    es: 'Riesgo elevado',
    en: 'High risk',
  },
  detected_data: {
    es: 'Datos detectados',
    en: 'Detected data',
  },
  label_domain: {
    es: 'Dominio',
    en: 'Domain',
  },
  label_https: {
    es: 'HTTPS',
    en: 'HTTPS',
  },
  label_cookies: {
    es: 'Cookies',
    en: 'Cookies',
  },
  label_policies: {
    es: 'Políticas',
    en: 'Policies',
  },
  label_active: {
    es: 'Activo',
    en: 'Active',
  },
  label_analyzed: {
    es: 'Analizadas',
    en: 'Analyzed',
  },
  label_detected: {
    es: 'detectadas',
    en: 'detected',
  },
  risks_detected: {
    es: 'Riesgos detectados',
    en: 'Risks detected',
  },
  risk_alert_title: {
    es: 'Tu sitio requiere ajustes de cumplimiento',
    en: 'Your site requires compliance adjustments',
  },
  risk_alert_desc: {
    es: 'Detectamos problemas relacionados con consentimiento, privacidad, tracking y cumplimiento normativo.',
    en: 'We detected issues related to consent, privacy, tracking and regulatory compliance.',
  },
  compliance_report: {
    es: 'Reporte de Compliance',
    en: 'Compliance Report',
  },
  analysis_results: {
    es: 'Resultados del análisis',
    en: 'Analysis results',
  },
  premium_recommendations_locked: {
    es: 'Ver análisis completo',
    en: 'View full analysis',
  },
  premium_unlock_desc: {
    es: 'Desbloquea soluciones detalladas y PDF.',
    en: 'Unlock detailed solutions and PDF.',
  },
  btn_unlock: {
    es: 'Desbloquear',
    en: 'Unlock',
  },
  recommendation_title: {
    es: 'Recomendación',
    en: 'Recommendation',
  },
  recommendation_text: {
    es: 'Implementa una solución compatible con RGPD, Habeas Data y normativas internacionales para mejorar el cumplimiento legal de tu sitio web.',
    en: 'Implement a solution compatible with GDPR, Habeas Data and international regulations to improve your website\'s legal compliance.',
  },
  need_legal_help: {
    es: '¿Necesitas ayuda legal?',
    en: 'Need legal help?',
  },
  need_legal_help_desc: {
    es: 'Nuestro equipo puede ayudarte a implementar políticas, consentimiento de cookies y cumplimiento normativo.',
    en: 'Our team can help you implement policies, cookie consent and regulatory compliance.',
  },
  talk_advisor: {
    es: 'Hablar con un asesor',
    en: 'Talk to an advisor',
  },

  // PDF
  pdf_title: {
    es: 'Reporte de Compliance Legal LATAM',
    en: 'LATAM Legal Compliance Report',
  },
  pdf_score: {
    es: 'Puntaje de Cumplimiento',
    en: 'Compliance Score',
  },
  pdf_passed: {
    es: 'aprobados',
    en: 'passed',
  },
  pdf_warnings: {
    es: 'advertencias',
    en: 'warnings',
  },
  pdf_failed: {
    es: 'fallidos',
    en: 'failed',
  },
  pdf_check: {
    es: 'Verificación',
    en: 'Check',
  },
  pdf_status: {
    es: 'Estado',
    en: 'Status',
  },
  pdf_details: {
    es: 'Detalles',
    en: 'Details',
  },
  pdf_recommendation: {
    es: 'Recomendación',
    en: 'Recommendation',
  },
  pdf_priority_recommendations: {
    es: 'Recomendaciones Prioritarias',
    en: 'Priority Recommendations',
  },
  pdf_generated_by: {
    es: 'Generado por TDE — Transformación Digital Empresarial',
    en: 'Generated by TDE — Digital Business Transformation',
  },
  pdf_disclaimer: {
    es: 'Este reporte es una evaluación automatizada y no constituye asesoría legal.',
    en: 'This report is an automated assessment and does not constitute legal advice.',
  },
  click_to_unlock: {
    es: 'Haz click aquí para desbloquear',
    en: 'Click here to unlock',
  },

  // Cookie consent banner
  cookie_message: {
    es: 'Utilizamos cookies para mejorar tu experiencia en nuestro sitio. Al continuar navegando, aceptas nuestra política de cookies.',
    en: 'We use cookies to improve your experience on our site. By continuing to browse, you accept our cookie policy.',
  },
  cookie_accept: {
    es: 'Aceptar',
    en: 'Accept',
  },
  cookie_reject: {
    es: 'Rechazar',
    en: 'Reject',
  },
  cookie_policy_link: {
    es: 'Política de cookies',
    en: 'Cookie policy',
  },

  // Quiz
  quiz_page_title: {
    es: 'Evaluación de Ciberseguridad',
    en: 'Cybersecurity Assessment',
  },
  quiz_badge: {
    es: 'Test gratuito — 2 minutos',
    en: 'Free test — 2 minutes',
  },
  quiz_title: {
    es: '¿Qué tan protegida está tu empresa?',
    en: 'How protected is your company?',
  },
  quiz_subtitle: {
    es: 'Responde 5 preguntas y descubre tu nivel de riesgo en ciberseguridad. Recibe un diagnóstico inmediato.',
    en: 'Answer 5 questions and discover your cybersecurity risk level. Get an instant diagnosis.',
  },
  quiz_step_info: {
    es: 'Tus datos',
    en: 'Your info',
  },
  quiz_name_label: {
    es: 'Nombre',
    en: 'Name',
  },
  quiz_name_placeholder: {
    es: 'Tu nombre completo',
    en: 'Your full name',
  },
  quiz_email_placeholder: {
    es: 'tu@empresa.com',
    en: 'you@company.com',
  },
  quiz_company_label: {
    es: 'Empresa',
    en: 'Company',
  },
  quiz_company_placeholder: {
    es: 'Nombre de tu empresa',
    en: 'Your company name',
  },
  quiz_send_results: {
    es: '¿Deseas mantener los datos en tu correo?',
    en: 'Would you like to keep the data in your email?',
  },
  quiz_lead_desc: {
    es: 'Completa tus datos para recibir tu diagnóstico personalizado.',
    en: 'Complete your info to receive your personalized diagnosis.',
  },
  quiz_start: {
    es: 'Comenzar evaluación',
    en: 'Start assessment',
  },
  quiz_next: {
    es: 'Siguiente',
    en: 'Next',
  },
  quiz_back: {
    es: 'Atrás',
    en: 'Back',
  },
  quiz_submit: {
    es: 'Ver mi resultado',
    en: 'See my result',
  },
  quiz_submitting: {
    es: 'Calculando...',
    en: 'Calculating...',
  },
  quiz_progress: {
    es: 'Pregunta',
    en: 'Question',
  },
  quiz_of: {
    es: 'de',
    en: 'of',
  },
  quiz_field_required: {
    es: 'Este campo es requerido',
    en: 'This field is required',
  },
  quiz_select_option: {
    es: 'Selecciona una opción',
    en: 'Select an option',
  },
  quiz_result_title: {
    es: 'Tu diagnóstico de ciberseguridad',
    en: 'Your cybersecurity diagnosis',
  },
  quiz_result_score: {
    es: 'Tu puntaje',
    en: 'Your score',
  },
  quiz_result_green_title: {
    es: 'Tu empresa tiene bases sólidas',
    en: 'Your company has a solid foundation',
  },
  quiz_result_green_desc: {
    es: 'Ahora el reto es optimizar y fortalecer. Agenda una sesión gratuita para llevar tu seguridad al siguiente nivel.',
    en: 'Now the challenge is to optimize and strengthen. Schedule a free session to take your security to the next level.',
  },
  quiz_result_yellow_title: {
    es: 'Tienes avances, pero hay riesgos críticos sin atender',
    en: 'You have progress, but there are critical unaddressed risks',
  },
  quiz_result_yellow_desc: {
    es: 'Tu empresa tiene algunos controles, pero existen brechas importantes. Un experto puede ayudarte a priorizarlas.',
    en: 'Your company has some controls, but significant gaps exist. An expert can help you prioritize them.',
  },
  quiz_result_red_title: {
    es: '¡Acción inmediata requerida!',
    en: 'Immediate action required!',
  },
  quiz_result_red_desc: {
    es: 'Tu nivel de riesgo es muy alto. Tu empresa está expuesta a sanciones y brechas de seguridad. Habla con un experto ahora.',
    en: 'Your risk level is very high. Your company is exposed to sanctions and security breaches. Talk to an expert now.',
  },
  quiz_cta_whatsapp: {
    es: 'Agendar sesión gratuita',
    en: 'Schedule free session',
  },
  quiz_cta_scan: {
    es: 'Escanea tu sitio web',
    en: 'Scan your website',
  },
  quiz_retake: {
    es: 'Repetir evaluación',
    en: 'Retake assessment',
  },
  quiz_landing_title: {
    es: '¿Tu empresa está en riesgo?',
    en: 'Is your company at risk?',
  },
  quiz_landing_desc: {
    es: 'Descúbrelo en 2 minutos con nuestro test de ciberseguridad gratuito.',
    en: 'Find out in 2 minutes with our free cybersecurity test.',
  },
  quiz_landing_btn: {
    es: 'Hacer el test',
    en: 'Take the test',
  },
} as const;

export type TranslationKey = keyof typeof translations;

export function t(key: TranslationKey, locale: Locale): string {
  return translations[key][locale];
}

export function detectLocale(): Locale {
  if (typeof window === 'undefined') return 'es';
  const stored = localStorage.getItem('locale');
  if (stored === 'en' || stored === 'es') return stored;
  const browserLang = navigator.language?.slice(0, 2);
  return browserLang === 'en' ? 'en' : 'es';
}
