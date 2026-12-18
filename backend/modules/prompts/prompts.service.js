const { db, SCHEMA } = require('../../pg_db');
const { ApiError } = require('../../utils/errors');
const { logAction } = require('../../utils/audit');
const { supprimerReferences } = require('../../utils/polymorphic');
const notifications = require('../../services/notifications');
const themesService = require('../themes/themes.service');

const MAX_TITLE = 120;
const MAX_DESCRIPTION = 2000;
const MAX_PROMPT = 20000;
const MAX_TAGS = 20;
const MAX_TOOLS = 12;
const MAX_BULK = 100;

const cleanText = (v) => String(v ?? '').replace(/\r\n?/g, '\n').trim();
const hasAnyRole = (user) => Array.isArray(user.roles) && user.roles.length > 0;

// Tous les utilisateurs ayant au moins un rôle peuvent modérer ; sinon seul l'auteur peut éditer.
const canManage = (user, createdBy) => createdBy === user.id || hasAnyRole(user);

function parseListInput(input) {
  if (Array.isArray(input)) return input;
  if (typeof input === 'string') {
    try {
      const parsed = JSON.parse(input);
      if (Array.isArray(parsed)) return parsed;
    } catch { /* liste séparée par virgules */ }
    return input.split(/[,;]/);
  }
  return [];
}

function cleanList(input, max = 30, maxLen = 60) {
  const out = [];
  const seen = new Set();
  for (const raw of parseListInput(input)) {
    const s = String(raw ?? '').trim().replace(/^#+/, '').trim();
    if (!s) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s.slice(0, maxLen));
    if (out.length >= max) break;
  }
  return out;
}

function normalizeThemeIds(input) {
  let v = input;
  if (typeof v === 'string') {
    try {
      const parsed = JSON.parse(v);
      v = Array.isArray(parsed) ? parsed : (parsed == null ? [] : [parsed]);
    } catch {
      v = v.split(/[,;]/);
    }
  }
  if (!Array.isArray(v)) return [];
  const ids = v.map((x) => parseInt(x, 10)).filter((n) => Number.isInteger(n) && n > 0);
  return [...new Set(ids)];
}

async function resolveThemes(themeInput, { fallback = false } = {}) {
  const ids = normalizeThemeIds(themeInput);
  let rows = [];
  if (ids.length) {
    rows = await db.all(
      `SELECT id, slug, label FROM ${SCHEMA}.themes
        WHERE scope='prompt' AND id = ANY($1::int[])
        ORDER BY group_position, position, id`,
      [ids]
    );
  }
  if (!rows.length && fallback) {
    const other = await db.get(
      `SELECT id, slug, label FROM ${SCHEMA}.themes
        WHERE scope='prompt' AND (lower(slug)='autre' OR lower(label)='autre')
        LIMIT 1`
    );
    if (other) rows = [other];
  }
  if (!rows.length) throw new ApiError(400, 'Au moins un thème requis');
  return rows;
}

async function validatePromptInput(data, { fallbackThemes = false } = {}) {
  const raw = data || {};
  const title = cleanText(raw.title);
  const description = cleanText(raw.description);
  const prompt = cleanText(raw.prompt);

  if (!title) throw new ApiError(400, 'Titre requis');
  if (title.length > MAX_TITLE) throw new ApiError(400, `Le titre ne doit pas dépasser ${MAX_TITLE} caractères`);
  if (!prompt) throw new ApiError(400, 'Texte du prompt requis');
  if (prompt.length > MAX_PROMPT) throw new ApiError(400, `Le prompt ne doit pas dépasser ${MAX_PROMPT} caractères`);
  if (description.length > MAX_DESCRIPTION) throw new ApiError(400, `La description ne doit pas dépasser ${MAX_DESCRIPTION} caractères`);

  const themeInput = raw.theme_ids ?? raw.themes ?? raw.category_ids ?? raw.category_id ?? raw.category_slug ?? null;
  const promptThemes = await resolveThemes(themeInput, { fallback: fallbackThemes });

  return {
    title,
    description,
    prompt,
    themes: promptThemes,
    tags: cleanList(raw.tags, MAX_TAGS),
    tools: cleanList(raw.tools, MAX_TOOLS),
  };
}

