import { PageController } from './PageController.js';
import { ConfidentialiteView } from '../views/ConfidentialiteView.js';

/** Page d'information : confidentialité, cookies et mesure d'audience. */
export class ConfidentialiteController extends PageController {
  constructor() {
    super('confidentialite');
    this.view = new ConfidentialiteView(this.root);
  }

  renderPage(s) { this.view.render(s); }
}
