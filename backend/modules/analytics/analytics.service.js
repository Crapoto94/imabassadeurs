const { db, SCHEMA } = require('../../pg_db');
const mapping = require('../mapping/mapping.service');
const ExcelJS = require('exceljs');
const activity = require('../activity/activity.service');

function periodClause(alias, from, to, params) {
  const clauses = [];
  if (from) { params.push(from); clauses.push(`${alias} >= $${params.length}`); }
  if (to) { params.push(to); clauses.push(`${alias} <= $${params.length}`); }
  return clauses;
}

// Contributions par utilisateur sur une période.
async function activityByUser(query) {
  const params = [];
  const from = query.from; const to = query.to;
  const c = (alias) => periodClause(alias, from, to, params);
  const and = (clauses) => (clauses.length ? 'AND ' + clauses.join(' AND ') : '');
  // Les alias de colonnes ne peuvent pas être utilisés dans une expression d'ORDER BY :
  // on enveloppe le calcul d'activité dans une sous-requête.
  return db.all(`
    SELECT * FROM (
      SELECT u.id, u.display_name, u.direction, u.service,
        (SELECT count(*)::int FROM ${SCHEMA}.resources r WHERE r.proposed_by=u.id ${and(c('r.created_at'))}) AS resources,
        (SELECT count(*)::int FROM ${SCHEMA}.comments cm WHERE cm.author_id=u.id ${and(c('cm.created_at'))}) AS comments,
        (SELECT count(*)::int FROM ${SCHEMA}.risks rk WHERE rk.proposed_by=u.id ${and(c('rk.created_at'))}) AS risks,
        (SELECT count(*)::int FROM ${SCHEMA}.experiments e WHERE e.created_by=u.id ${and(c('e.created_at'))}) AS experiments,
        (SELECT count(*)::int FROM ${SCHEMA}.vote_responses v WHERE v.user_id=u.id ${and(c('v.created_at'))}) AS votes,
        (SELECT count(*)::int FROM ${SCHEMA}.audit_log al WHERE al.user_id=u.id AND al.action='login' ${and(c('al.created_at'))}) AS connections,
        (SELECT count(*)::int FROM ${SCHEMA}.resource_progress rp WHERE rp.user_id=u.id AND rp.progress_pct >= 100 ${and(c('rp.updated_at'))}) AS consulted
      FROM ${SCHEMA}.users u
    ) t
    ORDER BY (t.resources + t.comments + t.risks + t.experiments + t.votes) DESC
    LIMIT 100`, params);
}

// Qui répond à qui (réseau d'échange).
async function interactions(query) {
  const params = [];
  const clauses = periodClause('c.created_at', query.from, query.to, params);
  if (clauses.length) clauses.unshift('c.parent_id IS NOT NULL');
  const where = clauses.length ? 'WHERE ' + clauses.join(' AND ') : 'WHERE c.parent_id IS NOT NULL';
  return db.all(`
    SELECT parent_u.display_name AS "from", author_u.display_name AS "to", count(*)::int AS replies
      FROM ${SCHEMA}.comments c
      JOIN ${SCHEMA}.comments parent ON parent.id = c.parent_id
      JOIN ${SCHEMA}.users parent_u ON parent_u.id = parent.author_id
      JOIN ${SCHEMA}.users author_u ON author_u.id = c.author_id
      ${where}
      GROUP BY parent_u.display_name, author_u.display_name
      ORDER BY replies DESC LIMIT 100`, params);
}

