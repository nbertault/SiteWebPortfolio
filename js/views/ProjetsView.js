import { SubPageView } from './SubPageView.js';
import { computeTimings, fmtWeeks } from '../models/TimingModel.js';

const ICONS = {
  wheel: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M40 26a16 16 0 0 0-32 0v3a7 7 0 0 0 7 7h18a7 7 0 0 0 7-7Z"/><circle cx="24" cy="26" r="5"/><path d="M19 26H8M29 26H40M24 31v5"/></svg>',
  robot: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="10" y="16" width="28" height="22" rx="6"/><path d="M24 16V8M20 8h8"/><circle cx="18" cy="27" r="3"/><circle cx="30" cy="27" r="3"/><path d="M18 34h12"/></svg>',
  drone: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="19" y="19" width="10" height="10" rx="3"/><path d="M19 19L10 10M29 19L38 10M19 29L10 38M29 29L38 38"/><circle cx="9" cy="9" r="5"/><circle cx="39" cy="9" r="5"/><circle cx="9" cy="39" r="5"/><circle cx="39" cy="39" r="5"/></svg>',
  power: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 31v-4l5-3h9v-8h14v15Z"/><rect x="26" y="19" width="6" height="5" rx="1"/><circle cx="15" cy="34" r="3.2"/><circle cx="30" cy="34" r="3.2"/><path d="M6 38h36"/><path d="M18 4l-6 9h4l-3 8"/></svg>',
  meteo: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 15a4 4 0 0 1 3.6-6.4 5.5 5.5 0 0 1 10.4-1.3A4 4 0 0 1 25 15Z"/><path d="M18 16l-2 4h2.5l-1.5 3.5"/><path d="M12 19v3M16 19v2"/><path d="M8 35l11-8 11 8"/><path d="M11 35v9h16v-9"/><path d="M19 44v-5h5v5"/><path d="M27 32v-4M24 28h6"/></svg>',
  racecar: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 31V26H16L22 22H27L32 26L40 28L42 29V31H38A4 4 0 0 0 30 31H21A4 4 0 0 0 13 31Z"/><circle cx="17" cy="31" r="3.8"/><circle cx="34" cy="31" r="3.8"/><path d="M5 21h12M5 19v4M17 19v4M13 21v5M15.5 21v5"/><path d="M2 24h5M2 29h4M3 33h5"/></svg>',
  plus: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1 6"><circle cx="24" cy="24" r="18"/><path d="M24 15v18M15 24h18" stroke-dasharray="none"/></svg>',
};

/** Projets : tableau de chronométrage (style GT World Challenge) — 1 ligne = 1 projet. */
export class ProjetsView extends SubPageView {
  static data = ['ui', 'pages.projets'];   // fichiers JSON lus par cette vue (voir ContentModel.SOURCES)
  constructor(root, bg) { super(root, bg, 'projets', ''); }

  template({ content, lang }) {
    const p = content.page('projets'), ui = content.data.ui, T = ui.timing, t = (v) => v[lang];
    const timings = computeTimings(p.projects);
    const unit = t(T.unit);

    const rows = p.projects.map((pr, i) => {
      const tm = timings[i];
      const secs = tm.sectors.map((s, k) => `<div class="tt-s tt-s--${s.color}" data-label="${t(T.sectors[k])}">${fmtWeeks(s.weeks, unit)}</div>`).join('');
      const bar = tm.total ? `<div class="tt-bar-mini">${tm.sectors.map((s) => s.weeks ? `<i class="c-${s.color}" style="flex:${s.weeks}"></i>` : '').join('')}</div>` : '';
      const thumb = ICONS[pr.icon] || ICONS.plus;
      return `<article class="tt-row reveal" style="--d:${i * 110}ms;--k:${i}">
        <div class="tt-pos">${i + 1}</div>
        <div class="tt-thumb">${thumb}</div>
        <div class="tt-main">
          <a class="tt-name" href="${pr.page}"><span>${t(pr.title)}</span><i aria-hidden="true">›</i></a>
          <div class="tt-meta">${t(pr.meta)}</div>
          <p class="tt-desc">${t(pr.text)}</p>
          <div class="tt-tags">${pr.tags.map((g) => `<span>${typeof g === 'object' ? g[lang] : g}</span>`).join('')}</div>
        </div>
        ${secs}
        <div class="tt-total"><b>${fmtWeeks(tm.total, unit)}</b>${bar}</div>
        <div class="tt-state tt-state--${pr.state}"><i></i>${t(T.states[pr.state])}</div>
      </article>`;
    }).join('');

    const sectors = T.sectors.slice(0, timings[0].sectors.length);
    const head = `<span>${ui.pos[lang]}</span><span></span><span>${ui.project[lang]}</span>${sectors.map((s, k) => `<span class="tt-hs">S${k + 1}<small>${t(s)}</small></span>`).join('')}<span>${t(T.total)}</span><span>${t(T.status)}</span>`;

    return `<section class="pj-head"><h1 class="accent">${t(p.title)}</h1><p>${t(p.intro)}</p></section>
      <section class="timing">
        <div class="tt-top"><span class="tt-live"><i></i>${t(T.live)}</span>
          <span class="tt-legend"><b class="c-purple"></b>${t(T.legend.best)}<b class="c-green"></b>${t(T.legend.good)}<b class="c-yellow"></b>${t(T.legend.slow)}</span></div>
        <div class="tt-head">${head}</div>
        ${rows}
      </section>`;
  }
}
