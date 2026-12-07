/**
 * Service : chargement de Google Analytics 4 uniquement après consentement.
 * Aucun script Google n'est injecté si l'utilisateur refuse, si le site tourne
 * en local ou si Do Not Track / Global Privacy Control est activé.
 */
const GTAG = 'https://www.googletagmanager.com/gtag/js?id=';

export class Analytics {
  constructor(config = {}, consent = null) {
    this.config = config || {};
    this.consent = consent;
    this.loaded = false;
    this.pageSent = false;
    this.disabled = false;
    const params = new URLSearchParams(location.search);
    this.debug = params.has('debug');
    this.localTest = params.has('analytics');
  }

  /** Configuration valide, domaine autorisé et consentement éventuel. */
  get enabled() {
    return !!this.config?.enabled
      && /^G-[A-Z0-9]+$/i.test(String(this.config.measurementId || '').trim())
      && this.#allowedHost();
  }

  /** Do Not Track / Global Privacy Control : on ne charge rien. */
  get blocked() {
    return navigator.doNotTrack === '1'
      || navigator.globalPrivacyControl === true
      || window.doNotTrack === '1';
  }

  #allowedHost() {
    if (this.localTest) return true;
    const hosts = Array.isArray(this.config.domains) && this.config.domains.length
      ? this.config.domains
      : ['nbertault.github.io'];
    return hosts.includes(location.hostname);
  }

  /** À appeler au démarrage : charge gtag si le consentement est déjà donné. */
  init() {
    if (!this.enabled || this.blocked) return false;
    if (this.consent?.analytics === true) this.enable();
    return true;
  }

  enable() {
    if (!this.enabled || this.blocked) return;
    this.disabled = false;
    this.#load();
    // Nouvel accord après un refus : réautorise la mesure même si gtag est déjà chargé.
    try { window.gtag?.('consent', 'update', { analytics_storage: 'granted' }); } catch { /* gtag absent */ }
    this.pageView();
  }

  /** Révoque le consentement : désactive GA et supprime les cookies de mesure. */
  disable() {
    this.disabled = true;
    try {
      window.gtag?.('consent', 'update', {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      });
    } catch { /* gtag absent */ }
    this.#clearCookies();
    this.pageSent = false;
  }

  /** Envoie une page vue unique (le site est multi-pages, pas une SPA). */
  pageView(params = {}) {
    if (!this.loaded || this.disabled || this.pageSent) return;
    this.pageSent = true;
    const body = document.body;
    const project = body?.dataset.project || '';
    const page = body?.dataset.page || '';
    const sub = body?.dataset.sub || '';
    this.track('page_view', {
      page_location: location.href,
      page_title: body?.dataset.pageTitle || document.title,
      page_type: project ? 'projet' : (sub || page),
      project,
      language: document.documentElement.lang || 'fr',
      theme: document.documentElement.dataset.theme || 'light',
      ...params,
    });
  }

  track(name, params = {}) {
    if (!this.loaded || this.disabled) return;
    try {
      window.gtag('event', name, { ...params, transport_type: 'beacon' });
    } catch { /* gtag indisponible */ }
  }

  #load() {
    if (this.loaded) return;
    this.loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    // Consent Mode : tout est refusé par défaut, puis la mesure est autorisée.
    window.gtag('consent', 'default', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    window.gtag('consent', 'update', { analytics_storage: 'granted' });
    window.gtag('js', new Date());
    window.gtag('config', this.config.measurementId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      ...(this.debug ? { debug_mode: true } : {}),
    });
    const s = document.createElement('script');
    s.async = true;
    s.src = `${GTAG}${encodeURIComponent(this.config.measurementId)}`;
    s.onerror = () => { this.loaded = false; };
    document.head.append(s);
  }

  #clearCookies() {
    const names = document.cookie.split(';').map((c) => c.split('=')[0].trim());
    const host = location.hostname;
    for (const name of names) {
      if (!/^_ga|^_gid|^_gat/.test(name)) continue;
      document.cookie = `${name}=; Max-Age=0; path=/`;
      document.cookie = `${name}=; Max-Age=0; path=/; domain=${host}`;
      document.cookie = `${name}=; Max-Age=0; path=/; domain=.${host}`;
    }
  }
}
