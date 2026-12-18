-- 023_prompts.sql — Bibliothèque de prompts partagée.
-- Catégories gérables dans Admin › Thèmes (scope 'prompt'), préférence de notification
-- dédiée et tables des prompts + favoris par utilisateur.

-- Les thèmes et associations polymorphes acceptent le scope/type « prompt ».
ALTER TABLE charte_ia.themes DROP CONSTRAINT IF EXISTS themes_scope_check;
ALTER TABLE charte_ia.themes ADD CONSTRAINT themes_scope_check
  CHECK (scope IN ('resource','experiment','risk','prompt'));

ALTER TABLE charte_ia.entity_themes DROP CONSTRAINT IF EXISTS entity_themes_entity_type_check;
ALTER TABLE charte_ia.entity_themes ADD CONSTRAINT entity_themes_entity_type_check
  CHECK (entity_type IN ('resource','experiment','risk','prompt'));

-- Préférence de notification pour les nouveaux prompts.
ALTER TABLE charte_ia.notification_preferences DROP CONSTRAINT IF EXISTS notification_preferences_category_check;
ALTER TABLE charte_ia.notification_preferences ADD CONSTRAINT notification_preferences_category_check
  CHECK (category IN ('app','comment_replies','resources','risks','my_experiments','other_experiments','prompts'));

-- Prompts partagés (texte du prompt, catégorie issue des thèmes de scope 'prompt').
CREATE TABLE IF NOT EXISTS charte_ia.prompts (
  id           SERIAL PRIMARY KEY,
  title        VARCHAR(160) NOT NULL,
  description  TEXT NOT NULL DEFAULT '',
  prompt       TEXT NOT NULL,
  category_id  INTEGER REFERENCES charte_ia.themes(id) ON DELETE SET NULL,
  tags         TEXT[] NOT NULL DEFAULT '{}',
  tools        TEXT[] NOT NULL DEFAULT '{}',
  created_by   INTEGER NOT NULL REFERENCES charte_ia.users(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  edited_at    TIMESTAMPTZ,
  copies       INTEGER NOT NULL DEFAULT 0 CHECK (copies >= 0)
);
CREATE INDEX IF NOT EXISTS idx_prompts_created_at ON charte_ia.prompts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_prompts_copies ON charte_ia.prompts(copies DESC);
CREATE INDEX IF NOT EXISTS idx_prompts_category ON charte_ia.prompts(category_id);

CREATE TABLE IF NOT EXISTS charte_ia.prompt_favorites (
  prompt_id  INTEGER NOT NULL REFERENCES charte_ia.prompts(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES charte_ia.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (prompt_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_prompt_favorites_user ON charte_ia.prompt_favorites(user_id);

-- Catégories initiales de la bibliothèque de prompts (gérables dans Admin › Thèmes).
INSERT INTO charte_ia.themes (scope, slug, label, group_label, group_position, position) VALUES
  ('prompt', 'redaction',     'Rédaction',     NULL, 0, 1),
  ('prompt', 'synthese',      'Synthèse',      NULL, 0, 2),
  ('prompt', 'analyse',       'Analyse',       NULL, 0, 3),
  ('prompt', 'idees',         'Idées',         NULL, 0, 4),
  ('prompt', 'communication', 'Communication', NULL, 0, 5),
  ('prompt', 'traduction',    'Traduction',    NULL, 0, 6),
  ('prompt', 'visuel',        'Visuel',        NULL, 0, 7),
  ('prompt', 'autre',         'Autre',         NULL, 0, 8)
ON CONFLICT (slug) DO NOTHING;
