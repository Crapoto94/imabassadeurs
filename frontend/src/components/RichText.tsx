import { Fragment, ReactNode } from 'react';
import { useAuth } from '../hooks/useAuth';

// Rendu d'un texte du Mur avec mise en forme légère (même syntaxe que l'e-mail) :
//   **gras**, *italique*, `code`, [lien](https://…), URL nue,
//   listes (-, *, •), listes numérotées, citations (>), retours à la ligne.
// Les balises de mention @[Nom](id) restent des pastilles surlignées.
const INLINE = /@\[([^\]\n]{1,80})\]\((\d+|all)\)|`([^`\n]+)`|\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*|(?<![\p{L}\p{N}])_([^_\n]+)_(?![\p{L}\p{N}])|\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:)[^)\s]+)\)|(https?:\/\/[^\s<]+[^\s<.,;:!?)])/gu;

export function plainPreview(body: string): string {
  return body
    .replace(/@\[([^\]\n]{1,80})\]\((\d+|all)\)/g, '@$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/(?<![\p{L}\p{N}])_([^_\n]+)_(?![\p{L}\p{N}])/gu, '$1')
    .replace(/\[([^\]\n]+)\]\([^)]+\)/g, '$1');
}

export default function RichText({ text, className = '' }: { text: string; className?: string }) {
  const { user } = useAuth();

  const renderInline = (s: string): ReactNode[] => {
    const nodes: ReactNode[] = [];
    const re = new RegExp(INLINE.source, INLINE.flags);
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(s)) !== null) {
      if (m.index > last) nodes.push(s.slice(last, m.index));
      if (m[1] !== undefined) {
        const toMe = m[2] === 'all' || Number(m[2]) === user?.id;
        nodes.push(
          <span
            key={`m${m.index}`}
            className={`rounded px-1 font-semibold ${toMe ? 'bg-secondary-fixed text-on-secondary-fixed-variant' : 'bg-surface-container text-secondary'}`}
          >
            @{m[1]}
          </span>
        );
      } else if (m[3] !== undefined) {
        nodes.push(<code key={`c${m.index}`} className="rounded bg-surface-container px-1 py-0.5 font-mono text-[0.9em]">{m[3]}</code>);
      } else if (m[4] !== undefined || m[5] !== undefined) {
        nodes.push(<strong key={`b${m.index}`} className="font-semibold">{renderInline(m[4] ?? m[5])}</strong>);
      } else if (m[6] !== undefined || m[7] !== undefined) {
        nodes.push(<em key={`i${m.index}`}>{renderInline(m[6] ?? m[7])}</em>);
      } else if (m[8] !== undefined && m[9] !== undefined) {
        nodes.push(<a key={`l${m.index}`} href={m[9]} target="_blank" rel="noopener noreferrer" className="text-secondary underline break-all">{m[8]}</a>);
      } else if (m[10] !== undefined) {
        nodes.push(<a key={`u${m.index}`} href={m[10]} target="_blank" rel="noopener noreferrer" className="text-secondary underline break-all">{m[10]}</a>);
      }
      last = m.index + m[0].length;
    }
    if (last < s.length) nodes.push(s.slice(last));
    return nodes;
  };

  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let quote: string[] = [];
  let k = 0;

  const flushPara = () => {
    if (!para.length) return;
    blocks.push(
      <p key={`p${k++}`}>
        {para.map((line, i) => (
          <Fragment key={i}>{i > 0 && <br />}{renderInline(line)}</Fragment>
        ))}
      </p>
    );
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((it, i) => <li key={i}>{renderInline(it)}</li>);
    blocks.push(list.ordered
      ? <ol key={`ol${k++}`} className="list-decimal pl-5 space-y-0.5">{items}</ol>
      : <ul key={`ul${k++}`} className="list-disc pl-5 space-y-0.5">{items}</ul>);
    list = null;
  };
  const flushQuote = () => {
    if (!quote.length) return;
    blocks.push(
      <blockquote key={`q${k++}`} className="border-l-4 border-tertiary bg-tertiary-fixed/20 pl-3 py-1 italic">
        {quote.map((line, i) => (
          <Fragment key={i}>{i > 0 && <br />}{renderInline(line)}</Fragment>
        ))}
      </blockquote>
    );
    quote = [];
  };
  const flushAll = () => { flushPara(); flushList(); flushQuote(); };

  for (const line of lines) {
    if (!line.trim()) { flushAll(); continue; }
    const um = line.match(/^\s*[-*•·]\s+(.*)$/);
    const om = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const qm = line.match(/^\s*>\s?(.*)$/);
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

  return <div className={className}>{blocks}</div>;
}
