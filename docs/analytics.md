# Statistiques GA4 — connexion Google

Le tableau de bord privé est disponible sur `/statistiques.html`. Il n’y a **aucun serveur** : la page se connecte à Google avec OAuth, obtient un jeton en mémoire, puis interroge directement l’API GA4 Data depuis le navigateur.

```
Vous → /statistiques.html → Google OAuth → jeton (1 h, mémoire)
                         → analyticsdata.googleapis.com → données GA4
```

L’ID client OAuth et le Property ID sont publics, ce ne sont pas des secrets. Seuls les comptes Google ayant accès à la propriété GA4 peuvent lire les données.

## 1. Créer la propriété GA4

1. Ouvrir [analytics.google.com](https://analytics.google.com/).
2. **Administration → Créer une propriété**.
3. Nom : `Portfolio Nolhan` (par exemple), fuseau horaire et devise.
4. Créer un **flux de données Web** :
   - URL du site : `https://nbertault.github.io/SiteWebPortfolio/`
   - Nom du flux : `Portfolio`
5. Noter le **Measurement ID** (`G-XXXXXXXXXX`). Il servira au suivi des visites (gtag), pas au tableau de bord.

## 2. Récupérer le Property ID

Dans GA4 : **Administration → Paramètres de la propriété**.

Le **Property ID** est un nombre (par exemple `123456789`). Ce n’est pas le Measurement ID et ce n’est pas l’identifiant du flux.

## 3. Créer l’ID client OAuth

Dans [Google Cloud Console](https://console.cloud.google.com/) :

> L’**ID de projet** Google Cloud (par exemple `pure-lantern-517015-r5`) n’est **pas** l’ID client OAuth. L’ID client se crée dans ce projet et se termine par `.apps.googleusercontent.com`.

1. Créer ou sélectionner un projet.
2. **APIs & Services → Library** → activer **Google Analytics Data API**.
3. **APIs & Services → OAuth consent screen** :
   - Type d’utilisateur : **External**.
   - Renseigner le nom de l’application, l’e-mail d’assistance et l’e-mail du développeur.
   - Ajouter le scope `https://www.googleapis.com/auth/analytics.readonly`.
   - Dans **Test users**, ajouter l’adresse Google qui a accès à la propriété GA4.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID** :
   - Type d’application : **Web application**.
   - **Authorized JavaScript origins** :
     - `https://nbertault.github.io` (sans chemin, sans slash final)
     - `http://localhost:8000` et `http://127.0.0.1:8000` (pour les tests locaux)
   - Aucun redirect URI n’est nécessaire pour le mode token.
5. Copier l’**ID client** (il se termine par `.apps.googleusercontent.com`).

> L’application reste en mode **Testing** : c’est normal pour un usage personnel. Google affichera un avertissement « application non vérifiée » ; cliquez sur **Advanced → Go to …**. Seuls les comptes ajoutés comme test users peuvent se connecter. Le jeton d’accès dure une heure et il n’y a pas de refresh token.

## 4. Renseigner `data/site.json`

```json
{
  "name": "Nolhan",
  "analytics": {
    "enabled": true,
    "measurementId": "G-XXXXXXXXXX",
    "propertyId": "123456789",
    "oauthClientId": "xxxxx.apps.googleusercontent.com",
    "domains": ["nbertault.github.io"]
  }
}
```

- `propertyId` et `oauthClientId` sont nécessaires au tableau de bord privé.
- `measurementId` active le suivi des visites.
- `enabled` doit passer à `true` pour que le suivi et le bandeau de consentement s’activent. Laisser `false` (ou un `measurementId` vide) tant que GA4 n’est pas prêt.
- `domains` limite le chargement de GA aux domaines listés. En local, ajouter `?analytics` à l’URL pour tester.

## 5. Tester

Le site utilise des modules ES : il faut le servir en HTTP, pas l’ouvrir en `file://`.

```powershell
python -m http.server 8000
```

Puis ouvrir :

```
http://localhost:8000/statistiques.html
```

Cliquez sur **Se connecter avec Google**, choisissez le compte autorisé, puis vérifiez que les cartes se remplissent.

En production :

```
https://nbertault.github.io/SiteWebPortfolio/statistiques.html
```

> La page est en `noindex,nofollow` et n’est pas liée depuis la navigation. Elle reste accessible à l’URL, mais les données nécessitent la connexion Google.

## 6. Suivi des visites et consentement

Le suivi est déjà codé, il ne reste qu’à le configurer.

- `js/services/Analytics.js` charge `gtag` **uniquement** après un accord explicite.
- `js/models/ConsentModel.js` mémorise le choix dans `localStorage` (clé `portfolio.consent`, versionnée).
- Le bandeau **Accepter / Refuser** apparaît sur toutes les pages tant que l’utilisateur n’a pas choisi et que `analytics.enabled` vaut `true`.
- En cas de refus, aucun script Google n’est injecté et les cookies `_ga*` sont supprimés.
- Un lien **Confidentialité** et un bouton **Cookies** dans le pied de page permettent de revenir sur le choix.
- Do Not Track et Global Privacy Control sont respectés : aucun chargement si l’un est actif.
- Le mode Consentement de Google est utilisé : `analytics_storage` est refusé par défaut puis accordé après acceptation. Aucun signal publicitaire n’est activé.

Événements envoyés automatiquement :

| Événement | Déclencheur |
| --- | --- |
| `page_view` | chargement de chaque page (une fois) |
| `theme_change` | changement clair / sombre |
| `language_change` | passage FR / EN |
| `social_click`, `cv_download`, etc. | éléments portant `data-track="…"` |

Pour ajouter un événement à un lien ou un bouton :

```html
<a href="cv/Nolhan-Bertault-CV.pdf" data-track="cv_download" data-track-format="pdf">Télécharger le CV</a>
```

Le tableau de bord `/statistiques.html` est marqué `data-no-analytics` : il ne se compte pas lui-même.

## 7. Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| `origin_mismatch` / `redirect_uri_mismatch` | Origine JavaScript absente | Ajouter `https://nbertault.github.io` dans le client OAuth |
| `403` | Compte sans accès GA4, API non activée, mauvais Property ID | Vérifier **Property Access Management** et activer **Google Analytics Data API** |
| `401` | Jeton expiré | Se reconnecter |
| Tableau vide | Aucune donnée GA4 pour la période | Vérifier GA4 Temps réel, que `enabled` vaut `true` et que le bandeau a été accepté |
| Avertissement « application non vérifiée » | Application OAuth en Testing | Ajouter le compte comme test user, puis **Advanced → Go to** |
| `Impossible de charger Google Identity Services` | Script Google bloqué | Désactiver le bloqueur de publicités ou vérifier le réseau |

Les rapports GA4 standard peuvent avoir 24 à 48 h de retard. Le temps réel est disponible dans GA4, pas dans ce tableau de bord.

## 8. Sécurité et vie privée

- Aucun mot de passe n’est stocké.
- Le jeton OAuth reste en mémoire et expire au bout d’une heure.
- Aucune clé de compte de service n’est nécessaire.
- Ne jamais commit de clé privée, de `client_secret` ou de fichier `.dev.vars`.
- L’accès aux données est contrôlé par les droits du compte Google sur la propriété GA4.
- Le suivi des visites (gtag) n’est chargé qu’après consentement, avec un bandeau Accepter / Refuser.
- La page [`confidentialite.html`](../confidentialite.html) décrit la mesure d’audience, les cookies et les droits.

## Étape suivante

1. Créer la propriété GA4 et le flux Web, puis récupérer le **Measurement ID**, le **Property ID** et l’**ID client OAuth**.
2. Renseigner les quatre valeurs dans `data/site.json` et passer `enabled` à `true`.
3. Déployer, accepter le bandeau sur le site, puis vérifier dans GA4 → **Temps réel**.
4. Ouvrir `/statistiques.html` et se connecter avec le compte Google autorisé.

Tant que les identifiants sont vides, le bandeau et le tableau de bord restent inactifs : le site fonctionne normalement, sans aucun appel à Google Analytics.
