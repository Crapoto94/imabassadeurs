const { db, SCHEMA } = require('../../pg_db');

const SECTIONS = [
  'home', 'ressources', 'experimentations', 'risques', 'votes', 'mur', 'prompts',
  'iambassadeurs', 'cartographie', 'analyse', 'admin', 'compte',
];

const SESSION_GAP_MS = 30 * 60 * 1000; // 30 min sans activité = nouvelle session

// Enregistre une visite de page (appel silencieux depuis le frontend).
async function recordPageView(user, section) {
  const s = SECTIONS.includes(section) ? section : 'autre';
  await db.run(
    `INSERT INTO ${SCHEMA}.activity_events (user_id, event_type, section) VALUES ($1, 'page_view', $2)`,
    [user.id, s]
  );
  return { recorded: true, section: s };
}

// Pages vues par rubrique (cumul).
async function pageViews() {
  return db.all(
    `SELECT section, count(*)::int AS views, count(DISTINCT user_id)::int AS visitors
       FROM ${SCHEMA}.activity_events
      WHERE event_type = 'page_view'
      GROUP BY section ORDER BY views DESC`
  );
}

// Sessions : suites de pages vues d'un même utilisateur espacées de moins de 30 min.
async function sessionMetrics() {
  const rows = await db.all(
    `SELECT user_id, created_at FROM ${SCHEMA}.activity_events
      WHERE event_type = 'page_view'
      ORDER BY user_id, created_at`
  );
  const sessions = [];
  let cur = null;
  for (const r of rows) {
    const t = new Date(r.created_at).getTime();
    if (!cur || r.user_id !== cur.user_id || t - cur.last > SESSION_GAP_MS) {
      if (cur) sessions.push({ user_id: cur.user_id, started: cur.first, ended: cur.last, duration_ms: cur.last - cur.first });
      cur = { user_id: r.user_id, first: t, last: t };
    } else {
      cur.last = t;
    }
  }
  if (cur) sessions.push({ user_id: cur.user_id, started: cur.first, ended: cur.last, duration_ms: cur.last - cur.first });

  const total = sessions.reduce((s, x) => s + x.duration_ms, 0);
  return {
    sessions: sessions.length,
    active_users: new Set(sessions.map((s) => s.user_id)).size,
    avg_duration_sec: sessions.length ? Math.round(total / sessions.length / 1000) : 0,
  };
}

module.exports = { recordPageView, pageViews, sessionMetrics, SECTIONS };
