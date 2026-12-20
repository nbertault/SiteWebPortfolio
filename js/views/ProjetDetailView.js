import { SubPageView } from './SubPageView.js';
import { computeTimings, fmtWeeks } from '../models/TimingModel.js';

const DOC_ICON = '<svg viewBox="0 0 64 80" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h34l16 16v56H8Z" fill="currentColor" fill-opacity=".1"/><path d="M42 4v16h16"/><path d="M18 40h32M18 50h32M18 60h20"/></svg>';

const CONTENT_TYPES = ['text', 'list', 'steps', 'table', 'metrics'];
// Types dont l'image se place à côté (côté alterné automatiquement).
const SIDE_TYPES = ['text', 'list', 'steps'];
// Types qui restent pleine largeur ; l'image éventuelle passe en bandeau au-dessus.
const WIDE_TYPES = ['table', 'metrics'];

/** Normalise le champ `image` d'une section : chaîne ou { src, alt, caption }. */
function sectionImage(s) {
  const img = s?.image;
  if (!img) return null;
  if (typeof img === 'string') return { src: img, alt: '', caption: '' };
  if (img.src) return { src: img.src, alt: img.alt || '', caption: img.caption || '' };
  return null;
}

/** Type de contenu d'une section (repli sur l'ancien format `blocks` → texte). */
function sectionType(s) {
  if (CONTENT_TYPES.includes(s?.type)) return s.type;
  if (s?.rows || s?.headers) return 'table';
  return 'text';
}

/** Convertit un ancien bloc (`blocks[]`) en section texte pour compatibilité. */
function legacySection(b) {
  return {
    type: 'text',
    sector: b.sector,
    kicker: b.kicker,
    title: b.title,
    paras: b.text != null ? [b.text] : [],
    image: b.image ? { src: b.image, caption: b.caption } : undefined,
  };
}

/**
 * Page dédiée à un projet (le projet affiché vient de <body data-project="slug">) :
 * en-tête façon chronométrage, chiffres clés, étapes pilotées par `detail.sections`
 * (type de contenu + image alternée / bandeau), fiche technique latérale, rapport joint
 * (facultatif : affiché seulement si `report` existe) et navigation vers les autres projets.
 */
export class ProjetDetailView extends SubPageView {
  static data = ['ui', 'pages.projets'];   // fichiers JSON lus par cette vue (voir ContentModel.SOURCES)
  constructor(root, bg) { super(root, bg, 'projets', ''); }

  render(state) {
    super.render(state);
    this.bindProjectSelect();
  }

