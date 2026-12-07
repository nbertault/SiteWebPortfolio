import { PageController } from './PageController.js';
import { StatsView } from '../views/StatsView.js';

const SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';
const API = 'https://analyticsdata.googleapis.com/v1beta';
const CACHE_MS = 5 * 60 * 1000;
export const RANGES = [7, 28, 90];

/**
 * Tableau de bord privé : connexion Google (OAuth), puis lecture de la propriété GA4
 * directement depuis le navigateur. Aucun secret n'est stocké : le jeton d'accès reste
 * en mémoire et expire au bout d'une heure. L'accès aux données est décidé par les
 * droits du compte Google sur la propriété Analytics.
 */
export class StatsController extends PageController {
  constructor() {
    super('stats');
    this.view = new StatsView(this.root);
    this.statsState = {
      status: 'signed-out',   // signed-out | loading | ready | error
      range: 28,
      data: null,
      error: null,
      loading: false,
      authenticating: false,
      updatedAt: null,
    };
    this.cache = new Map();
    this.token = null;
    this.tokenExpiresAt = 0;
    this.tokenClient = null;
    this.loading = false;
    this.gisPromise = null;
    this.bindStats();
  }

  get config() {
    const a = this.content?.data?.site?.analytics || {};
    return {
      propertyId: String(a.propertyId || '').trim(),
      oauthClientId: String(a.oauthClientId || '').trim(),
      measurementId: String(a.measurementId || '').trim(),
    };
  }

  /** Message à afficher tant que la configuration GA4 n'est pas complète. */
  get configIssue() {
    const { propertyId, oauthClientId } = this.config;
    if (!propertyId) return 'Renseignez propertyId (identifiant numérique de la propriété GA4) dans data/site.json.';
    if (!/^\d+$/.test(propertyId)) return 'propertyId doit être l’identifiant numérique de la propriété GA4 (Admin → Paramètres de la propriété).';
    if (!oauthClientId) return 'Renseignez oauthClientId (ID client OAuth Web Google) dans data/site.json.';
    if (!oauthClientId.endsWith('.apps.googleusercontent.com')) return 'oauthClientId doit être un ID client OAuth Web Google (il se termine par .apps.googleusercontent.com).';
    return null;
  }

  get configured() { return !this.configIssue; }

  renderPage(s) {
    this.view.render({
      ...s,
      stats: {
        ...this.statsState,
        configured: this.configured,
        configIssue: this.configIssue,
        config: this.config,
        ranges: RANGES,
      },
    });
  }

  bindStats() {
    this.root.addEventListener('click', (e) => {
      const el = e.target.closest?.('[data-stats-action]');
      if (!el) return;
      const action = el.dataset.statsAction;
      if (action === 'login') this.signIn();
      else if (action === 'logout') this.signOut();
      else if (action === 'refresh') this.loadStats(true);
      else if (action === 'retry') this.loadStats(true);
      else if (action === 'range') {
        if (this.loading) return;
        const range = Number(el.dataset.range);
        if (!RANGES.includes(range) || range === this.statsState.range) return;
        this.statsState = { ...this.statsState, range };
        this.loadStats();
      }
    });
  }

  async start() {
    await super.start();
    // Précharge Google Identity Services pour que le clic sur « Se connecter » ouvre
    // la fenêtre Google sans être bloqué par le navigateur.
    this.loadGis().catch(() => { /* le bouton affichera l'erreur au clic */ });
  }

