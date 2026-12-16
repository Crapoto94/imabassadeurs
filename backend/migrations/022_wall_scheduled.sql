-- 022_wall_scheduled.sql — Programmation de messages sur le Mur (réservée aux IAnimateurs/Admins).
-- Un message programmé reste masqué jusqu'à scheduled_at ; à l'échéance, un e-mail de
-- notification part vers tous les IAmbassadeurs (rôle iambassadeur), indépendamment de
-- leurs préférences de notification, puis le message devient visible sur le Mur.

ALTER TABLE charte_ia.wall_posts ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ;
ALTER TABLE charte_ia.wall_posts ADD COLUMN IF NOT EXISTS notified_at  TIMESTAMPTZ;

-- Job de publication : messages arrivés à échéance et non encore notifiés.
CREATE INDEX IF NOT EXISTS idx_wall_posts_scheduled
  ON charte_ia.wall_posts (scheduled_at)
  WHERE scheduled_at IS NOT NULL AND notified_at IS NULL AND deleted_at IS NULL;
