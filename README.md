# Portfolio — Nolhan
Site web de mon portfolio. Jeune ingénieur en Informatique embarqué, j'ai réalisé ce site, à l'aide d’IA, en mettant autant mes passions que mes expériences professionnelles au cœur de celui-ci.
Bien que la création de site web n'est pas la voix dans laquelle je souhaite me diriger, j'ai pu apprendre à en réaliser durant mon cursus scolaire. De plus l'aide de l'intelligence artificielle m'a permit de le réaliser beaucoup plus rapidement, bien que j'ai évidemment dut refaire certaines partie de celui-ci manuellement, et que celle-ci ne c'est occupée que de la partie affichage. Tous les textes, images d'illustrations et documents présent sur ce portfolio ont été réalisés par mes soins, ou avec la collaboration de camarades pour certains projets.

## Structure
Dans une démarche plus détaillé, j'ai réalisé le site sous un modèle MVC que j'ai put rapidement approché durant mes précédentes expériences, et celui-ci me semblait à même de correspondre à mes exigences en termes de structure. J'ai aussi décider de stocker mes données dans des fichiers .json afin de simplifier leur modification, sachant que j'ai déjà eu à faire avec ce type de fichiers.

## Inspirations
Bien que j'ai réalisé ce site à partir de données personnelles, celui-ci c'est basé sur quelques inspirations que j'ai put trouver sur internet et les conseils d'amis ou de proches, en voici quelques liens :

Inspiration de la page "Apports": https://www.linkedin.com/in/argantael-guyon/

Inspiration de la page "Passion": 

Inspiration de la fiche de présentation sur la page "Accueil": 

## Données (fichiers JSON)
Le site n'utilise plus `data/content.json` : chaque page charge uniquement les fichiers dont elle a besoin. Une vue indique ses fichiers dans `static data = [...]` (liste des clés dans `js/models/ContentModel.js`), le header et le footer ajoutent les leurs.

| Page | Fichiers chargés |
| --- | --- |
| Toutes | `site.json`, `nav.json`, `contact.json`, `ui.json` |
| Accueil | `home.json` |
| Passions | `pages/passions.json` |
| Projets et pages projet | `pages/projets.json` → `projets/*.json` |
| Parcours | `pages/parcours.json` → `parcours/formations.json`, `parcours/experiences.json` |
| Apports | `pages/apports.json`, `cv.json` |
| CV | `cv.json` |

Les `{ "$include": "fichier.json" }` sont résolus au chargement. Les textes sont écrits en français ; l'anglais vient de `data/i18n/en.json`, ou est traduit automatiquement à la demande (voir `tools/traduire.html` pour mettre ce fichier à jour).

## Statistiques

Un tableau de bord privé est disponible sur `/statistiques.html`. Il se connecte avec Google OAuth et lit la propriété Google Analytics 4 directement depuis le navigateur, sans serveur ni secret embarqué. La configuration (Property ID, ID client OAuth) se fait dans `data/site.json` ; le guide complet est dans [`docs/analytics.md`](docs/analytics.md).

La page est exclue des moteurs de recherche et n'est pas liée depuis la navigation.

Le suivi des visites (GA4 `gtag`) est intégré : il ne se charge qu'après acceptation du bandeau de consentement, et reste inactif tant que `analytics.enabled` vaut `false` ou que le `measurementId` est vide. Un lien **Confidentialité** et un bouton **Cookies** (pour changer d'avis) sont présents dans le pied de page ; la page [`confidentialite.html`](confidentialite.html) détaille la mesure d'audience.
