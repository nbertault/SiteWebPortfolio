import { View } from './View.js';

/** Footer commun : réseaux pro et contact. */
export class FooterView extends View {
  static data = ['contact', 'ui'];   // fichiers JSON lus par cette vue (voir ContentModel.SOURCES)
  template({ content, lang }) {
    const { contact, ui } = content.data;
    return `<div class="footer__social"><a href="${contact.linkedin}" target="_blank" rel="noopener" data-track="social_click" data-track-network="linkedin">LinkedIn</a><a href="${contact.github}" target="_blank" rel="noopener" data-track="social_click" data-track-network="github">GitHub</a><a href="mailto:${contact.email}" data-track="contact_click" data-track-method="email">Email</a></div>
      <div class="footer__legal">
        <a href="confidentialite.html">${ui.privacy[lang]}</a>
        <button type="button" class="footer__link" data-action="consent">${ui.cookies[lang]}</button>
      </div>
      <span class="footer__copy">${ui.footer[lang]}</span>`;
  }
}
