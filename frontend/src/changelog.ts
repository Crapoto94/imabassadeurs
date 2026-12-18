/**
 * Journal des versions (« Nouveautés »). Source unique affichée dans l'application.
 *
 * Convention :
 *   - x (mineure) : nouvelle fonctionnalité ou module  → 1.x.0
 *   - y (correctif) : correction ou amélioration sans nouveau module → 1.x.y
 * Pour publier : ajouter une entrée EN TÊTE de VERSIONS, puis aligner `version` dans
 * frontend/package.json et backend/package.json. VERSION se déduit de la première entrée.
 */

export type Release = { version: string; date: string; type: 'minor' | 'patch'; title: string; items: string[] };

export const VERSIONS: Release[] = [
  {
    version: '1.7.0', date: '2026-12-18', type: 'minor', title: 'Bibliothèque de prompts partagée',
    items: [
      "Nouvelle rubrique « Prompt » : recherchez, copiez et partagez les prompts utiles du réseau ; elle est accessible à tous les utilisateurs, y compris sans rôle.",
      "Filtres repliables par thème, outil ou tag, favoris, tri, compteur de copies et liste des prompts les plus copiés sur la page d'accueil.",
      "Ajout d'un prompt ou de plusieurs à la fois : saisie en série ou import de fichiers Texte, Markdown (.md) ou JSON, avec aperçu et modèles téléchargeables.",
      "Un prompt peut avoir plusieurs thèmes, gérables dans Admin › Thèmes ; notification des nouveaux prompts et +15 points de gamification par prompt partagé.",
    ],
  },
  {
    version: '1.6.1', date: '2026-12-16', type: 'patch', title: 'Mise en forme des messages programmés et lien vers le Mur',
    items: [
      "L'e-mail des messages programmés reprend la mise en forme du message : gras, italique, listes à puces ou numérotées, citations, liens, retours à la ligne et paragraphes.",
      "Le lien « Ouvrir le Mur de l'IA » pointe vers la page du Mur (/mur) ; les composeurs du Mur proposent les boutons Gras, Italique et Liste à puces.",
    ],
  },
  {
    version: '1.6.0', date: '2026-12-16', type: 'minor', title: 'Messages programmés sur le Mur et accès réservé',
    items: [
      "Le Mur de l'IA est désormais réservé aux agents ayant un rôle (IAmbassadeur, IA.Éclaireur, IAnimateur, Admin), comme les fils de commentaires.",
      "IAnimateurs et administrateurs : programmez l'apparition d'un message sur le Mur à une date donnée ; à l'échéance, un e-mail de notification est envoyé à tous les IAmbassadeurs, quel que soit leur réglage de notification.",
    ],
  },
  {
    version: '1.5.0', date: '2026-12-11', type: 'minor', title: 'Indicateurs d\'engagement et lecture PDF suivie',
    items: [
      "Analyse : nouveaux indicateurs d'engagement — utilisateurs actifs sur 24 h / 7 j / 30 j, participation aux votes et répartition des interactions par module.",
      "Suivi passif de la navigation : pages vues par rubrique, nombre de sessions et durée moyenne de session (aucune gêne pour l'utilisateur).",
      "Base documentaire : lecteur PDF intégré (pdf.js) avec progression de lecture réelle (page atteinte / total), rendu fluide et bouton « Marquer comme lu » conservé.",
      "Export Excel enrichi : indicateurs d'engagement et feuille « Navigation ».",
    ],
  },
  {
    version: '1.4.0', date: '2026-12-08', type: 'minor', title: 'Vidéos, votes prolongeables et export des statistiques',
    items: [
      "Base documentaire : ajoutez des vidéos SharePoint/Stream avec une miniature ; elles s'ouvrent dans un nouvel onglet, sans lecteur intégré.",
      "Votes : une date de prolongation peut être ajoutée à un scrutin ; les IAnimateurs et administrateurs sont prévenus 24 h avant la clôture.",
      "Édition complète des ressources, expérimentations et risques, y compris les champs facultatifs ; les champs obligatoires sont signalés par une astérisque.",
      "Analyse : indicateurs d'engagement (connexions, ressources consultées) et export de toutes les données dans un seul fichier Excel.",
    ],
  },
  {
    version: '1.3.1', date: '2026-11-19', type: 'patch', title: 'Notifications des nouvelles ressources',
    items: [
      "Recevez une notification (selon vos préférences) lorsqu'une nouvelle ressource est publiée dans la base documentaire.",
      "Le module Ressources respecte désormais les fréquences « à chaque nouveauté », « résumé quotidien/hebdomadaire » et « jamais ».",
    ],
  },
  {
    version: '1.3.0', date: '2026-11-18', type: 'minor', title: 'Présentations et tri des comptes',
    items: [
      "Base documentaire : déposez une présentation PowerPoint (.pptx/.ppt) ou un lien de présentation ; un aperçu PDF est généré automatiquement et l'original reste téléchargeable.",
      "Les présentations ODP sont acceptées et téléchargeables ; les formats PowerPoint bénéficient de l'aperçu et de la synthèse IA.",
      "Admin › Utilisateurs : filtre « Sans rôle » et tri des colonnes Agent, Direction & Service et Dernière session (croissant, décroissant, puis ordre initial).",
    ],
  },
  {
    version: '1.2.0', date: '2026-11-12', type: 'minor', title: 'Citer quelqu\'un avec @',
    items: [
      "Dans le Mur et dans les commentaires, tapez @ puis un nom pour citer un collègue : il est prévenu.",
      "Les administrateurs et IAnimateurs peuvent écrire @tout le monde pour prévenir tous les utilisateurs.",
    ],
  },
  {
    version: '1.1.0', date: '2026-11-12', type: 'minor', title: 'Pastilles de nouveautés dans le menu',
    items: [
      "Chaque rubrique du menu affiche une pastille avec le nombre de nouveautés depuis votre dernière visite (messages du Mur, ressources, expérimentations, risques, votes).",
      "Les administrateurs voient sur Admin le nombre de demandes du backlog en attente.",
    ],
  },

  {
    version: '1.0.0', date: '2026-11-12', type: 'minor', title: 'Première version',
    items: [
      "Base documentaire, expérimentations, risques, votes et cartographie de la Charte éthique de l'IA.",
      "Connexion avec le compte de la Ville ; rôles IAmbassadeur, IA.Éclaireur, IAnimateur et administrateur.",
      "Annuaire des IAmbassadeurs, gamification et application installable sur mobile.",
      "Le Mur de l'IA : un espace d'échange libre, avec citations et réactions par smileys.",
      "Nouveautés : numéro de version, journal des versions, signalement de bugs et idées d'évolution.",
      "Annonces : bandeau ou fenêtre d'information à l'ouverture, que chacun peut masquer.",
      "Cartographie et Analyse réservées aux administrateurs et aux IAnimateurs.",
    ],
  },
];

/** Version courante : celle de l'entrée la plus récente. */
export const VERSION = VERSIONS[0].version;
