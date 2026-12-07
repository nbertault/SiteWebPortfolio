import { View } from './View.js';

/** Contenu statique de la page confidentialité (données dans data/pages/confidentialite.json). */
export class ConfidentialiteView extends View {
  static data = ['pages.confidentialite'];

  template({ content, lang }) {
    const page = content.page('confidentialite');
    const ui = content.data.ui;
    const sections = page.sections.map((s, i) => `
      <article class="legal__section">
        <span class="eyebrow">${String(i + 1).padStart(2, '0')}</span>
        <h2>${s.title[lang]}</h2>
        <p>${s.text[lang]}</p>
      </article>`).join('');

    return `<section class="legal">
      <a class="legal__back" href="index.html">${ui.backHome[lang]}</a>
      <header class="legal__head">
        <span class="eyebrow">${lang === 'en' ? 'LEGAL' : 'INFORMATIONS'}</span>
        <h1>${page.title[lang]}</h1>
        <p class="legal__intro">${page.intro[lang]}</p>
      </header>
      <div class="legal__sections">${sections}</div>
      <div class="legal__manage">
        <p>${ui.consentText[lang]}</p>
        <button type="button" class="btn" data-action="consent">${ui.cookies[lang]}</button>
      </div>
    </section>`;
  }
}
