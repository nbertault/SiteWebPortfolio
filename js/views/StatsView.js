import { View } from './View.js';

const CHANNELS = {
  'Direct': { fr: 'Direct', en: 'Direct' },
  'Organic Search': { fr: 'Recherche organique', en: 'Organic search' },
  'Organic Social': { fr: 'Réseaux sociaux', en: 'Organic social' },
  'Paid Search': { fr: 'Recherche payante', en: 'Paid search' },
  'Paid Social': { fr: 'Social payant', en: 'Paid social' },
  'Email': { fr: 'E-mail', en: 'Email' },
  'Referral': { fr: 'Sites référents', en: 'Referral' },
  'Display': { fr: 'Display', en: 'Display' },
  'Affiliates': { fr: 'Affiliation', en: 'Affiliates' },
  'Unassigned': { fr: 'Non attribué', en: 'Unassigned' },
};

const DEVICES = {
  desktop: { fr: 'Ordinateur', en: 'Desktop' },
  mobile: { fr: 'Mobile', en: 'Mobile' },
  tablet: { fr: 'Tablette', en: 'Tablet' },
  smarttv: { fr: 'TV connectée', en: 'Smart TV' },
  console: { fr: 'Console', en: 'Console' },
  portable: { fr: 'Portable', en: 'Portable' },
};

const EVENTS = {
  page_view: { fr: 'Pages vues', en: 'Page views' },
  session_start: { fr: 'Sessions', en: 'Sessions' },
  first_visit: { fr: 'Premières visites', en: 'First visits' },
  user_engagement: { fr: 'Engagement', en: 'Engagement' },
  scroll: { fr: 'Défilement', en: 'Scroll' },
  file_download: { fr: 'Téléchargements', en: 'File downloads' },
  outbound_click: { fr: 'Liens sortants', en: 'Outbound clicks' },
  cv_download: { fr: 'Téléchargements de CV', en: 'CV downloads' },
  report_open: { fr: 'Ouvertures de rapport', en: 'Report opens' },
  report_download: { fr: 'Téléchargements de rapport', en: 'Report downloads' },
  contact_click: { fr: 'Clics contact', en: 'Contact clicks' },
  contact_form_submit: { fr: 'Formulaires de contact', en: 'Contact form submits' },
  language_change: { fr: 'Changements de langue', en: 'Language changes' },
  theme_change: { fr: 'Changements de thème', en: 'Theme changes' },
  project_navigate: { fr: 'Navigation entre projets', en: 'Project navigation' },
};

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

const locale = (lang) => (lang === 'en' ? 'en-GB' : 'fr-FR');

/** Tableau de bord : écran de connexion, état de configuration, puis rapports GA4. */
export class StatsView extends View {
  static data = ['site'];   // le header charge déjà site.json, mais on le déclare explicitement

  template(state) {
    const { lang, stats } = state;
    if (!stats.configured) return this.setup(stats, lang);
    if (!stats.data) return this.gate(stats, lang);
    return this.dashboard(state);
  }

  /* ---------- écrans d'accueil ---------- */

  setup(stats, lang) {
    const fr = lang !== 'en';
    return `<section class="stats stats--narrow">
      <div class="stats-card stats-login">
        <span class="eyebrow">${fr ? 'ADMINISTRATION' : 'ADMIN'}</span>
        <h1>${fr ? 'Statistiques du site' : 'Site statistics'}</h1>
        <p>${fr
          ? 'La connexion Google est prête, mais la propriété GA4 n’est pas encore configurée.'
          : 'Google sign-in is ready, but the GA4 property is not configured yet.'}</p>
        <div class="stats-alert" role="alert"><b>${fr ? 'Configuration requise' : 'Setup required'}</b> ${esc(stats.configIssue)}</div>
        <p class="stats-note">${fr ? 'À renseigner dans' : 'Fill in'} <code>data/site.json</code> :</p>
        <pre class="stats-code">"analytics": {
  "propertyId": "123456789",
  "oauthClientId": "xxxxx.apps.googleusercontent.com"
}</pre>
        <ol class="stats-steps">
          <li>${fr ? 'Créer une propriété GA4 et un flux Web.' : 'Create a GA4 property and a web stream.'}</li>
          <li>${fr ? 'Créer un ID client OAuth Web dans Google Cloud.' : 'Create a Web OAuth client ID in Google Cloud.'}</li>
          <li>${fr ? 'Autoriser l’origine' : 'Authorize the origin'} <code>https://nbertault.github.io</code>.</li>
          <li>${fr ? 'Recopier le Property ID et l’ID client ci-dessus, puis recharger cette page.' : 'Copy the Property ID and client ID above, then reload this page.'}</li>
        </ol>
        <p class="stats-note">${fr ? 'Guide détaillé :' : 'Detailed guide:'} <a href="docs/analytics.md">docs/analytics.md</a></p>
      </div>
    </section>`;
  }