async function kpis() {
  const totals = await db.get(`
    SELECT
      (SELECT count(*)::int FROM ${SCHEMA}.users) AS users_total,
      (SELECT count(*)::int FROM ${SCHEMA}.resources WHERE status='published') AS resources,
      (SELECT count(*)::int FROM ${SCHEMA}.comments) AS comments,
      (SELECT count(*)::int FROM ${SCHEMA}.risks) AS risks,
      (SELECT count(*)::int FROM ${SCHEMA}.experiments) AS experiments,
      (SELECT count(*)::int FROM ${SCHEMA}.vote_sessions) AS vote_sessions,
      (SELECT count(*)::int FROM ${SCHEMA}.audit_log WHERE action='login') AS connections,
      (SELECT count(*)::int FROM ${SCHEMA}.resource_progress WHERE progress_pct >= 100) AS resources_consulted,
      (SELECT count(DISTINCT id)::int FROM ${SCHEMA}.users WHERE last_login_at >= now() - interval '1 day') AS dau,
      (SELECT count(DISTINCT id)::int FROM ${SCHEMA}.users WHERE last_login_at >= now() - interval '7 days') AS wau,
      (SELECT count(DISTINCT id)::int FROM ${SCHEMA}.users WHERE last_login_at >= now() - interval '30 days') AS mau,
      (SELECT count(DISTINCT user_id)::int FROM ${SCHEMA}.vote_responses) AS vote_participants,
      (SELECT count(*)::int FROM ${SCHEMA}.wall_posts WHERE deleted_at IS NULL) AS wall_posts,
      (SELECT count(*)::int FROM ${SCHEMA}.wall_comments WHERE deleted_at IS NULL) AS wall_comments,
      (SELECT count(*)::int FROM ${SCHEMA}.wall_reactions) AS wall_reactions,
      (SELECT count(*)::int FROM ${SCHEMA}.comment_likes) AS comment_likes,
      (SELECT count(*)::int FROM ${SCHEMA}.resource_ratings) AS resource_ratings,
      (SELECT count(*)::int FROM ${SCHEMA}.vote_responses) AS vote_responses,
      (SELECT count(*)::int FROM ${SCHEMA}.vote_options) AS vote_options,
      (SELECT count(*)::int FROM ${SCHEMA}.experiment_participants) AS experiment_participants,
      (SELECT count(*)::int FROM ${SCHEMA}.risk_amendments) AS risk_amendments`);
  const active = await db.get(`
    SELECT count(DISTINCT uid)::int AS n FROM (
      SELECT proposed_by AS uid FROM ${SCHEMA}.resources
      UNION SELECT author_id FROM ${SCHEMA}.comments
      UNION SELECT proposed_by FROM ${SCHEMA}.risks
      UNION SELECT created_by FROM ${SCHEMA}.experiments
      UNION SELECT user_id FROM ${SCHEMA}.vote_responses
    ) t`);
  const topResources = await db.all(`
    SELECT r.id, r.title, round(avg(rr.stars)::numeric,2) AS avg_stars, count(rr.user_id)::int AS votes
      FROM ${SCHEMA}.resources r JOIN ${SCHEMA}.resource_ratings rr ON rr.resource_id=r.id
     WHERE r.status='published'
     GROUP BY r.id, r.title ORDER BY avg_stars DESC, votes DESC LIMIT 5`);
  const topRisks = await db.all(`
    SELECT id, title, importance, probability FROM ${SCHEMA}.risks
     ORDER BY (importance*probability) DESC LIMIT 5`);
  const nav = await activity.pageViews();
  const sess = await activity.sessionMetrics();
  return {
    ...totals,
    users_active: active.n,
    participation_rate: totals.users_total ? Math.round((active.n / totals.users_total) * 100) : 0,
    vote_participation_rate: totals.users_total ? Math.round((totals.vote_participants / totals.users_total) * 100) : 0,
    top_resources: topResources,
    top_risks: topRisks,
    page_views_total: nav.reduce((s, x) => s + x.views, 0),
    page_views: nav,
    sessions: sess.sessions,
    session_active_users: sess.active_users,
    avg_session_duration_sec: sess.avg_duration_sec,
  };
}

// Qualité des digests (notes 1-5 laissées via les liens des e-mails).
async function digestQuality() {
  return db.all(`
    SELECT period, count(*)::int AS digests,
           count(quality_rating)::int AS notes,
           round(avg(quality_rating)::numeric,2) AS note_moyenne
      FROM ${SCHEMA}.notification_digests GROUP BY period`);
}

