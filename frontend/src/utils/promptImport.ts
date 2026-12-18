// Import multi-format de la bibliothèque de prompts (texte simple, Markdown, JSON)
// et génération des modèles téléchargeables.

export interface ImportedPrompt {
  title: string;
  description: string;
  prompt: string;
  themes: string[];
  tags: string[];
  tools: string[];
}

export interface ImportResult {
  items: ImportedPrompt[];
  warnings: string[];
  error: string;
}

export const norm = (s: unknown): string =>
  String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function parseList(val: unknown): string[] {
  const arr = Array.isArray(val) ? val : String(val ?? '').split(/[,;]/);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of arr) {
    const s = String(raw ?? '').trim().replace(/^#+/, '').trim();
    if (!s) continue;
    const k = norm(s);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(s);
  }
  return out;
}

function stripMdInline(s: unknown): string {
  return String(s ?? '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanMarkdownTitle(raw: unknown): string {
  return stripMdInline(raw)
    .replace(/^(?:prompt\s*)?\d+\s*[.)\-–—:]\s*/i, '')
    .replace(/^prompt\s*[:\-–—]\s*/i, '')
    .trim();
}

const FENCE_OPEN_RE = /^\s*(`{3,}|~{3,})[^`]*$/;
const FENCE_CLOSE_RE = /^\s*(`{3,}|~{3,})\s*$/;

// Format Markdown : sections « ## Titre », description = premier paragraphe,
// texte du prompt = contenu du premier bloc de code clôturé de la section.
function parseMarkdownImport(text: string): ImportResult {
  const result: ImportResult = { items: [], warnings: [], error: '' };
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  const sections: { heading: string; lines: string[] }[] = [];
  let current: { heading: string; lines: string[] } | null = null;
  let fenceChar: string | null = null;
  let fenceLen = 0;

  // Découpage en sections, sans couper sur un titre placé dans un bloc de code.
  for (const line of lines) {
    if (fenceChar) {
      const close = line.match(FENCE_CLOSE_RE);
      if (close && close[1][0] === fenceChar && close[1].length >= fenceLen) {
        fenceChar = null;
        fenceLen = 0;
      }
      if (current) current.lines.push(line);
      continue;
    }
    const heading = line.match(/^\s*(#{1,6})\s+(.+?)\s*$/);
    if (heading) {
      if (heading[1].length >= 2) {
        current = { heading: heading[2].replace(/\s+#+\s*$/, '').trim(), lines: [] };
        sections.push(current);
      } else {
        current = null; // titre de document (#)
      }
      continue;
    }
    if (current) current.lines.push(line);
    const open = line.match(FENCE_OPEN_RE);
    if (open) {
      fenceChar = open[1][0];
      fenceLen = open[1].length;
    }
  }

  sections.forEach((sec) => {
    let inFence = false;
    let fChar = '';
    let fLen = 0;
    let fenceLines: string[] | null = null;
    const codeBlocks: string[] = [];
    const meta: Record<string, string> = {};
    const themeLines: string[] = [];
    const paragraphs: string[] = [];
    let paraLines: string[] = [];

    const flushPara = () => {
      if (paraLines.length) {
        const p = paraLines.join(' ').replace(/\s+/g, ' ').trim();
        if (p) paragraphs.push(p);
        paraLines = [];
      }
    };

    for (const rawLine of sec.lines) {
      if (inFence) {
        const close = rawLine.match(FENCE_CLOSE_RE);
        if (close && close[1][0] === fChar && close[1].length >= fLen) {
          inFence = false;
          if (fenceLines) codeBlocks.push(fenceLines.join('\n').replace(/^\n+|\n+$/g, '').trim());
          fenceLines = null;
        } else if (fenceLines) {
          fenceLines.push(rawLine);
        }
        continue;
      }
      const open = rawLine.match(FENCE_OPEN_RE);
      if (open) {
        flushPara();
        inFence = true;
        fChar = open[1][0];
        fLen = open[1].length;
        fenceLines = [];
        continue;
      }
      if (rawLine.trim() === '') { flushPara(); continue; }

      const metaMatch = rawLine.match(/^\s*(?:[-*]\s+)?(?:\*\*|__)?(titre|cat[eé]gories?|categories?|th[eè]mes?|themes?|description|tags?|outils?|outil)\s*(?:\*\*|__)?\s*:\s*(?:\*\*|__)?\s*(.*)$/i);
      if (metaMatch) {
        flushPara();
        const key = norm(metaMatch[1]).replace(/\s+/g, ' ').trim();
        if (key === 'categorie' || key === 'categories' || key === 'theme' || key === 'themes') {
          themeLines.push(stripMdInline(metaMatch[2]));
        } else {
          meta[key] = stripMdInline(metaMatch[2]);
        }
        continue;
      }
      paraLines.push(stripMdInline(rawLine));
    }
    flushPara();
    if (inFence && fenceLines) codeBlocks.push(fenceLines.join('\n').replace(/^\n+|\n+$/g, '').trim());

    // Une section sans bloc de code (mode d'emploi, conseils, tableau…) n'est pas un prompt.
    if (!codeBlocks.length) return;

    const title = cleanMarkdownTitle(meta.titre || sec.heading || '');
    if (!title) return;

    const promptText = codeBlocks[0];
    if (!promptText) {
      result.warnings.push(`« ${title} » ignoré : texte du prompt manquant.`);
      return;
    }
    result.items.push({
      title,
      description: meta.description || paragraphs[0] || '',
      prompt: promptText,
      themes: parseList(themeLines.join(', ')),
      tags: parseList(meta.tags || meta.tag || ''),
      tools: parseList(meta.outils || meta.outil || ''),
    });
  });

  return result;
}

export function parsePromptImport(text: string): ImportResult {
  const trimmed = String(text || '').trim();
  const result: ImportResult = { items: [], warnings: [], error: '' };
  if (!trimmed) return result;

  // Format JSON : tableau d'objets (ou objet { prompts: [...] })
  if (trimmed[0] === '[' || trimmed[0] === '{') {
    let data: unknown;
    try {
      data = JSON.parse(trimmed);
    } catch (err) {
      result.error = `JSON invalide : ${(err as Error).message}`;
      return result;
    }
    const source = data as { prompts?: unknown } | unknown[] | null;
    const arr: unknown[] = Array.isArray(source)
      ? source
      : (source && Array.isArray((source as { prompts?: unknown }).prompts)
        ? (source as { prompts: unknown[] }).prompts
        : [source]);

    arr.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        result.warnings.push(`Élément ${idx + 1} ignoré : ce n'est pas un objet.`);
        return;
      }
      const lower: Record<string, unknown> = {};
      Object.keys(raw as Record<string, unknown>).forEach((k) => {
        lower[norm(k).replace(/[^a-z]/g, '')] = (raw as Record<string, unknown>)[k];
      });
      const title = String(lower.title ?? lower.titre ?? lower.nom ?? '').trim();
      const promptText = String(lower.prompt ?? lower.texte ?? lower.contenu ?? '').trim();
      if (!title || !promptText) {
        result.warnings.push(`Élément ${idx + 1} ignoré : titre ou texte du prompt manquant.`);
        return;
      }
      result.items.push({
        title,
        description: String(lower.description ?? lower.desc ?? '').trim(),
        prompt: promptText,
        themes: parseList(lower.themes ?? lower.theme ?? lower.categories ?? lower.categorie ?? lower.category ?? []),
        tags: parseList(lower.tags ?? lower.tag ?? []),
        tools: parseList(lower.tools ?? lower.outils ?? lower.tool ?? lower.outil ?? []),
      });
    });
    return result;
  }

  // Format Markdown : titres ## (ou ### avec blocs de code et sans séparateur --- simple)
  const hasFence = /^\s*(`{3,}|~{3,})/m.test(trimmed);
  const looksMarkdown = hasFence && (
    /^\s*##\s+\S/m.test(trimmed)
    || (/^\s*###\s+\S/m.test(trimmed) && !/^\s*---+\s*$/m.test(trimmed))
  );
  if (looksMarkdown) return parseMarkdownImport(text);

  // Format texte simple : blocs introduits par « ### Titre »
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  interface TextBlock {
    title: string;
    meta: Record<string, string>;
    themeLines: string[];
    promptLines: string[];
    state: 'meta' | 'prompt';
  }
  const blocks: TextBlock[] = [];
  let current: TextBlock | null = null;

  for (const line of lines) {
    const header = line.match(/^\s*###\s+(.+?)\s*$/);
    if (header) {
      if (current) blocks.push(current);
      current = { title: header[1].trim(), meta: {}, themeLines: [], promptLines: [], state: 'meta' };
      continue;
    }
    if (!current) continue;

    if (current.state === 'meta') {
      if (/^\s*---+\s*$/.test(line)) {
        current.state = 'prompt';
        continue;
      }
      const meta = line.match(/^\s*(titre(?:\s+du\s+prompt)?|cat[eé]gories?|categories?|th[eè]mes?|themes?|description|tags?|outils?|prompt)\s*:\s*(.*)$/i);
      if (meta) {
        const key = norm(meta[1]).replace(/\s+/g, ' ').trim();
        const val = meta[2].trim();
        if (key === 'prompt') {
          current.state = 'prompt';
          if (val) current.promptLines.push(val);
        } else if (key === 'categorie' || key === 'categories' || key === 'theme' || key === 'themes') {
          current.themeLines.push(val);
        } else {
          current.meta[key] = val;
        }
        continue;
      }
      if (line.trim() === '') continue;
      current.state = 'prompt';
      current.promptLines.push(line);
    } else {
      current.promptLines.push(line);
    }
  }
  if (current) blocks.push(current);

  blocks.forEach((block) => {
    const promptText = block.promptLines.join('\n').trim();
    const meta = block.meta;
    if (!promptText) {
      result.warnings.push(`« ${block.title} » ignoré : texte du prompt manquant.`);
      return;
    }
    result.items.push({
      title: block.title,
      description: meta.description || '',
      prompt: promptText,
      themes: parseList(block.themeLines.join(', ')),
      tags: parseList(meta.tags || meta.tag || ''),
      tools: parseList(meta.outils || meta.outil || ''),
    });
  });

  return result;
}

export const IMPORT_EXAMPLE = `### Réformuler un e-mail professionnel pour le rendre plus clair
Thèmes: Rédaction, Communication
Description: Clarifie un message interne sans changer son intention ni ses informations.
Tags: e-mail, clarté, relecture
Outils: ChatGPT, Copilot
---
Reformule le message ci-dessous pour le rendre plus clair, plus courtois et plus concis.
Conserve toutes les informations importantes (dates, demandes, destinataires) et indique à la fin, en une phrase, ce qui a été clarifié.

Message à reformuler :
[coller le message ici]

### Préparer un ordre du jour de réunion en 45 minutes
Thèmes: Communication, Rédaction
Description: Proposer un ordre du jour réaliste et chronométré à partir des sujets à aborder.
Tags: réunion, ordre du jour, organisation
Outils: ChatGPT
---
Prépare un ordre du jour pour une réunion de [durée] sur le sujet suivant : [sujet de la réunion].
Participants : [liste des participants ou fonctions]. Objectif attendu à la fin : [objectif].

Propose :
1. Un ordre du jour chronométré (heure de début, point, durée, animateur ou contributeur).
2. Pour chaque point, le résultat attendu en une phrase (décision, information ou discussion).
3. Une suggestion de point à traiter par écrit avant la réunion pour gagner du temps.

Garde l'ordre du jour réaliste et laisse un créneau de 5 minutes pour les questions diverses.`;

export function buildImportTemplates(): { txt: string; md: string; json: string } {
  const fence = '```';

  const txt = [
    "Modèle d'import — Bibliothèque de prompts",
    "Chaque prompt commence par une ligne « ### Titre ». Les champs Thèmes (un ou plusieurs, séparés par des virgules), Description, Tags et Outils sont facultatifs (thème par défaut : Autre).",
    "Tout ce qui suit la ligne « --- » est le texte du prompt, jusqu'au prochain titre « ### ».",
    '',
    '### Résumer un document en 5 points clés',
    'Thèmes: Synthèse, Analyse',
    "Description: Dégage l'essentiel d'un rapport ou d'une note de service.",
    'Tags: résumé, lecture',
    'Outils: ChatGPT, Copilot',
    '---',
    'Tu es un assistant de synthèse pour une collectivité territoriale.',
    'Résume le document suivant en 5 points clés maximum :',
    '[coller ici le texte du document]',
    '',
    "### Répondre à un courrier d'habitant",
    'Thèmes: Rédaction, Communication',
    'Description: Rédige une réponse claire et respectueuse à un message reçu.',
    'Tags: courrier, usager',
    'Outils: Le Chat',
    '---',
    "Tu rédiges la réponse à un message d'habitant pour le service [nom du service].",
    '',
    'Message reçu :',
    "[coller le message de l'habitant]",
    '',
    'Consignes : ton courtois et professionnel, phrases courtes.',
    '',
  ].join('\n');

  const md = [
    "# Modèle d'import — Bibliothèque de prompts",
    '',
    "Chaque prompt est présenté dans une section « ## Titre ». Sa description est le premier paragraphe sous le titre.",
    "Son texte est placé dans un bloc de code clôturé (trois accents graves, avec ou sans mention text).",
    'Les lignes Thèmes: (un ou plusieurs, séparés par des virgules), Tags: et Outils: sont facultatives (thème par défaut : Autre).',
    '',
    '## 1. Résumer un document en 5 points clés',
    'Thèmes: Synthèse, Analyse',
    'Tags: résumé, lecture',
    'Outils: ChatGPT, Copilot',
    '',
    "Dégage l'essentiel d'un rapport ou d'une note de service.",
    '',
    fence + 'text',
    'Tu es un assistant de synthèse pour une collectivité territoriale.',
    'Résume le document suivant en 5 points clés maximum :',
    '[coller ici le texte du document]',
    fence,
    '',
    "## 2. Répondre à un courrier d'habitant",
    'Thèmes: Rédaction, Communication',
    'Tags: courrier, usager',
    'Outils: Le Chat',
    '',
    'Rédige une réponse claire et respectueuse à un message reçu.',
    '',
    fence + 'text',
    "Tu rédiges la réponse à un message d'habitant pour le service [nom du service].",
    '',
    'Message reçu :',
    "[coller le message de l'habitant]",
    fence,
    '',
  ].join('\n');

  const json = JSON.stringify([
    {
      titre: 'Résumer un document en 5 points clés',
      themes: ['Synthèse', 'Analyse'],
      description: "Dégage l'essentiel d'un rapport ou d'une note de service.",
      prompt: 'Tu es un assistant de synthèse pour une collectivité territoriale.\nRésume le document suivant en 5 points clés maximum :\n[coller ici le texte du document]',
      tags: ['résumé', 'lecture'],
      outils: ['ChatGPT', 'Copilot'],
    },
    {
      titre: "Répondre à un courrier d'habitant",
      themes: ['Rédaction', 'Communication'],
      description: 'Rédige une réponse claire et respectueuse à un message reçu.',
      prompt: "Tu rédiges la réponse à un message d'habitant pour le service [nom du service].\n\nMessage reçu :\n[coller le message de l'habitant]\n\nConsignes : ton courtois et professionnel, phrases courtes.",
      tags: ['courrier', 'usager'],
      outils: ['Le Chat'],
    },
  ], null, 2) + '\n';

  return { txt, md, json };
}
