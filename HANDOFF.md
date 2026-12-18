# HANDOFF — reprise du projet

Snapshot de l'état du projet pour reprendre le développement dans un autre contexte.
Complément durable : `AGENTS.md` (conventions/commandes). Ce fichier décrit **ce qui est
fait, les décisions et ce qui reste**.

- **Dépôt** : `origin` → https://github.com/Crapoto94/imabassadeurs (branche `main`).
- **Dernier commit** : `ce7aa15` — `chore(release): publier la version 1.6.1` (voir `git log`).
- **Statut** : version **1.7.0** préparée localement (non commitée) : bibliothèque de prompts,
  migrations `023_prompts` et `024_prompt_themes` appliquées au démarrage du backend.
  Paquets DMZ générés : `dist-dmz-1.7.0.zip` et `dist-dmz-1.7.0.tar.gz`.
  **Version applicative** : `1.7.0` (journal `frontend/src/changelog.ts`, alignée sur les
  deux `package.json` et Swagger). Serveurs locaux arrêtés après vérification.

## Historique récent

| Commit | Contenu |
|---|---|
| `feat(prompts)` (1.7.0) | **Bibliothèque de prompts partagée** accessible à tous les utilisateurs connectés : recherche et filtres repliables, copie, favoris, ajout unique ou multiple (saisie en série + import texte / Markdown `.md` / JSON avec aperçu et modèles téléchargeables), plusieurs thèmes par prompt gérables dans Admin › Thèmes, entrée « Prompt » dans le menu, prompts les plus copiés sur l'accueil, notifications et gamification (+15 pts) — migrations `023_prompts` / `024_prompt_themes` |
| `feat(wall)` (1.6.1) | E-mail des messages programmés **enrichi** (gras, italique, listes, citations, liens, sauts de ligne, paragraphes ; HTML échappé) + lien « Ouvrir le Mur de l'IA » vers `<base>/mur` (`appBaseUrl()` : `APP_URL`, repli `CORS_ORIGIN`) ; rendu identique sur le Mur + boutons Gras/Italique/Liste à puces dans le composeur |
| `feat(wall)` (1.6.0) | Mur réservé aux agents ayant un rôle ; **messages programmés** sur le Mur (IAnimateur/Admin) : apparition à date donnée + e-mail à tous les IAmbassadeurs, hors préférences de notification (migration `022`) |
| `eabe239` | Publication de la version `1.5.0` |
| `011f9e8` | Lecteur PDF pdf.js avec progression de lecture réelle |
| `39c024a` | Indicateurs d'engagement (DAU/WAU/MAU, votes, modules) + pages vues/sessions (migration `021`) |