async function consensus(user) {
  return mapping.analyseConsensus(user);
}

// ── Export tableur : un classeur Excel unique (3 feuilles) ──
async function exportWorkbook(query) {
  const [kpi, act, inter] = await Promise.all([kpis(), activityByUser(query), interactions(query)]);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'IAmbassadeurs';

  const s1 = wb.addWorksheet('Indicateurs');
  s1.columns = [
    { header: 'Indicateur', key: 'label', width: 32 },
    { header: 'Valeur', key: 'value', width: 16 },
  ];
  [
    ['Comptes', kpi.users_total],
    ['Agents actifs', kpi.users_active],
    ['Taux de participation (%)', kpi.participation_rate],
    ['Actifs 24 h (DAU)', kpi.dau],
    ['Actifs 7 j (WAU)', kpi.wau],
    ['Actifs 30 j (MAU)', kpi.mau],
    ['Connexions (total)', kpi.connections],
    ['Ressources consultées', kpi.resources_consulted],
    ['Votants (au moins un vote)', kpi.vote_participants],
    ['Taux de participation aux votes (%)', kpi.vote_participation_rate],
    ['Ressources publiées', kpi.resources],
    ['Commentaires', kpi.comments],
    ['Likes de commentaires', kpi.comment_likes],
    ['Notes de ressources', kpi.resource_ratings],
    ['Risques', kpi.risks],
    ['Amendements de risques', kpi.risk_amendments],
    ['Expérimentations', kpi.experiments],
    ['Participations à des expérimentations', kpi.experiment_participants],
    ['Scrutins', kpi.vote_sessions],
    ['Votes émis', kpi.vote_responses],
    ['Propositions libres', kpi.vote_options],
    ['Messages du Mur', kpi.wall_posts],
    ['Commentaires du Mur', kpi.wall_comments],
    ['Réactions du Mur', kpi.wall_reactions],
    ['Pages vues (total)', kpi.page_views_total],
    ['Sessions', kpi.sessions],
    ['Durée moyenne de session (s)', kpi.avg_session_duration_sec],
  ].forEach((r) => s1.addRow(r));
  s1.getColumn(2).alignment = { horizontal: 'right' };

  const s2 = wb.addWorksheet('Activité');
  s2.columns = [
    { header: 'Agent', key: 'display_name', width: 28 },
    { header: 'Direction', key: 'direction', width: 26 },
    { header: 'Service', key: 'service', width: 24 },
    { header: 'Connexions', key: 'connections', width: 12 },
    { header: 'Ressources consultées', key: 'consulted', width: 20 },
    { header: 'Ressources', key: 'resources', width: 12 },
    { header: 'Commentaires', key: 'comments', width: 13 },
    { header: 'Risques', key: 'risks', width: 9 },
    { header: 'Expérimentations', key: 'experiments', width: 16 },
    { header: 'Votes', key: 'votes', width: 8 },
  ];
  act.forEach((r) => s2.addRow(r));

  const s3 = wb.addWorksheet('Interactions');
  s3.columns = [
    { header: 'De', key: 'from', width: 28 },
    { header: 'Vers', key: 'to', width: 28 },
    { header: 'Réponses', key: 'replies', width: 10 },
  ];
  inter.forEach((r) => s3.addRow({ from: r.from, to: r.to, replies: r.replies }));

  const s4 = wb.addWorksheet('Navigation');
  s4.columns = [
    { header: 'Rubrique', key: 'section', width: 24 },
    { header: 'Pages vues', key: 'views', width: 14 },
    { header: 'Visiteurs', key: 'visitors', width: 12 },
  ];
  kpi.page_views.forEach((r) => s4.addRow({ section: r.section, views: r.views, visitors: r.visitors }));

  return wb.xlsx.writeBuffer();
}

module.exports = {
  activityByUser, interactions, kpis, digestQuality, consensus, exportWorkbook,
};