const SELECT_PROMPT = `
  SELECT p.id, p.title, p.description, p.prompt, p.tags, p.tools,
         p.created_by, p.created_at, p.edited_at, p.copies,
         u.display_name AS created_by_name,
         (extract(epoch FROM u.avatar_updated_at) * 1000)::bigint AS created_by_avatar_v,
         (f.prompt_id IS NOT NULL) AS favorite
    FROM ${SCHEMA}.prompts p
    JOIN ${SCHEMA}.users u ON u.id = p.created_by
    LEFT JOIN ${SCHEMA}.prompt_favorites f ON f.prompt_id = p.id AND f.user_id = $1`;

function mapPrompt(r, promptThemes) {
  return {
    id: r.id,
    title: r.title,
    description: r.description || '',
    prompt: r.prompt,
    themes: promptThemes,
    tags: r.tags || [],
    tools: r.tools || [],
    created_by: r.created_by,
    created_by_name: r.created_by_name,
    created_by_avatar_v: r.created_by_avatar_v != null ? Number(r.created_by_avatar_v) : null,
    created_at: r.created_at,
    edited_at: r.edited_at,
    copies: r.copies || 0,
    favorite: Boolean(r.favorite),
  };
}

async function attachThemes(rows) {
  if (!rows.length) return [];
  const themeMap = await themesService.themesForEntities('prompt', rows.map((r) => r.id));
  return rows.map((r) => mapPrompt(r, themeMap[r.id] || []));
}

async function list(user, query = {}) {
  const params = [user.id];
  let orderBy = 'p.created_at DESC, p.id ASC';
  if (query.sort === 'copies') orderBy = 'p.copies DESC, p.created_at DESC, p.id ASC';
  else if (query.sort === 'alpha') orderBy = 'lower(p.title) ASC, p.id ASC';

  let limitSql = '';
  const limit = parseInt(query.limit, 10);
  if (Number.isInteger(limit) && limit > 0) {
    params.push(Math.min(limit, 200));
    limitSql = `LIMIT $${params.length}`;
  }

  const rows = await db.all(`${SELECT_PROMPT} ORDER BY ${orderBy} ${limitSql}`, params);
  return attachThemes(rows);
}

async function getById(id, userId) {
  const row = await db.get(`${SELECT_PROMPT} WHERE p.id = $2`, [userId, id]);
  if (!row) throw new ApiError(404, 'Prompt introuvable');
  const themeMap = await themesService.themesForEntities('prompt', [id]);
  return mapPrompt(row, themeMap[id] || []);
}

async function notifyNewPrompts(user, created) {
  if (!created.length) return;
  const destinataires = await notifications.destinatairesCategorie('prompts', user.id);
  if (!destinataires.length) return;
  const message = created.length === 1
    ? `${user.display_name} a ajouté un nouveau prompt : « ${created[0].title} ».`
    : `${user.display_name} a ajouté ${created.length} prompts à la bibliothèque de prompts.`;
  await notifications.notifier(destinataires, 'prompts', 'prompt', created[0].id, message);
}

