import { SettingsModel } from '../models/SettingsModel.js';
import { ConsentModel } from '../models/ConsentModel.js';
import { ContentModel } from '../models/ContentModel.js';
import { Analytics } from '../services/Analytics.js';
import { HeaderView } from '../views/HeaderView.js';
import { FooterView } from '../views/FooterView.js';

/**
 * Contrôleur de base (commun à toutes les pages) :
 * charge les modèles, rend header/footer, gère thème, langue et masquage du header au scroll.
 * Les fichiers JSON chargés sont ceux déclarés par le header, le footer et la vue de la page (`static data`).
 */
export class PageController {
  constructor(key) {
    this.key = key;
    this.settings = new SettingsModel();
    this.consent = new ConsentModel();
    this.root = document.getElementById('app');
    this.headerEl = document.getElementById('header');
  }

  async start() {
    const sources = [HeaderView, FooterView, this.view?.constructor].flatMap((V) => V?.data ?? []);
    this.content = await ContentModel.load(sources);
    this.analytics = new Analytics(this.content.data.site.analytics, this.consent);
    this.header = new HeaderView(this.headerEl);
    this.footer = new FooterView(document.getElementById('footer'));
    this.bindCommon();
    this.trackHeaderHeight();
    this.settings.subscribe(() => this.render());
    this.render();
    this.initAnalytics();
  }

  /** Mesure le header (logo, polices, redimensionnement) et expose sa hauteur en CSS : var(--header-h). */
  trackHeaderHeight() {
    const sync = () => document.documentElement.style.setProperty('--header-h', this.headerEl.offsetHeight + 'px');
    sync();
    new ResizeObserver(sync).observe(this.headerEl, { box: 'border-box' });
    addEventListener('load', sync);
  }

  get state() {
    return { content: this.content, lang: this.settings.lang, theme: this.settings.theme, key: this.key };
  }

  render() {
    const y = scrollY, s = this.state;
    document.documentElement.dataset.theme = s.theme;
    document.documentElement.lang = s.lang;
    this.header.render(s);
    this.footer.render(s);
    this.renderPage(s);
    this.afterRender(s);
    this.renderConsent();
    scrollTo(0, y);
    this.translateIfNeeded();
  }

  /** En anglais, traduit à la volée les textes absents de data/i18n/en.json puis ré‑affiche. */
  async translateIfNeeded() {
    if (this.settings.lang !== 'en' || this.translating || !this.content.pending.size) return;
    this.translating = true;
    try {
      if (await this.content.translatePending() && this.settings.lang === 'en') { this.translating = false; this.render(); }
    } finally { this.translating = false; }
  }

  renderPage() {}   // à surcharger : rend la vue de la page
  afterRender() {}  // à surcharger : branchements propres à la page
  onScroll() {}     // à surcharger : comportement au scroll

  bindCommon() {
    this.headerEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      if (btn.dataset.action === 'theme') {
        this.settings.toggleTheme();
        this.analytics?.track('theme_change', { theme: this.settings.theme });
      } else if (btn.dataset.action === 'lang') {
        this.settings.toggleLang();
        this.analytics?.track('language_change', { language: this.settings.lang });
      }
    });

    document.addEventListener('click', (e) => {
      const consent = e.target.closest?.('[data-consent]');
      if (consent) {
        if (consent.dataset.consent === 'accept') this.consent.accept();
        else if (consent.dataset.consent === 'refuse') this.consent.refuse();
        return;
      }
      const manage = e.target.closest?.('[data-action="consent"]');
      if (manage) {
        e.preventDefault();
        this.consent.reset();
        return;
      }
      const tracked = e.target.closest?.('[data-track]');
      if (tracked) this.trackElement(tracked);
    });

    let last = 0;
    addEventListener('scroll', () => {
      const y = scrollY;
      this.headerEl.classList.toggle('hide', y > last && y > 80); // masqué en descendant, visible en remontant
      last = y;
      this.onScroll(y);
    }, { passive: true });
  }

  /** Initialise GA4 (si configuré) et le bandeau de consentement. */
  initAnalytics() {
    if (document.body.hasAttribute('data-no-analytics') || !this.analytics?.enabled) return;
    this.consent.subscribe((state) => this.onConsent(state));
    this.analytics.init();
    this.renderConsent();
  }

  onConsent(state) {
    if (state.analytics === true) this.analytics.enable();
    else if (state.analytics === false) this.analytics.disable();
    this.renderConsent();
  }

  /** Affiche / met à jour / retire le bandeau de consentement. */
  renderConsent() {
    const existing = document.getElementById('consent-banner');
    if (document.body.hasAttribute('data-no-analytics')
      || !this.analytics?.enabled
      || this.analytics.blocked
      || this.consent.decided) {
      existing?.remove();
      return;
    }
    existing?.remove();
    const { ui } = this.content.data;
    const lang = this.settings.lang;
    const el = document.createElement('div');
    el.id = 'consent-banner';
    el.className = 'consent';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', ui.consentTitle[lang]);
    el.innerHTML = `
      <div class="consent__txt"><b>${ui.consentTitle[lang]}</b><p>${ui.consentText[lang]}</p></div>
      <div class="consent__actions">
        <button type="button" class="btn btn--ghost" data-consent="refuse">${ui.consentRefuse[lang]}</button>
        <button type="button" class="btn" data-consent="accept">${ui.consentAccept[lang]}</button>
        <a class="consent__more" href="confidentialite.html">${ui.consentMore[lang]}</a>
      </div>`;
    document.body.append(el);
  }

  /** Envoie l'événement décrit par data-track / data-track-*. */
  trackElement(el) {
    const params = {};
    for (const [key, value] of Object.entries(el.dataset)) {
      if (key.startsWith('track') && key !== 'track' && value) {
        params[key.slice(5).toLowerCase()] = value;
      }
    }
    this.analytics?.track(el.dataset.track, params);
  }
}