| Commit | Contenu |
|---|---|
| `e08ae6f` | Polices auto-hébergées (fontsource) : suppression de Google Fonts, plus de FOUC au login |
| `b5786e6` | Discussions masquées pour les utilisateurs sans rôle (ressources, expérimentations, risques) |
| `8276a88` | Votes : l'alerte de clôture s'efface à la consultation et ne concerne plus ses propres scrutins |
| `d92bdad` | Notifications : correction du GROUP BY → les résumés quotidiens/hebdomadaires repartent |
| `8ee56a8` | Publication de la version `1.4.0` (journal, `package.json` front/back, Swagger) |
| `386ffa5` | Analyse : indicateurs d'engagement (connexions, ressources consultées) + export Excel unique (exceljs) |
| `6917a1a` | Édition complète des expérimentations et des risques (champs facultatifs inclus) + astérisques sur les champs obligatoires |
| `7d32feb` | Ressources vidéo (miniature téléversée, ouverture dans un nouvel onglet, migration `020`) + édition complète des ressources + astérisques |
| `bc74998` | Votes : date de prolongation facultative (migration `019`) + alerte de clôture à J‑1 pour IAnimateurs/Admins |
| `e038968` | Mur : commentaires imbriqués (création, modification, suppression par l'auteur, modération admin/IAnimateur) ; journal `mail_log` des e-mails envoyés + onglet admin « Mails envoyés » ; e-mail de test « nouveautés du jour » depuis Mon compte |
| `d2e87d9` | Notifications des nouvelles ressources (hors auteur, selon les préférences) — version `1.3.1` |
| `bc9d604` | Publication de la version `1.3.0` (journal, `package.json` front/back, Swagger) |
| `4a48ad0` | Backlog : route d'export des demandes pour le DSI Hub (`BACKLOG_EXPORT_KEY`) |
| `0b226c8` | Admin › Comptes : filtre « Sans rôle » et tri cyclique croissant/décroissant/initial sur Agent, Direction & Service et Dernière session |
| `5546b6c` | Base documentaire : présentations PowerPoint/ODP (upload ou lien), aperçu PDF via `reamkit`, filtre de format |
| `dd22f12` | Mentions `@` dans le Mur et les commentaires, `@tout le monde` |
| `83233f5` | Pastilles de nouveautés par rubrique et par utilisateur dans le menu |
| `458d820` | Version, nouveautés, backlog, annonces et Mur de l'IA |
| `09da778` | Déploiement du frontend DMZ par copie SSH, sans git |
| `3dcb169` | Refonte gamification (impact, 4 piliers, visibilité, ajustement admin) + indicateur de niveau interactif (anneau, animation, pop-up) |
| `3b06fb7` | Recadrage photo de profil, correctif cache avatar, rafraîchissement profil |
| `54aacd7` | Nom Prénom, fonction, service et direction depuis l'AD |
| `367322a` | Nginx : type MIME du manifeste PWA |
| `5abeff8` | Annuaire des IAmbassadeurs, petit mot, installation PWA |
| `52a8ba3` | Photo de profil, vignettes YouTube plein écran mobile |
| `d9de651` | Menu burger responsive mobile |
| `c181b9b` | Frontend DMZ relayant `/api` vers le backend interne |
| `81404da` | Champs facultatifs des contributions + ouverture directe des formulaires |
| `2c0ec98` | En-tête responsive + suppression des mentions du comité d'éthique (Votes) |
| `dd21848` | Images Docker Node 20 (EOL) → Node 24 LTS |
| `8e4fa7b` | Suppression de compte (Admin) + unicité AD insensible à la casse |
| `c5437be` | Pied de page : retrait de la mention DTN |
| `666a1a1` | Placeholder identifiant sans point |
| `b79d3dd` | Cartographie : ids composites (fix écran blanc au clic) |
| `cabcd4d` | Allègement des bandeaux Expérimentations et Risques |
| `267199f` | Pièces jointes multi-formats des expérimentations + refonte bandeau |
| `ef39c73` | Gamification (v1) : progression personnelle et suivi de lecture |

## Fonctionnalités en place

- **Thème « Ivry IA Citoyenne »** (maquettes Stitch) : Home 3 colonnes, Base documentaire,
  Expérimentations, Risques (matrice 4×4), Votes, Cartographie, Analyse, Admin, Login,
  Mon compte, Annuaire IAmbassadeurs, pages de détail.
- **Layout / en-tête** : header fixe avec nav inline (≥ `xl`), **menu burger** en mobile,
  bandeau de niveau gamifié, bouton « Contribuer », avatar/menu compte, footer.
- **Comptes & auth** : connexion AD via APM (repli local en dev) ; **identifiant normalisé
  en minuscules** (insensible à la casse) ; champs AD **nom/prénom, fonction, service,
  direction** ; **avatar** (recadrage 256 px) et **bio** éditables dans Mon compte ;
  **annuaire** `/iambassadeurs`.
- **PWA** : manifeste, service worker, icônes, invite d'installation (`InstallPrompt`, `useInstall`).
- **Notifications** : préférences par module (instantané / quotidien / hebdomadaire / jamais) ;
  événements pour les nouvelles ressources, commentaires, réponses, mentions, backlog et Mur.
  Une publication de ressource notifie tous les utilisateurs sauf l'auteur, selon leur préférence.
  Chaque envoi est tracé dans `mail_log` (instantané, digest, test) et consultable par les
  administrateurs via Admin › « Mails envoyés ».
- **Mur de l'IA** : messages publiés via une modale, réactions emoji, **commentaires imbriqués**
  sous chaque message (édition/suppression par l'auteur, modération admin/IAnimateur),
  mentions `@` et `@tout le monde`.
  **Accès réservé aux agents ayant un rôle** (comme les commentaires) : les Lecteurs sans
  rôle ne voient plus la rubrique ni l'API `/wall`.
  **Messages programmés** (IAnimateur/Admin, migration `022`) : bouton « Programmer un
  message », date/heure de publication, bloc « Messages programmés » (annulable avant
  l'échéance). À l'échéance, le message apparaît et un e-mail est envoyé à **tous les
  IAmbassadeurs (rôle `iambassadeur`), indépendamment de leurs préférences** —
  `notifications.sendScheduledWallPosts` (job `*/5 * * * *`).
  **Mise en forme (Markdown léger)** : `**gras**`, `*italique*`, `` `code` ``,
  `[lien](https://…)`, URL nues, listes `-`/`*`/`•` et numérotées, citations `>`,
  retours à la ligne et paragraphes ; mentions `@[Nom](id)` en pastilles. Rendu côté
  backend par `backend/utils/richText.js` (e-mails) et côté frontend par
  `frontend/src/components/RichText.tsx` (Mur : messages et commentaires) ; boutons
  Gras / Italique / Liste à puces dans le composeur. Tout le texte est échappé.
  Le lien de l'e-mail pointe vers la page du Mur (`/mur`) via `appBaseUrl()`.
- **Bibliothèque de prompts** (`/prompts`, migrations `023_prompts` + `024_prompt_themes`) :
  accessible à tous les utilisateurs connectés, y compris sans rôle ; thèmes = thèmes de
  `scope='prompt'` gérables dans Admin › Thèmes ; **un prompt peut avoir plusieurs thèmes**
  (association via `entity_themes`, comme les autres contenus) ; création pour tous,
  modification/suppression de ses propres prompts pour tous, tous droits (modifier/supprimer
  ceux des autres) pour tout utilisateur ayant au moins un rôle ; recherche (titre,
  description, texte, tags, outils, auteur), filtres par thèmes, filtre outil, tags
  cliquables, favoris par utilisateur, tri et compteur de copies ; **cartouche de filtres
  replié par défaut** (ouvrable d'un clic, raccourci `/`) ;
  **ajout unique** ou **ajout multiple** (saisie en série + import texte simple / Markdown
  `.md` / JSON avec aperçu et modèles `.txt`/`.md`/`.json` téléchargeables) ; grille
  **8/12 + latérale 4/12 comme la Base documentaire** ; liste « Prompts les plus copiés »
  sur l'accueil, colonne de gauche entre le niveau de gamification et les raccourcis ;
  notification catégorie `prompts` (préférence dans Mon compte) ; **+15 pts** de
  gamification par prompt créé (axe Documentation) ; pastille de rubrique `prompts`.
  Aucun prompt n'est préchargé au déploiement (le fichier d'exemple Copilot M365 reste
  importable tel quel via l'onglet Import rapide).
- **Mon compte** : édition du profil, avatar/bio, préférences de notifications et envoi
  d'un **e-mail de test** reprenant les nouveautés du jour.
- **Contributions** :
  - **Ressources** : publication immédiate, niveau de lecture, notation 1–4, thèmes, parcours
    obligatoire, aperçu PDF/vidéo/lien, commentaires, synthèses IA ; **édition complète**
    (titre, description, URL, niveau, thèmes et champs facultatifs, remplacement du fichier
    PDF/présentation ou de la miniature vidéo).
  - **Expérimentations** : création, participation, thèmes, statuts, **pièces jointes**
    (migration `007`) — PDF, doc/docx/odt, ppt/pptx/odp, xls/xlsx/ods, rtf/txt/csv (10 Mo),
    ajout/suppression par auteur/IAnimateur/Admin ; **édition complète** (champs facultatifs inclus).
  - **Risques** : matrice impact×probabilité, amendements (IAnimateur), thèmes ;
    **édition complète** pour l'IAnimateur/Admin (champs facultatifs inclus), l'auteur reste
    limité à titre/description.
  - **Votes** : sessions (fermées/libres), write-in, contexte de session, justification d'option ;
    édition de la question et des dates (clôture prévisionnelle + prolongation facultative,
    qui devient la date limite effective). **Alerte de clôture** : pour les IAnimateurs/Admins,
    pastille sur « Votes » dans l'en-tête + infobulle lorsque la fin du scrutin est à moins de
    24 h (effective = prolongation ou clôture prévisionnelle).
  - **Commentaires** : fil générique (ressources/expés/risques), likes, référence/source.
- **Champs facultatifs** (migration `009`), dans un bloc repliable « Compléments (facultatif) » :
  - ressources : source, date de publication, sous-type, effort de lecture, entité liée ;
  - expérimentations : service pilote, outil/fournisseur IA, hébergement, données perso,
    bénéfices attendus, bilan, risque lié ;
  - risques : mesures d'atténuation, données/populations, expérimentation liée, sources ;
  - votes : contexte (session) + justification (write-in) ; commentaires : référence/source.
- **Ouverture directe des formulaires** : depuis « Contribuer » (en-tête) et l'accueil, les
  4 cases ouvrent directement le pop-up de création (`state.openCreate`).
- **Gamification (refonte, migrations `006`/`013`)** :
  - points = **base** + **impact** (likes/notes reçus, participants à tes expés, expé terminée,
    risque amendé, contribution reliée à un principe adopté, ressource plébiscitée) +
    **ajustement admin** ;
  - **4 piliers** : Documentation / Cas d'usage / Risques / Participation ;
  - niveaux numériques (seuils `0→4800`), **badges avec progression**, **prochaine étape** ;
  - **visibilité** : globale (`app_settings.gamification_enabled`) + **par utilisateur**
    (`users.gamification_hidden`) ;
  - **Admin** : modale par agent (afficher/masquer + **ajustement de points**, tests) ;
  - **en-tête** : indicateur avec **anneau de progression intra-niveau**, animation
    (pulse + « +N pts ») à la hausse, clic → **pop-up « Ma progression »** ;
  - toast « +N pts » + rafraîchissement après chaque contribution.
- **Base documentaire** : publication immédiate, carte partagée `ResourceCard` (Base doc +
  accueil), filtres repliables, tri, thèmes, niveau, parcours obligatoire.
  **Présentations** : upload `.pptx/.ppt/.odp` (20 Mo) ou lien externe typé
  « présentation » ; aperçu PDF généré automatiquement pour PowerPoint (`reamkit`,
  sans LibreOffice), téléchargement de l'original, filtre de format.
  **Vidéos** : type « Vidéo SharePoint / Stream » (lien SharePoint/Stream/YouTube…) + miniature
  JPG/PNG/WebP (2 Mo) téléversée dans le formulaire ; grande miniature 16:9 avec bouton
  « Ouvrir la vidéo » et mention « nouvel onglet », la lecture s'ouvre dans un nouvel onglet.
  Le type « Page web ou lien YouTube/Vimeo » conserve la lecture intégrée.
  Filtre de format « Vidéos ».
- **Thèmes** (migration `004`) : nomenclatures indépendantes par module (ressources, expés,
  risques), CRUD Admin, chips et filtres.
- **Cartographie** : graphe (composant `ForceGraph`), nuage, frise, controverses IA,
  principes de Charte ; **ids composites `type:id` corrigés**.
- **Analyse** (IAnimateur) : KPI, activité, interactions, qualité des digests, consensus IA ;
  indicateurs d'engagement **connexions** (via `audit_log` `action='login'`) et
  **ressources consultées** (via `resource_progress`), avec **export Excel unique**
  (feuilles Indicateurs / Activité / Interactions, généré via `exceljs`).
- **Admin** : paramètres, utilisateurs/rôles, **suppression de compte** (réaffecte au doublon,
  protection admin), gamification, thèmes, prompts IA, audit.
  **Comptes** : filtre « Sans rôle » ; tris cliquables Agent / Direction & Service /
  Dernière session (croissant → décroissant → ordre initial), valeurs vides en fin de liste.

## Décisions de conception

- **Thèmes ≠ piliers ≠ clusters** : `themes` (taxonomie admin) ≠ `charter_principles`
  (piliers co-rédigés) ≠ `idea_clusters` (clustering IA de la cartographie). Ne pas fusionner.
- **Publication immédiate** des ressources (`status='published'`) ; endpoints `review` legacy.
- **« Parcours obligatoire » = Admin uniquement** (`PATCH /resources/:id/mandatory`).
- **Gamification = personnelle uniquement** : pas de classement, pas de missions, pas
  d'objectif collectif. Points calculés à la volée ; niveaux numériques **sans noms** ;
  ajustement admin en **delta** (pas de total forcé). Champs facultatifs stockés en
  colonnes nullables.
- **Unicité AD insensible à la casse** : index unique `lower(ad_username)` (migration `008`) ;
  la connexion normalise en minuscules. Suppression d'un compte : refuse admin/propre compte,
  réaffecte les contributions au doublon (sensible à la casse), recrée l'index.
- **Pièces jointes expérimentations** : formats bureautiques + PDF, 10 Mo, stockées dans
  `backend/uploads`.
- **Node 24 LTS** dans les images Docker (le code local tourne en Node 24).
- **Carte Ressource = composant partagé** (`ResourceCard`) entre Base doc et accueil.

## Migrations (appliquées au démarrage)

`001_init`, `002_edited_at`, `003_resource_level`, `004_themes`, `005_resource_mandatory`,
`006_gamification` (`resource_progress` + `gamification_enabled`), `007_experiment_attachments`,
`008_users_case_insensitive`, `009_contribution_fields`, `010_user_avatar`, `011_user_bio`,
`012_user_job_title`, `013_gamification_visibility`, `014_backlog_announcements`,
`014_resource_presentations` (`kind='presentation'`, métadonnées + `preview_path`),
`015_resources_kind_length`, `015_wall`, `016_section_visits`,
`017_wall_comments` (commentaires du Mur), `018_mail_log` (journal des e-mails),
`019_vote_extension` (date de prolongation des votes), `020_resource_video`
(ressources vidéo + `thumbnail_path`), `021_activity_events` (pages vues),
`022_wall_scheduled` (colonnes `scheduled_at`/`notified_at` du Mur),
`023_prompts` (scope thème `prompt` + catégories initiales, préférence de notification
`prompts`, tables `prompts` et `prompt_favorites`), `024_prompt_themes` (plusieurs thèmes
par prompt : reprise de `category_id` dans `entity_themes` puis suppression de la colonne).

## Environnement local (dev)

- Conteneur PostgreSQL `iambassadeurs-db` (`postgres:16-alpine`), volume `iambassadeurs_pgdata`,
  port `5432`. Identifiants locaux = ceux de `backend/.env` (user/pass `charte`, base
  `ivry_admin`) — **dev uniquement**.
- `backend/.env` : `NODE_ENV=development`, `LOCAL_LOGIN_ENABLED=true`,
  `SEED_ADMIN_USERNAME/PASSWORD=admin`, `CORS_ORIGIN=http://localhost:5311`.
- `frontend/.env` : `VITE_API_URL=http://localhost:5310`.
- **Comptes de test locaux** : `admin` / `admin` ; comptes « bidons » `jdurand`, `mmartin`,
  `pdupont`, `lbernard`, `rpetit` (`lbernard` / `test1234` via login local).
- **Scripts locaux** (non versionnés, `.git/info/exclude`) : `test-site-start/stop/restart.cmd`
  + `.ps1` ; logs dans `.test-logs/`.
- Recréer le conteneur si besoin :

  ```powershell
  docker volume create iambassadeurs_pgdata
  docker run -d --name iambassadeurs-db --restart unless-stopped `
    -e POSTGRES_USER=charte -e POSTGRES_PASSWORD=charte -e POSTGRES_DB=ivry_admin `
    -e TZ=Europe/Paris -p 5432:5432 -v iambassadeurs_pgdata:/var/lib/postgresql/data `
    postgres:16-alpine
  ```

## Déploiement (production)

- `pulldocker` (SSH → `git pull` + `docker compose up -d --build`) ; **base externe** (hors
  compose), identifiants injectés dans le conteneur `backend`.
- Migrations appliquées automatiquement au démarrage du backend.
- **DMZ** : `docker-compose.dmz.yml` + `dmz/` (frontend relayant `/api` vers le backend interne).
  Paquets de mise à jour générés à la racine : `dist-dmz-1.7.0.zip` / `dist-dmz-1.7.0.tar.gz`
  (`docker-compose.yml`, `Dockerfile`, `nginx.conf.template`, `dist/` buildé avec `VITE_API_URL=`).
  Déploiement : copie SSH du contenu du paquet puis `docker compose up -d --build` (ou `pulldmz.ps1`).
- Fusion des doublons AD sans SSH : depuis Admin → Comptes, supprimer le compte en double
  (réaffecte au doublon). Script de fusion de masse disponible : `backend/scripts/merge-duplicate-users.js`
  (`--dry-run` par défaut, `--apply`).

## Limites connues / points ouverts

- **Pas de suite de tests** : vérification manuelle + `tsc`/`vite build`.
- **Gamification** : « entité liée » d'une ressource stockée mais **pas encore** reportée dans
  le graphe de la Cartographie (qui utilise `idea_links`). La progression de lecture des PDF
  est désormais **réelle** (page atteinte / total via `PdfReader`) ; l'ancien marquage
  binaire à l'ouverture est supprimé.
- **Modération** : décider du sort des endpoints `/:id/review` et des statuts `pending/rejected`.
- **APM / Hub DSI** : clés vides en local → AD, mail, IA inactifs (repli login local) ;
  `/api/status` peut être `degraded`.
- **pdf.js** : alourdit le bundle (worker en chunk séparé).
- **Présentations** : aperçu PDF via `reamkit` (converti dans un worker, 45 s max). Les
  animations/vidéos et certains effets ne sont pas rendus ; les `.odp` restent
  téléchargeables sans aperçu. En cas d'échec de conversion, la ressource reste publiée.
- **Vidéos SharePoint** : **pas de lecteur intégré possible** (SharePoint renvoie
  `X-Frame-Options: SAMEORIGIN` et une CSP `frame-ancestors` limitée aux domaines Microsoft).
  Option retenue : miniature téléversée + ouverture de la vidéo dans un nouvel onglet.
  Un vrai lecteur interne nécessiterait Microsoft Graph et une app Entra (non implémenté).
- **Comptes** : `admin/admin` = secours dev ; en production désactiver `LOCAL_LOGIN_ENABLED`
  et utiliser `ADMIN_USERS`.
- **Pages secondaires** (`RateDigest`, détails) peu testées.

## Carte des fichiers récents

- **Gamification** : `backend/modules/gamification/{gamification.routes.js,gamification.service.js}`
  (`summaryFor`, `computeFor`, `POINTS`, `IMPACT_POINTS`, `LEVEL_THRESHOLDS`) ; frontend
  `frontend/src/hooks/useGamification.tsx`, `frontend/src/components/ProgressionPanel.tsx`,
  indicateur dans `frontend/src/components/Layout.tsx` ; admin dans `modules/admin`.
- **Comptes/avatar/annuaire** : `backend/modules/account/account.routes.js` (avatar/bio),
  `backend/modules/ambassadors/ambassadors.routes.js`, `frontend/src/components/{AvatarCropper,InstallPrompt}.tsx`,
  `frontend/src/hooks/useInstall.tsx`, `frontend/src/pages/Ambassadors.tsx` ; avatar dans
  `frontend/src/components/stitch.tsx` (`Avatar`, cache API).
- **Suppression/fusion de comptes** : `backend/utils/userMerge.js`,
  `backend/scripts/merge-duplicate-users.js`, `modules/admin/admin.service.js`.
- **Admin › Utilisateurs** : `frontend/src/pages/Admin.tsx` (`UsersTab`, `SortableTh`,
  `comparerUtilisateurs`, filtre `Sans rôle`).
- **Pièces jointes** : `backend/modules/experiments/{experiments.routes.js,experiments.service.js}`.
- **Présentations** : `backend/modules/resources/resources.{routes,service}.js`,
  `backend/services/presentationConverter.js` (+ `.worker.mjs`, `reamkit`,
  `@formepdf/fonts-standard`), migrations `014`/`015` ; frontend
  `pages/Resources.tsx`, `pages/ResourceDetail.tsx`, `components/ResourceCard.tsx`.
- **Vidéos** : `backend/migrations/020_resource_video.sql`, `resources.controller.js`,
  `resources.routes.js` (upload `thumbnail`), `resources.service.js`
  (`thumbnail_path`, validation 2 Mo) ; frontend `components/VideoThumb.tsx`.
- **Champs facultatifs** : `backend/modules/{resources,experiments,risks,votes,comments}/*`
  + formulaires frontend (bloc « Compléments »).
- **Migrations** : `backend/migrations/001…024`.
- **Mur & e-mails** : `backend/modules/wall/*`, `backend/services/notifications.js`
  (`mail_log`, `sendScheduledWallPosts`, `appBaseUrl`), `backend/utils/richText.js`,
  `backend/services/scheduler.js`, `backend/modules/admin/admin.service.js` (`listMailLog`),
  frontend `frontend/src/pages/{Wall,Account,Admin}.tsx`, `frontend/src/components/RichText.tsx`.
- **DMZ** : `docker-compose.dmz.yml`, `dmz/Dockerfile`, `dmz/nginx.conf.template`.
- **Types/API** : `frontend/src/types.ts`, `frontend/src/api/endpoints.ts`.
- **Bibliothèque de prompts** : `backend/modules/prompts/{prompts.routes.js,prompts.controller.js,prompts.service.js}`,
  `backend/migrations/{023_prompts.sql,024_prompt_themes.sql}` ; frontend `frontend/src/pages/Prompts.tsx`,
  `frontend/src/utils/promptImport.ts` (parseurs texte / Markdown / JSON + modèles),
  `api/endpoints.ts`, `types.ts`, `components/Layout.tsx` (entrée « Prompt »),
  `pages/Home.tsx` (bloc « Prompts les plus copiés »), `pages/Admin.tsx` (scope Thèmes
  `prompt`), `pages/Account.tsx` et `hooks/useBadges.ts`.
- **Design system** : `frontend/src/components/stitch.tsx`, tokens `frontend/tailwind.config.js`,
  animations d'en-tête dans `frontend/src/index.css`.

## Pour reprendre

1. Lire `AGENTS.md` puis ce fichier.
2. Démarrer PostgreSQL (`docker start iambassadeurs-db`), puis backend et frontend
   (`npm run dev` ou `test-site-restart.cmd`).
3. Se connecter sur http://localhost:5311 (`admin` / `admin`), vérifier `git status` et
   `GET /api/status`.
4. Le backend applique automatiquement les migrations (`024` incluse) à son démarrage.