async function create(user, data) {
  const v = await validatePromptInput(data);
  const row = await db.get(
    `INSERT INTO ${SCHEMA}.prompts (title, description, prompt, tags, tools, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [v.title, v.description, v.prompt, v.tags, v.tools, user.id]
  );
  await themesService.setEntityThemes('prompt', row.id, v.themes.map((t) => t.id));
  await logAction(user.id, 'prompt_create', 'prompt', row.id, { title: v.title });
  await notifyNewPrompts(user, [{ id: row.id, title: v.title }]).catch(() => {});
  return getById(row.id, user.id);
}

async function createBulk(user, data) {
  const items = Array.isArray(data?.prompts) ? data.prompts : null;
  if (!items || !items.length) throw new ApiError(400, 'Aucun prompt à ajouter');
  if (items.length > MAX_BULK) throw new ApiError(400, `Pas plus de ${MAX_BULK} prompts à la fois`);

  // On valide toutes les fiches avant d'écrire, pour ne rien ajouter à moitié.
  const validated = [];
  for (let i = 0; i < items.length; i++) {
    try {
      validated.push(await validatePromptInput(items[i], { fallbackThemes: true }));
    } catch (err) {
      if (err instanceof ApiError) throw new ApiError(err.status, `Prompt ${i + 1} : ${err.message}`);
      throw err;
    }
  }

  // Même horodatage pour tout l'import : l'ordre des fiches est conservé à l'affichage (id croissant).
  const createdAt = new Date().toISOString();
  const created = [];
  for (const v of validated) {
    const row = await db.get(
      `INSERT INTO ${SCHEMA}.prompts (title, description, prompt, tags, tools, created_by, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [v.title, v.description, v.prompt, v.tags, v.tools, user.id, createdAt]
    );
    await themesService.setEntityThemes('prompt', row.id, v.themes.map((t) => t.id));
    created.push({ id: row.id, title: v.title });
  }
  await logAction(user.id, 'prompt_create', 'prompt', created[0].id, {
    count: created.length,
    bulk: true,
    titles: created.map((c) => c.title).slice(0, 10),
  });
  await notifyNewPrompts(user, created).catch(() => {});
  return { ids: created.map((c) => c.id), count: created.length };
}

async function update(user, id, data) {
  const existing = await db.get(`SELECT id, created_by FROM ${SCHEMA}.prompts WHERE id=$1`, [id]);
  if (!existing) throw new ApiError(404, 'Prompt introuvable');
  if (!canManage(user, existing.created_by)) throw new ApiError(403, 'Droits insuffisants');

  const v = await validatePromptInput(data);
  await db.run(
    `UPDATE ${SCHEMA}.prompts
        SET title=$2, description=$3, prompt=$4, tags=$5, tools=$6, edited_at=now()
      WHERE id=$1`,
    [id, v.title, v.description, v.prompt, v.tags, v.tools]
  );
  await themesService.setEntityThemes('prompt', id, v.themes.map((t) => t.id));
  await logAction(user.id, 'prompt_update', 'prompt', id, null);
  return getById(id, user.id);
}

async function remove(user, id) {
  const existing = await db.get(`SELECT id, created_by FROM ${SCHEMA}.prompts WHERE id=$1`, [id]);
  if (!existing) throw new ApiError(404, 'Prompt introuvable');
  if (!canManage(user, existing.created_by)) throw new ApiError(403, 'Droits insuffisants');

  await supprimerReferences('prompt', id);
  await db.run(`DELETE FROM ${SCHEMA}.prompts WHERE id=$1`, [id]);
  await logAction(user.id, 'prompt_delete', 'prompt', id, null);
  return { id, deleted: true };
}

async function registerCopy(user, id) {
  const row = await db.get(
    `UPDATE ${SCHEMA}.prompts SET copies = copies + 1 WHERE id=$1 RETURNING id, copies`,
    [id]
  );
  if (!row) throw new ApiError(404, 'Prompt introuvable');
  return row;
}

async function toggleFavorite(user, id) {
  const p = await db.get(`SELECT id FROM ${SCHEMA}.prompts WHERE id=$1`, [id]);
  if (!p) throw new ApiError(404, 'Prompt introuvable');
  const existing = await db.get(
    `SELECT 1 FROM ${SCHEMA}.prompt_favorites WHERE prompt_id=$1 AND user_id=$2`,
    [id, user.id]
  );
  if (existing) {
    await db.run(`DELETE FROM ${SCHEMA}.prompt_favorites WHERE prompt_id=$1 AND user_id=$2`, [id, user.id]);
    return { id, favorite: false };
  }
  await db.run(
    `INSERT INTO ${SCHEMA}.prompt_favorites (prompt_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
    [id, user.id]
  );
  return { id, favorite: true };
}

module.exports = {
  list, getById, create, createBulk, update, remove, registerCopy, toggleFavorite,
};
