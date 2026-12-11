-- 021_activity_events.sql — journal léger des visites de pages (indicateurs d'engagement).

CREATE TABLE IF NOT EXISTS charte_ia.activity_events (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES charte_ia.users(id) ON DELETE CASCADE,
  event_type  VARCHAR(20) NOT NULL,   -- 'page_view'
  section     VARCHAR(40),            -- rubrique (home, ressources, votes, …)
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_events_user ON charte_ia.activity_events(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_activity_events_section ON charte_ia.activity_events(section, created_at);