  gate(stats, lang) {
    const fr = lang !== 'en';
    const busy = stats.authenticating || stats.loading;
    return `<section class="stats stats--narrow">
      <div class="stats-card stats-login">
        <span class="eyebrow">${fr ? 'ADMINISTRATION' : 'ADMIN'}</span>
        <h1>${fr ? 'Statistiques du site' : 'Site statistics'}</h1>
        <p>${fr
          ? 'Connectez-vous avec le compte Google qui a accès à la propriété Google Analytics. Aucun mot de passe n’est stocké sur le site.'
          : 'Sign in with the Google account that has access to the Google Analytics property. No password is stored on the site.'}</p>
        ${this.alert(stats, lang)}
        <button class="stats-google" data-stats-action="login" ${busy ? 'disabled' : ''}>
          <span class="stats-google__g" aria-hidden="true">G</span>
          ${busy ? (fr ? 'Connexion…' : 'Signing in…') : (fr ? 'Se connecter avec Google' : 'Sign in with Google')}
        </button>
        <p class="stats-note">${fr
          ? 'Le jeton d’accès reste en mémoire et expire au bout d’une heure. Cette page est exclue des moteurs de recherche.'
          : 'The access token stays in memory and expires after one hour. This page is excluded from search engines.'}</p>
      </div>
    </section>`;
  }

  dashboard(state) {
    const { lang, stats } = state;
    const d = stats.data;
    const fr = lang !== 'en';
    const updated = stats.updatedAt
      ? new Intl.DateTimeFormat(locale(lang), { dateStyle: 'short', timeStyle: 'short' }).format(new Date(stats.updatedAt))
      : '—';
    return `<section class="stats">
      <header class="stats-head">
        <div>
          <span class="eyebrow">${fr ? 'ADMINISTRATION' : 'ADMIN'}</span>
          <h1>${fr ? 'Statistiques' : 'Statistics'}</h1>
          <p>${fr ? 'Mesure d’audience Google Analytics 4 · dernière mise à jour' : 'Google Analytics 4 audience · last update'} ${esc(updated)}${stats.loading ? ` · ${fr ? 'actualisation…' : 'refreshing…'}` : ''}</p>
        </div>
        <div class="stats-actions">
          <div class="stats-ranges" role="group" aria-label="${fr ? 'Période' : 'Date range'}">
            ${stats.ranges.map((r) => `<button class="stats-range ${r === stats.range ? 'on' : ''}" data-stats-action="range" data-range="${r}" aria-pressed="${r === stats.range}" ${stats.loading ? 'disabled' : ''}>${r} ${fr ? 'j' : 'd'}</button>`).join('')}
          </div>
          <button class="stats-btn" data-stats-action="refresh" ${stats.loading ? 'disabled' : ''}>${fr ? 'Actualiser' : 'Refresh'}</button>
          <button class="stats-btn stats-btn--ghost" data-stats-action="logout">${fr ? 'Déconnexion' : 'Sign out'}</button>
        </div>
      </header>

      ${this.alert(stats, lang)}

      <div class="stats-kpis">
        ${this.kpi('activeUsers', d.totals.activeUsers, fr ? 'Visiteurs uniques' : 'Unique visitors', lang)}
        ${this.kpi('sessions', d.totals.sessions, fr ? 'Sessions' : 'Sessions', lang)}
        ${this.kpi('screenPageViews', d.totals.screenPageViews, fr ? 'Pages vues' : 'Page views', lang)}
        ${this.kpi('engagementRate', d.totals.engagementRate, fr ? 'Taux d’engagement' : 'Engagement rate', lang, true)}
        ${this.kpi('averageSessionDuration', d.totals.averageSessionDuration, fr ? 'Durée moyenne' : 'Avg. session', lang, false, true)}
      </div>

      <div class="stats-grid">
        <article class="stats-card stats-card--wide">
          <div class="stats-card__head"><h2>${fr ? 'Trafic quotidien' : 'Daily traffic'}</h2>
            <div class="stats-legend"><span><i class="stats-dot"></i>${fr ? 'Pages vues' : 'Page views'}</span><span><i class="stats-dot stats-dot--alt"></i>${fr ? 'Visiteurs' : 'Visitors'}</span></div>
          </div>
          ${this.chart(d.daily, lang)}
        </article>

        <article class="stats-card">
          <div class="stats-card__head"><h2>${fr ? 'Pages les plus vues' : 'Most viewed pages'}</h2></div>
          ${this.pageList(d.pages, lang, false)}
        </article>

        <article class="stats-card">
          <div class="stats-card__head"><h2>${fr ? 'Projets les plus consultés' : 'Most viewed projects'}</h2></div>
          ${this.pageList(d.projects, lang, true)}
        </article>

        <article class="stats-card">
          <div class="stats-card__head"><h2>${fr ? 'Sources de trafic' : 'Traffic sources'}</h2></div>
          ${this.barList(d.sources, 'sessions', (r) => CHANNELS[r.sessionDefaultChannelGroup]?.[lang] || r.sessionDefaultChannelGroup, lang)}
        </article>

        <article class="stats-card">
          <div class="stats-card__head"><h2>${fr ? 'Pays' : 'Countries'}</h2></div>
          ${this.barList(d.countries, 'activeUsers', (r) => r.country || '—', lang)}
        </article>

        <article class="stats-card">
          <div class="stats-card__head"><h2>${fr ? 'Appareils' : 'Devices'}</h2></div>
          ${this.barList(d.devices, 'activeUsers', (r) => DEVICES[r.deviceCategory]?.[lang] || r.deviceCategory, lang)}
        </article>

        <article class="stats-card stats-card--wide">
          <div class="stats-card__head"><h2>${fr ? 'Événements' : 'Events'}</h2><span class="stats-muted">${fr ? 'Tous les événements GA4' : 'All GA4 events'}</span></div>
          ${this.eventList(d.events, lang)}
        </article>
      </div>
    </section>`;
  }

