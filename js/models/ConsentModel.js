/**
 * Modèle : choix de consentement (mesure d'audience), persisté dans le navigateur.
 * Versionné pour pouvoir redemander l'accord si la politique change.
 */
const KEY = 'portfolio.consent';
const VERSION = 1;

export class ConsentModel {
  #listeners = new Set();
  #state = { version: VERSION, analytics: null, date: null };

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (saved && saved.version === VERSION && typeof saved.analytics === 'boolean') {
        this.#state = saved;
      }
    } catch { /* stockage indisponible */ }
  }

  /** true = accepté, false = refusé, null = pas encore choisi. */
  get analytics() { return this.#state.analytics; }
  get decided() { return typeof this.#state.analytics === 'boolean'; }

  accept() { this.#set(true); }
  refuse() { this.#set(false); }

  /** Efface le choix : le bandeau réapparaît. */
  reset() {
    this.#state = { version: VERSION, analytics: null, date: null };
    this.#save();
    this.#emit();
  }

  subscribe(fn) { this.#listeners.add(fn); return () => this.#listeners.delete(fn); }

  #set(analytics) {
    this.#state = { version: VERSION, analytics, date: new Date().toISOString() };
    this.#save();
    this.#emit();
  }

  #save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.#state)); } catch { /* ignoré */ }
  }

  #emit() { this.#listeners.forEach((fn) => fn(this.#state)); }
}
