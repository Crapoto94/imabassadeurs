// Conversion d'un texte du Mur en HTML sûr pour les e-mails.
// Mise en forme prise en charge (Markdown léger) :
//   **gras** / __gras__, *italique* / _italique_, `code`,
//   [lien](https://…), URL nue, listes à puces (-, *, •, ·), listes numérotées (1. / 1)),
//   citations (>), retours à la ligne et paragraphes.
// Les balises de mention @[Nom](id) deviennent des pastilles surlignées.
// Tout le texte est échappé avant transformation : aucune balise HTML saisie n'est interprétée.

const MENTION = /@\[([^\]\n]{1,80})\]\((\d+|all)\)/g;

const escapeHtml = (v) => String(v ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const A_STYLE = 'color:#0055A4;text-decoration:underline;';
const safeUrl = (url) => (/^(https?:\/\/|mailto:)[^\s<>]+$/i.test(url) ? url : null);

function inlineHtml(raw) {
  let t = raw;
  const codes = [];
  t = t.replace(/`([^`\n]+)`/g, (_, c) => {
    codes.push(c);
    return `\u0001C${codes.length - 1}\u0001`;
  });
  // Liens Markdown [libellé](url)
  t = t.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (m, label, url) => {
    const u = safeUrl(url);
    return u ? `<a href="${u}" style="${A_STYLE}">${label}</a>` : m;
  });
  // Gras
  t = t.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
  // Italique (bornes texte/espaces/ponctuation pour ne pas casser les identifiants)
  t = t.replace(/(^|[\s(«"“'’])\*([^*\n]+)\*(?=[\s.,;:!?)]|$)/g, '$1<em>$2</em>');
  t = t.replace(/(^|[\s(«"“'’])_([^_\n]+)_(?=[\s.,;:!?)]|$)/g, '$1<em>$2</em>');
  // URL nues
  t = t.replace(/(^|[\s(])(https?:\/\/[^\s<>]+[^\s<>.,;:!?)])/g, (m, pre, url) => `${pre}<a href="${url}" style="${A_STYLE}">${url}</a>`);
  // Code inline
  t = t.replace(/\u0001C(\d+)\u0001/g, (_, i) =>
    `<code style="background:#eef3fa;color:#0b4f8f;padding:1px 5px;border-radius:4px;font-family:Consolas,monospace;font-size:13px;">${codes[Number(i)]}</code>`);
  return t;
}

function renderRichText(input) {
  const mentions = [];
  let text = escapeHtml(String(input ?? '').replace(/\r\n?/g, '\n'));
  // Mentions protégées avant les autres règles (leur syntaxe ressemble à un lien Markdown).
  text = text.replace(MENTION, (_, name) => {
    mentions.push(name);
    return `\u0001M${mentions.length - 1}\u0001`;
  });
  const restoreMentions = (html) => html.replace(/\u0001M(\d+)\u0001/g, (_, i) =>
    `<span style="background:#eef3fa;color:#1a4f8f;border-radius:4px;padding:1px 5px;font-weight:600;">@${mentions[Number(i)]}</span>`);

  const lines = text.split('\n');
  const out = [];
  let para = [];
  let list = null; // { ordered: boolean, items: string[] }
  let quote = [];

  const flushPara = () => {
    if (!para.length) return;
    out.push(`<p style="margin:0 0 14px;">${para.map(inlineHtml).join('<br>')}</p>`);
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const tag = list.ordered ? 'ol' : 'ul';
    out.push(`<${tag} style="margin:6px 0 14px;padding-left:22px;">${list.items
      .map((it) => `<li style="margin:3px 0;">${inlineHtml(it)}</li>`).join('')}</${tag}>`);
    list = null;
  };
  const flushQuote = () => {
    if (!quote.length) return;
    out.push(`<blockquote style="margin:8px 0 14px;padding:8px 14px;border-left:4px solid #00a86b;background:#eefaf4;color:#22483a;">${quote.map(inlineHtml).join('<br>')}</blockquote>`);
    quote = [];
  };
  const flushAll = () => { flushPara(); flushList(); flushQuote(); };

  for (const line of lines) {
    if (!line.trim()) { flushAll(); continue; }
    const um = line.match(/^\s*[-*•·]\s+(.*)$/);
    const om = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const qm = line.match(/^\s*(?:>|&gt;)\s?(.*)$/);
    if (um) {
      flushPara(); flushQuote();
      if (!list || list.ordered) { flushList(); list = { ordered: false, items: [] }; }
      list.items.push(um[1]);
      continue;
    }
    if (om) {
      flushPara(); flushQuote();
      if (!list || !list.ordered) { flushList(); list = { ordered: true, items: [] }; }
      list.items.push(om[1]);
      continue;
    }
    if (qm) {
      flushPara(); flushList();
      quote.push(qm[1]);
      continue;
    }
    flushList(); flushQuote();
    para.push(line);
  }
  flushAll();
  return restoreMentions(out.join(''));
}

module.exports = { renderRichText, escapeHtml };