  /* ---------- fragments ---------- */

  alert(stats, lang) {
    if (!stats.error) return '';
    const fr = lang !== 'en';
    return `<div class="stats-alert" role="alert"><b>${fr ? 'Erreur' : 'Error'}</b> ${esc(stats.error)}
      ${stats.status === 'error' ? `<button class="stats-link" data-stats-action="retry">${fr ? 'Réessayer' : 'Retry'}</button>` : ''}</div>`;
  }

  kpi(key, value, label, lang, percent = false, duration = false) {
    const display = percent
      ? new Intl.NumberFormat(locale(lang), { style: 'percent', maximumFractionDigits: 1 }).format(value || 0)
      : duration ? this.duration(value || 0) : this.number(value || 0, lang);
    return `<article class="stats-kpi" data-kpi="${key}"><b>${esc(display)}</b><span>${esc(label)}</span></article>`;
  }

  chart(rows, lang) {
    const fr = lang !== 'en';
    const data = [...rows].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    if (!data.length) return `<p class="stats-empty">${fr ? 'Pas encore de données pour cette période.' : 'No data for this period yet.'}</p>`;
    const w = 720, h = 260, pad = { top: 18, right: 20, bottom: 34, left: 42 };
    const iw = w - pad.left - pad.right;
    const ih = h - pad.top - pad.bottom;
    const max = Math.max(1, ...data.map((r) => r.screenPageViews || 0));
    const x = (i) => pad.left + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw);
    const y = (v) => pad.top + ih - (v / max) * ih;
    const views = data.map((r, i) => [x(i), y(r.screenPageViews || 0)]);
    const users = data.map((r, i) => [x(i), y(r.activeUsers || 0)]);
    const line = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const area = `${line(views)} L${x(data.length - 1).toFixed(1)},${(pad.top + ih).toFixed(1)} L${x(0).toFixed(1)},${(pad.top + ih).toFixed(1)} Z`;
    const grid = [0, 0.25, 0.5, 0.75, 1].map((p) => {
      const gy = pad.top + ih - p * ih;
      return `<line class="stats-grid-line" x1="${pad.left}" y1="${gy.toFixed(1)}" x2="${w - pad.right}" y2="${gy.toFixed(1)}"></line>
        <text class="stats-axis" x="${pad.left - 8}" y="${(gy + 4).toFixed(1)}" text-anchor="end">${Math.round(max * p)}</text>`;
    }).join('');
    const labelIdx = [...new Set([0, Math.floor((data.length - 1) / 4), Math.floor((data.length - 1) / 2), Math.floor((data.length - 1) * 3 / 4), data.length - 1])].filter((i) => i >= 0);
    const labels = labelIdx.map((i) => `<text class="stats-axis" x="${x(i).toFixed(1)}" y="${h - 10}" text-anchor="middle">${this.date(data[i].date)}</text>`).join('');
    return `<svg class="stats-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${fr ? 'Évolution du trafic quotidien' : 'Daily traffic trend'}">
      <title>${fr ? 'Pages vues et visiteurs par jour' : 'Page views and visitors per day'}</title>
      ${grid}
      <path class="stats-chart-area" d="${area}"></path>
      <path class="stats-chart-line" d="${line(views)}"></path>
      <path class="stats-chart-line stats-chart-line--alt" d="${line(users)}"></path>
      ${labels}
    </svg>`;
  }

  pageList(rows, lang, projects) {
    const fr = lang !== 'en';
    if (!rows.length) return `<p class="stats-empty">${fr ? 'Aucune donnée pour cette période.' : 'No data for this period.'}</p>`;
    const max = Math.max(1, ...rows.map((r) => r.screenPageViews || 0));
    return `<ul class="stats-bars">${rows.map((r) => {
      const title = projects ? this.projectTitle(r) : (r.pageTitle || r.pagePath);
      const sub = this.cleanPath(r.pagePath);
      return `<li>
        <span class="stats-bar__label"><b>${esc(title)}</b><small>${esc(sub)}</small></span>
        <span class="stats-bar__track"><i style="width:${((r.screenPageViews || 0) / max * 100).toFixed(1)}%"></i></span>
        <span class="stats-bar__value"><b>${this.number(r.screenPageViews || 0, lang)}</b><small>${this.number(r.activeUsers || 0, lang)} ${fr ? 'vis.' : 'vis.'}</small></span>
      </li>`;
    }).join('')}</ul>`;
  }

  barList(rows, valueKey, labelFn, lang) {
    const fr = lang !== 'en';
    if (!rows.length) return `<p class="stats-empty">${fr ? 'Aucune donnée pour cette période.' : 'No data for this period.'}</p>`;
    const max = Math.max(1, ...rows.map((r) => Number(r[valueKey]) || 0));
    return `<ul class="stats-bars">${rows.map((r) => `<li>
      <span class="stats-bar__label"><b>${esc(labelFn(r) || '—')}</b></span>
      <span class="stats-bar__track"><i style="width:${((Number(r[valueKey]) || 0) / max * 100).toFixed(1)}%"></i></span>
      <span class="stats-bar__value"><b>${this.number(Number(r[valueKey]) || 0, lang)}</b></span>
    </li>`).join('')}</ul>`;
  }

  eventList(rows, lang) {
    const fr = lang !== 'en';
    if (!rows.length) return `<p class="stats-empty">${fr ? 'Aucun événement pour cette période.' : 'No events for this period.'}</p>`;
    return `<div class="stats-events">${rows.map((r) => `<div class="stats-event">
      <span>${esc(EVENTS[r.eventName]?.[lang] || r.eventName)}<small>${esc(r.eventName)}</small></span>
      <b>${this.number(r.eventCount || 0, lang)}</b>
    </div>`).join('')}</div>`;
  }

  /* ---------- utilitaires ---------- */

  projectTitle(row) {
    const title = String(row.pageTitle || '').trim();
    if (title && !/Projet à venir|^Nolhan/i.test(title)) return title;
    const slug = this.cleanPath(row.pagePath)
      .replace(/^projet-/, '')
      .replace(/\.html$/, '')
      .replace(/-/g, ' ');
    return slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : this.cleanPath(row.pagePath);
  }

  cleanPath(path) {
    return String(path || '').replace(/^\/SiteWebPortfolio\//, '/').replace(/^\//, '') || '/';
  }

  number(value, lang) {
    return new Intl.NumberFormat(locale(lang)).format(Number(value) || 0);
  }

  duration(seconds) {
    const s = Math.max(0, Math.round(Number(seconds) || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
  }

  date(gaDate) {
    const s = String(gaDate || '');
    return s.length === 8 ? `${s.slice(6, 8)}/${s.slice(4, 6)}` : s;
  }
}
