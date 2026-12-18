-- 024_prompt_themes.sql — Plusieurs thèmes par prompt.
-- Les prompts utilisent désormais la table polymorphe entity_themes (comme les ressources,
-- expérimentations et risques) : un prompt peut être associé à plusieurs thèmes du scope 'prompt'.
-- Reprise de l'éventuelle catégorie unique existante puis suppression de l'ancienne colonne.

INSERT INTO charte_ia.entity_themes (entity_type, entity_id, theme_id)
SELECT 'prompt', p.id, p.category_id
  FROM charte_ia.prompts p
 WHERE p.category_id IS NOT NULL
ON CONFLICT DO NOTHING;

ALTER TABLE charte_ia.prompts DROP COLUMN IF EXISTS category_id;