  /** Ouvre / ferme la liste déroulante de projet (clavier, clic extérieur, Échap). */
  bindProjectSelect() {
    const box = this.root.querySelector('[data-px-select]');
    if (!box) return;
    const btn = box.querySelector('.px-switch__btn');
    const menu = box.querySelector('.px-switch__menu');
    const opts = [...box.querySelectorAll('.px-switch__opt')];

    const setOpen = (open, focus = true) => {
      box.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
      menu.hidden = !open;
      if (open && focus) {
        (opts.find((o) => o.getAttribute('aria-selected') === 'true') || opts[0])?.focus();
      }
    };

    btn.addEventListener('click', () => setOpen(menu.hidden));
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setOpen(true);
      }
    });

    box.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) {
        e.preventDefault();
        setOpen(false, false);
        btn.focus();
        return;
      }
      if (menu.hidden) return;
      const idx = opts.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        opts[(idx + 1) % opts.length]?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        opts[(idx - 1 + opts.length) % opts.length]?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        opts[0]?.focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        opts[opts.length - 1]?.focus();
      } else if (e.key === 'Tab') {
        setOpen(false, false);
      }
    });

    if (this._docClickSelect) document.removeEventListener('click', this._docClickSelect);
    this._docClickSelect = (e) => {
      if (!menu.hidden && !box.contains(e.target)) setOpen(false, false);
    };
    document.addEventListener('click', this._docClickSelect);
  }

  template({ content, lang }) {
    const p = content.page('projets'), ui = content.data.ui, T = ui.timing, P = ui.projectPage;
    const t = (v) => (v && typeof v === 'object' ? v[lang] : v);
    const n = p.projects.length;
    const i = Math.max(0, p.projects.findIndex((x) => x.slug === document.body.dataset.project));
    const pr = p.projects[i], tm = computeTimings(p.projects)[i], unit = t(T.unit);

    // --- sections : detail.sections, sinon anciens blocks convertis, sinon rien ---
    const sections = Array.isArray(pr.detail?.sections) && pr.detail.sections.length
      ? pr.detail.sections
      : (pr.blocks || []).map(legacySection);
    const sectionImages = sections.map(sectionImage);

    // --- médias : détectés dans les sections réellement affichées ---
    const imageCount = sectionImages.filter(Boolean).length;
    const extraMedia = (pr.media || []).length + (pr.video ? 1 : 0);
    const hasDemo = Boolean(pr.demo || pr.links?.demo);
    const hasMedia = imageCount > 0 || extraMedia > 0 || hasDemo;

    const secs = tm.sectors.map((s, k) => `<div class="tt-s tt-s--${s.color}" data-label="S${k + 1} · ${t(T.sectors[k])}">${fmtWeeks(s.weeks, unit)}</div>`).join('');

    const facts = (pr.facts || []).map((f) => `<li><b>${t(f.value)}</b><span>${t(f.unit)}</span></li>`).join('');

    // Fiche technique : champs renseignés en priorité, sinon consigne « À compléter ».
    const opt = (v, joiner = ' · ') => Array.isArray(v) ? v.map(t).join(joiner) : t(v);
    const sheet = [
      { label: t(P.context), value: t(pr.meta) },
      { label: t(P.status), value: t(T.states[pr.state]) },
      { label: t(P.technologies), value: (pr.tags || []).map(t).join(' · ') },
      { label: t(P.year), value: opt(pr.year), ph: !pr.year },
      { label: t(P.team), value: opt(pr.team), ph: !pr.team },
      { label: t(P.role), value: opt(pr.role), ph: !pr.role },
      { label: t(P.deliverables), value: opt(pr.deliverables), ph: !pr.deliverables },
    ].filter((r) => r.value || r.ph)
      .map((r) => (r.ph && !r.value ? { ...r, value: t(P.toComplete) } : r));

    const skills = Array.isArray(pr.skills) && pr.skills.length
      ? pr.skills.map((s) => `<li>${t(s)}</li>`).join('')
      : `<li class="px-ph px-ph--chip">${t(P.skillsToAdd)}</li>`;

    const r = pr.report && pr.report.file ? `
      <section class="pj-report reveal">
        <div class="pj-report__icon">${DOC_ICON}</div>
        <div><span class="pj-report__tag">${t(ui.reportTag)}</span><h3>${t(pr.report.title) || t(ui.report)}</h3>
          <p>${t(pr.report.text) || ''}${pr.report.meta ? ` <b>${pr.report.meta}</b>` : ''}</p></div>
        <div class="pj-report__actions">
          <a class="btn" href="${pr.report.file}" target="_blank" rel="noopener">${t(ui.reportView)}</a>
          <a class="btn btn--ghost" href="${pr.report.file}" download>${t(ui.reportDownload)}</a>
        </div>
      </section>` : '';

    const prev = p.projects[(i - 1 + n) % n], next = p.projects[(i + 1) % n];
    const nav = n > 1 ? `<nav class="pj-nav"><a class="prev" href="${prev.page}"><small>← ${t(ui.prevProject)}</small><b>${t(prev.title)}</b></a>
      <a class="next" href="${next.page}"><small>${t(ui.nextProject)} →</small><b>${t(next.title)}</b></a></nav>` : '';

    const demoLink = hasDemo
      ? `<p class="px-demo"><a class="btn" href="${pr.demo || pr.links?.demo}" target="_blank" rel="noopener">${t(P.demo)}</a></p>` : '';

    // « À retenir » uniquement pour les projets terminés ou DNF.
    const showTake = ['done', 'dnf'].includes(pr.state);
    const takeaways = [
      { tag: t(P.takeSkill), text: t(P.takeSkillText) },
      { tag: t(P.takeDiff), text: t(P.takeDiffText) },
      { tag: t(P.takeResult), text: t(P.takeResultText) },
    ];

    let imgIndex = 0;
    const flow = sections.map((s, k) => {
      const img = sectionImages[k];
      const type = sectionType(s);
      // alternance gauche/droite uniquement pour les types à image latérale
      const flip = img && SIDE_TYPES.includes(type) ? (imgIndex++ % 2 === 1) : false;
      return this.section(s, k, T, t, img, flip, type);
    }).join('');

    const switchOptions = p.projects.map((x, j) => {
      const active = x.slug === pr.slug;
      return `<li role="presentation"><a class="px-switch__opt${active ? ' is-active' : ''}" role="option"
          aria-selected="${active}" href="${x.page}">
          <i>${String(j + 1).padStart(2, '0')}</i>
          <span>${t(x.title)}</span>
          ${active ? '<svg class="px-switch__check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>' : ''}
        </a></li>`;
    }).join('');

    return `<div class="pj px">
      <div class="px-top">
        <a class="pj-back" href="projets.html">${t(ui.back)}</a>
        <div class="px-tools">
          <div class="px-switch" data-px-select>
            <span class="px-switch__label" id="px-switch-label">${t(ui.project)}</span>
            <button type="button" class="px-switch__btn" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="px-switch-label px-switch-current">
              <b class="px-switch__current" id="px-switch-current">${t(pr.title)}</b>
              <svg class="px-switch__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
            </button>
            <ul class="px-switch__menu" role="listbox" aria-labelledby="px-switch-label" hidden>${switchOptions}</ul>
          </div>
        </div>
      </div>
      <header class="pj-hero reveal">
        <span class="pj-hero__num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
        <div class="pj-hero__top"><span class="pj-pos">P${i + 1}</span><span class="pj-meta">${t(pr.meta)}</span></div>
        <h1>${t(pr.title)}</h1>
        <p class="pj-lead">${t(pr.lead) || t(pr.text)}</p>
        <div class="tt-state tt-state--${pr.state}"><i></i>${t(T.states[pr.state])}</div>
        <div class="pj-secs">${secs}<div class="tt-total"><b>${fmtWeeks(tm.total, unit)}</b><small>${t(T.total)}</small></div></div>
        <div class="tt-tags">${pr.tags.map((g) => `<span>${t(g)}</span>`).join('')}</div>
        ${hasMedia ? '' : `<p class="px-badge">${t(P.noMediaBadge)}</p>`}
      </header>

      ${facts ? `<ul class="pj-facts reveal" aria-label="${t(ui.keyFigures)}">${facts}</ul>` : ''}

      ${demoLink}

      <div class="px-grid">
        <div class="px-flow">
          ${flow || `<p class="pj-todo">${t(ui.todo)}</p>`}
        </div>

        <aside class="px-side" aria-label="${t(P.sheetTag)}">
          <div class="px-sheet reveal">
            <span class="px-sheet__tag">${t(P.sheetTag)}</span>
            <dl>${sheet.map((row) => `<div><dt>${row.label}</dt><dd class="${row.ph ? 'px-ph' : ''}">${row.value}</dd></div>`).join('')}</dl>
            <div class="px-sheet__skills">
              <span class="px-sheet__tag">${t(P.skills)}</span>
              <ul>${skills}</ul>
            </div>
          </div>

          ${hasMedia ? '' : `<div class="px-notice reveal">
            <span class="px-notice__ico" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
            </span>
            <b>${t(P.noMediaTitle)}</b>
            <p>${t(P.noMediaText)}</p>
          </div>`}
        </aside>
      </div>

      ${r}

      ${showTake ? `<section class="px-take reveal" aria-label="${t(P.takeTitle)}">
        <span class="px-take__tag">${t(P.takeTitle)}</span>
        <div class="px-take__grid">
          ${takeaways.map((x) => `<article><span>${x.tag}</span><p class="px-ph">${x.text}</p></article>`).join('')}
        </div>
      </section>` : ''}

      ${nav}
    </div>`;
  }

  /**
   * Une étape (= une carte). Le `type` définit le contenu ET la place de l'image :
   *   - text / list / steps : contenu et image côte à côte (côté alterné via `flip`) ;
   *   - table / metrics     : contenu pleine largeur, image en bandeau si présente ;
   *   - sans image          : contenu pleine largeur.
   */
  section(s, k, T, t, img, flip, type) {
    const colors = ['purple', 'green', 'yellow', 'none'];
    const sector = s.sector != null
      ? `<span class="px-sector px-sector--${colors[s.sector] || 'none'}">S${s.sector + 1} · ${t(T.sectors[s.sector])}</span>` : '';

    const head = `<header class="px-sec__head">
          ${sector}
          <i class="px-sec__num" aria-hidden="true">${String(k + 1).padStart(2, '0')}</i>
        </header>`;
    const kicker = s.kicker ? `<span class="px-kicker">${t(s.kicker)}</span>` : '';
    const title = s.title ? `<h2>${t(s.title)}</h2>` : '';
    const body = this.content(s, type, t);
    const style = `style="--d:${Math.min(k, 3) * 40}ms"`;

    const figure = img ? `<figure class="px-fig">
        <div class="px-fig__frame"><img src="${img.src}" alt="${t(img.alt) || ''}" loading="lazy"></div>
        ${img.caption ? `<figcaption>${t(img.caption)}</figcaption>` : ''}
      </figure>` : '';

    const txt = `<div class="px-sec__txt">${head}${kicker}${title}${body}</div>`;

    // Sans image : pleine largeur.
    if (!img) return `<article class="px-sec reveal" ${style}>${txt}</article>`;

    // Types larges : image en bandeau au-dessus du contenu.
    if (WIDE_TYPES.includes(type)) {
      return `<article class="px-sec px-sec--banner reveal" ${style}>${figure}${txt}</article>`;
    }

    // Types à image latérale : contenu et image côte à côte, côté alterné.
    return `<article class="px-sec px-sec--media reveal ${flip ? 'px-sec--flip' : ''}" ${style}>${txt}${figure}</article>`;
  }

  /** Contenu d'une section selon son `type`. */
  content(s, type, t) {
    if (type === 'list') {
      const items = s.items || [];
      return `<div class="px-panel">
        <ul class="px-list">${items.map((it) => `<li>${t(it)}</li>`).join('')}</ul>
      </div>`;
    }

    if (type === 'steps') {
      const items = s.items || [];
      return `<div class="px-panel">
        <ol class="px-steps">${items.map((raw, j) => {
          const st = typeof raw === 'string' ? { title: raw } : raw;
          return `<li><i>${String(j + 1).padStart(2, '0')}</i><div>
            <b>${t(st.title)}</b>${st.text ? `<p>${t(st.text)}</p>` : ''}
          </div></li>`;
        }).join('')}</ol>
      </div>`;
    }

    if (type === 'metrics') {
      const items = s.items || [];
      return `<div class="px-panel">
        <div class="px-metrics">${items.map((m) => `<div>
          ${m.value != null ? `<b>${t(m.value)}</b>` : ''}
          ${m.unit != null ? `<span>${t(m.unit)}</span>` : ''}
          ${m.note ? `<small>${t(m.note)}</small>` : ''}
        </div>`).join('')}</div>
      </div>`;
    }

    if (type === 'table') {
      const headers = s.headers || [];
      const rows = s.rows || s.items || [];
      const thead = headers.length
        ? `<thead><tr>${headers.map((h) => `<th scope="col">${t(h)}</th>`).join('')}</tr></thead>` : '';
      const tbody = rows.map((raw) => {
        const cells = Array.isArray(raw) ? raw : Object.values(raw || {});
        return `<tr>${cells.map((c) => `<td>${t(c)}</td>`).join('')}</tr>`;
      }).join('');
      const caption = s.caption ? `<p class="px-tablecap">${t(s.caption)}</p>` : '';
      return `<div class="px-panel">
        <div class="px-tablewrap"><table class="px-table">${thead}<tbody>${tbody}</tbody></table></div>
        ${caption}
      </div>`;
    }

    // type 'text' (défaut)
    const paras = s.paras || (s.text ? [s.text] : []);
    return paras.map((p) => `<p>${t(p)}</p>`).join('');
  }
}
