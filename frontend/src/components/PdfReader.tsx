import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { setResourceProgress } from '../api/endpoints';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

// Lecteur PDF pdf.js avec suivi réel de la progression (page atteinte / nombre de pages).
// Le rendu est paresseux (pages rendues à l'approche du viewport) pour rester fluide.
export default function PdfReader({ src, resourceId, initialProgress = 0, height = '70vh', className = '', onProgress }: {
  src: string;
  resourceId?: number;
  initialProgress?: number;
  height?: string;
  className?: string;
  onProgress?: (pct: number) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pdfRef = useRef<any>(null);
  const rendered = useRef<Set<number>>(new Set());
  const lastPct = useRef(initialProgress);
  const currentPageRef = useRef(1);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [placeholderH, setPlaceholderH] = useState(600);
  const [pct, setPct] = useState(initialProgress);

  // Chargement du document.
  useEffect(() => {
    let cancelled = false;
    let task: any;
    setStatus('loading'); setError(''); setNumPages(0); setCurrentPage(1);
    rendered.current = new Set();
    lastPct.current = initialProgress;
    currentPageRef.current = 1;
    setPct(initialProgress);
    (async () => {
      try {
        const res = await fetch(src);
        if (!res.ok) throw new Error(`PDF indisponible (${res.status})`);
        const data = await res.arrayBuffer();
        task = pdfjsLib.getDocument({ data });
        const pdf = await task.promise;
        if (cancelled) { pdf.destroy(); return; }
        pdfRef.current = pdf;
        const first = await pdf.getPage(1);
        const vp = first.getViewport({ scale: 1 });
        const width = scrollRef.current?.clientWidth || 800;
        setPlaceholderH(Math.round(((width - 24) / vp.width) * vp.height));
        setNumPages(pdf.numPages);
        setStatus('ready');
      } catch (e: any) {
        if (!cancelled) { setError(e?.message || 'Impossible de charger le PDF'); setStatus('error'); }
      }
    })();
    return () => {
      cancelled = true;
      try { task?.destroy(); } catch { /* noop */ }
      try { pdfRef.current?.destroy(); } catch { /* noop */ }
      pdfRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  async function renderPage(pageNumber: number) {
    const pdf = pdfRef.current;
    const el = pageRefs.current[pageNumber - 1];
    if (!pdf || !el || rendered.current.has(pageNumber)) return;
    rendered.current.add(pageNumber);
    try {
      const page = await pdf.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      const width = scrollRef.current?.clientWidth || 800;
      const scale = Math.min(2, Math.max(0.6, (width - 24) / base.width));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.className = 'block h-auto w-full rounded-lg bg-white shadow';
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      el.replaceChildren(canvas);
      el.style.minHeight = '0';
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    } catch {
      rendered.current.delete(pageNumber);
    }
  }

  // Rendu paresseux des pages à l'approche du viewport.
  useEffect(() => {
    if (status !== 'ready') return;
    const root = scrollRef.current;
    if (!root) return;
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const n = Number((entry.target as HTMLElement).dataset.page);
        if (n) renderPage(n);
      }
    }, { root, rootMargin: '400px 0px' });
    pageRefs.current.forEach((el) => { if (el) io.observe(el); });
    renderPage(1);
    if (numPages === 1) reportProgress(1);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, numPages]);

  function reportProgress(page: number) {
    if (!numPages) return;
    const next = Math.min(100, Math.max(0, Math.round((page / numPages) * 100)));
    if (next <= lastPct.current) return;
    lastPct.current = next;
    setPct(next);
    onProgress?.(next);
    if (resourceId) setResourceProgress(resourceId, next).catch(() => {});
  }

  function onScroll() {
    const root = scrollRef.current;
    if (!root) return;
    const rootTop = root.getBoundingClientRect().top;
    let best = 1;
    let bestDist = Infinity;
    pageRefs.current.forEach((el, i) => {
      if (!el) return;
      const dist = Math.abs(el.getBoundingClientRect().top - rootTop - 8);
      if (dist < bestDist) { bestDist = dist; best = i + 1; }
    });
    if (best !== currentPageRef.current) {
      currentPageRef.current = best;
      setCurrentPage(best);
      reportProgress(best);
    }
  }

  return (
    <div className={`overflow-hidden rounded-xl border border-surface-container bg-surface-container-low ${className}`}>
      <div className="flex items-center justify-between gap-3 border-b border-surface-container bg-surface-container-lowest px-3 py-2">
        <span className="font-headline text-label-sm text-on-surface-variant">
          {status === 'loading' ? 'Chargement du document…'
            : status === 'error' ? 'Aperçu indisponible'
              : `Page ${currentPage} / ${numPages}`}
        </span>
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-surface-container">
            <div className="h-full rounded-full bg-secondary transition-all" style={{ width: `${pct}%` }} />
          </div>
          <span className="font-headline text-label-sm text-primary font-bold">{pct} %</span>
        </div>
      </div>

      {status === 'error' ? (
        <div className="flex flex-col items-center justify-center gap-2 p-8 text-center">
          <span className="material-symbols-outlined text-[36px] text-outline">picture_as_pdf</span>
          <p className="font-body text-body-sm text-on-surface-variant">{error}</p>
          <a href={src} target="_blank" rel="noreferrer" className="text-sm text-ville-600 hover:underline">
            Ouvrir le PDF dans un nouvel onglet
          </a>
        </div>
      ) : (
        <div ref={scrollRef} onScroll={onScroll} className="overflow-y-auto bg-surface-container-low p-3" style={{ height }}>
          {status === 'loading' && (
            <div className="flex justify-center py-10">
              <span className="material-symbols-outlined animate-spin text-secondary text-[32px]">progress_activity</span>
            </div>
          )}
          {status === 'ready' && Array.from({ length: numPages }).map((_, i) => (
            <div
              key={i}
              data-page={i + 1}
              ref={(el) => { pageRefs.current[i] = el; }}
              className="mx-auto mb-3 w-full max-w-[900px]"
              style={{ minHeight: placeholderH }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