  async loadGis() {
    if (window.google?.accounts?.oauth2) return;
    if (!this.gisPromise) {
      this.gisPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client';
        s.async = true;
        s.defer = true;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error('Impossible de charger Google Identity Services. Vérifiez votre connexion.'));
        document.head.append(s);
      });
    }
    return this.gisPromise;
  }

  async signIn() {
    if (this.statsState.authenticating) return;
    if (!this.configured) {
      this.statsState = { ...this.statsState, status: 'error', error: this.configIssue };
      this.render();
      return;
    }
    this.statsState = { ...this.statsState, authenticating: true, status: 'signed-out', error: null };
    this.render();
    try {
      await this.loadGis();
      if (!this.tokenClient) {
        this.tokenClient = google.accounts.oauth2.initTokenClient({
          client_id: this.config.oauthClientId,
          scope: SCOPE,
          callback: (res) => this.onToken(res),
          error_callback: (err) => {
            this.statsState = {
              ...this.statsState,
              authenticating: false,
              status: 'error',
              error: err?.message || 'Connexion Google impossible.',
            };
            this.render();
          },
        });
      }
      this.tokenClient.requestAccessToken({ prompt: '' });
    } catch (err) {
      this.statsState = { ...this.statsState, authenticating: false, status: 'error', error: err.message };
      this.render();
    }
  }

  onToken(res) {
    if (res?.error || !res?.access_token) {
      this.statsState = {
        ...this.statsState,
        authenticating: false,
        status: 'signed-out',
        data: null,
        error: res?.error === 'access_denied' ? 'Connexion Google refusée.' : 'Connexion Google annulée. Réessayez.',
      };
      this.render();
      return;
    }
    this.token = res.access_token;
    this.tokenExpiresAt = Date.now() + (Number(res.expires_in) || 3600) * 1000;
    this.statsState = { ...this.statsState, authenticating: false, status: 'loading', error: null };
    this.loadStats();
  }

  signOut() {
    if (this.token && window.google?.accounts?.oauth2) {
      try { google.accounts.oauth2.revoke(this.token, () => {}); } catch { /* ignoré */ }
    }
    this.token = null;
    this.tokenExpiresAt = 0;
    this.statsState = {
      ...this.statsState,
      status: 'signed-out',
      data: null,
      error: null,
      updatedAt: null,
      loading: false,
      authenticating: false,
    };
    this.render();
  }

  async loadStats(force = false) {
    if (this.loading) return;
    if (!this.token || Date.now() >= this.tokenExpiresAt) {
      this.token = null;
      this.statsState = { ...this.statsState, status: 'signed-out', data: null, loading: false, authenticating: false };
      this.render();
      return;
    }

    const range = this.statsState.range;
    const cached = this.cache.get(range);
    if (!force && cached && Date.now() - cached.at < CACHE_MS) {
      this.statsState = { ...this.statsState, status: 'ready', data: cached.data, updatedAt: cached.at, loading: false, error: null };
      this.render();
      return;
    }

    this.loading = true;
    this.statsState = { ...this.statsState, status: this.statsState.data ? 'ready' : 'loading', loading: true, error: null };
    this.render();

    try {
      const data = await this.fetchAll(range);
      this.cache.set(range, { at: Date.now(), data });
      this.statsState = { ...this.statsState, status: 'ready', data, updatedAt: Date.now(), loading: false, error: null };
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        this.token = null;
        this.tokenExpiresAt = 0;
        this.statsState = {
          ...this.statsState,
          status: 'signed-out',
          data: null,
          loading: false,
          error: err.status === 403
            ? 'Accès refusé. Vérifiez que le compte Google a accès à cette propriété GA4 et que l’API Analytics Data est activée.'
            : 'Session Google expirée. Reconnectez-vous.',
        };
      } else {
        this.statsState = {
          ...this.statsState,
          status: 'error',
          loading: false,
          error: err.message || 'Impossible de charger les statistiques.',
        };
      }
    } finally {
      this.loading = false;
    }
    this.render();
  }

  async fetchAll(days) {
    const dateRanges = [{ startDate: `${days}daysAgo`, endDate: 'today' }];
    const [totals, daily, pages, projects, sources, countries, devices, events] = await Promise.all([
      this.report({
        dateRanges,
        metrics: [
          { name: 'activeUsers' },
          { name: 'sessions' },
          { name: 'screenPageViews' },
          { name: 'engagementRate' },
          { name: 'averageSessionDuration' },
        ],
      }),
      this.report({
        dateRanges,
        dimensions: [{ name: 'date' }],
        metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }],
        orderBys: [{ dimension: { dimensionName: 'date' } }],
      }),
      this.report({
        dateRanges,
        dimensions: [{ name: 'pagePath' }, { name: 'pageTitle' }],
        metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }],
        orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
        limit: 20,
      }),
      this.report({
        dateRanges,
        dimensions: [{ name: 'pagePath' }, { name: 'pageTitle' }],
        metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }],
        dimensionFilter: {
          filter: { fieldName: 'pagePath', stringFilter: { matchType: 'CONTAINS', value: 'projet-' } },
        },
        orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
        limit: 10,
      }),
      this.report({
        dateRanges,
        dimensions: [{ name: 'sessionDefaultChannelGroup' }],
        metrics: [{ name: 'sessions' }],
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
        limit: 10,
      }),
      this.report({
        dateRanges,
        dimensions: [{ name: 'country' }],
        metrics: [{ name: 'activeUsers' }],
        orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
        limit: 10,
      }),
      this.report({
        dateRanges,
        dimensions: [{ name: 'deviceCategory' }],
        metrics: [{ name: 'activeUsers' }],
        orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      }),
      this.report({
        dateRanges,
        dimensions: [{ name: 'eventName' }],
        metrics: [{ name: 'eventCount' }],
        orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
        limit: 25,
      }),
    ]);

    return {
      totals: this.totals(totals),
      daily: this.rows(daily),
      pages: this.rows(pages),
      projects: this.rows(projects),
      sources: this.rows(sources),
      countries: this.rows(countries),
      devices: this.rows(devices),
      events: this.rows(events),
    };
  }

  async report(body) {
    const url = `${API}/properties/${encodeURIComponent(this.config.propertyId)}:runReport`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      let detail = '';
      try { detail = (await res.json())?.error?.message || ''; } catch { /* réponse non JSON */ }
      const err = new Error(detail ? `GA4 : ${detail}` : `Erreur GA4 (${res.status}).`);
      err.status = res.status;
      throw err;
    }
    return res.json();
  }

  /** Transforme les lignes GA4 en objets { dimension: valeur, métrique: nombre }. */
  rows(report) {
    return (report.rows || []).map((row) => {
      const out = {};
      (report.dimensionHeaders || []).forEach((h, i) => {
        out[h.name] = row.dimensionValues?.[i]?.value ?? '';
      });
      (report.metricHeaders || []).forEach((h, i) => {
        out[h.name] = Number(row.metricValues?.[i]?.value ?? 0);
      });
      return out;
    });
  }

  totals(report) {
    const out = {};
    const row = report.rows?.[0];
    (report.metricHeaders || []).forEach((h, i) => {
      out[h.name] = Number(row?.metricValues?.[i]?.value ?? 0);
    });
    return out;
  }
}
