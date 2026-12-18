import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  createLibraryPrompt, createLibraryPromptsBulk, deleteLibraryPrompt, getLibraryPrompts, getThemes,
  registerLibraryPromptCopy, toggleLibraryPromptFavorite, updateLibraryPrompt,
} from '../api/endpoints';
import { errMsg } from '../api/client';
import { useAuth } from '../hooks/useAuth';
import { useGamification } from '../hooks/useGamification';
import {
  Avatar, Modal, PrimaryButton, SectionCard, StitchAlert, StitchField, StitchInput,
  StitchSelect, StitchSpinner, StitchTextarea, timeAgo, useToast,
} from '../components/stitch';
import type { Prompt, Theme } from '../types';
import {
  buildImportTemplates, IMPORT_EXAMPLE, norm, parseList, parsePromptImport,
  type ImportResult,
} from '../utils/promptImport';

const TOOLS = ['ChatGPT', 'Copilot', 'Gemini', 'Claude', 'Le Chat', 'Autre'];

const CATEGORY_META: Record<string, { cls: string; icon: string }> = {
  redaction: { cls: 'bg-primary-fixed text-on-primary-fixed-variant', icon: 'edit_note' },
  synthese: { cls: 'bg-secondary-fixed text-on-secondary-fixed-variant', icon: 'summarize' },
  analyse: { cls: 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant', icon: 'query_stats' },
  idees: { cls: 'bg-warning-container text-on-warning-container', icon: 'lightbulb' },
  communication: { cls: 'bg-[#fce7f3] text-[#9d174d]', icon: 'campaign' },
  traduction: { cls: 'bg-[#ccfbf1] text-[#115e59]', icon: 'translate' },
  visuel: { cls: 'bg-[#ede9fe] text-[#5b21b6]', icon: 'image' },
  autre: { cls: 'bg-surface-container text-on-surface-variant', icon: 'more_horiz' },
};

const CATEGORY_BY_LABEL: Record<string, string> = {
  redaction: 'redaction', synthese: 'synthese', analyse: 'analyse', idees: 'idees',
  communication: 'communication', traduction: 'traduction', visuel: 'visuel', autre: 'autre',
};

const CATEGORY_ALIASES: Record<string, string> = {
  redaction: 'redaction', rediger: 'redaction', texte: 'redaction',
  synthese: 'synthese', resume: 'synthese', 'synthese & analyse': 'synthese',
  analyse: 'analyse', donnees: 'analyse', 'analyse de donnees': 'analyse',
  idees: 'idees', idee: 'idees', creativite: 'idees', brainstorming: 'idees',
  communication: 'communication', com: 'communication',
  traduction: 'traduction', langues: 'traduction',
  visuel: 'visuel', image: 'visuel', images: 'visuel', illustration: 'visuel',
  autre: 'autre', divers: 'autre',
};

function categoryMeta(cat: Theme | null | undefined) {
  if (!cat) return { cls: 'bg-surface-container text-on-surface-variant', icon: 'sell', label: 'Sans thème' };
  const slugKey = norm(cat.slug).replace(/^prompt-/, '');
  const key = CATEGORY_META[slugKey] ? slugKey : (CATEGORY_BY_LABEL[norm(cat.label)] || '');
  const meta = CATEGORY_META[key] || { cls: 'bg-surface-container text-on-surface-variant', icon: 'sell' };
  return { ...meta, label: cat.label };
}

function fallbackCategory(categories: Theme[]): Theme | null {
  return categories.find((c) => norm(c.slug) === 'autre' || norm(c.label) === 'autre') || null;
}

// Résout une liste de thèmes importés (libellés/slugs/alias) vers les thèmes connus.
// Si aucun n'est reconnu, repli sur « Autre » (comme le faisait la catégorie par défaut).
function resolveImportedThemes(rawThemes: string[], categories: Theme[]): { themes: Theme[]; warnings: string[] } {
  const themes: Theme[] = [];
  const warnings: string[] = [];
  const add = (t: Theme | null | undefined) => {
    if (t && !themes.some((x) => x.id === t.id)) themes.push(t);
  };
  for (const raw of rawThemes) {
    const key = norm(raw).trim();
    if (!key) continue;
    const direct = categories.find((c) => (
      norm(c.slug) === key || norm(c.label) === key || norm(c.slug).replace(/^prompt-/, '') === key
    ));
    if (direct) { add(direct); continue; }
    const alias = CATEGORY_ALIASES[key];
    if (alias) {
      const target = categories.find((c) => (
        norm(c.slug) === alias || norm(c.label) === alias || norm(c.slug).replace(/^prompt-/, '') === alias
      ));
      if (target) { add(target); continue; }
    }
    warnings.push(`Thème « ${raw} » inconnu, ignoré.`);
  }
  if (!themes.length) {
    const fallback = fallbackCategory(categories) || categories[0] || null;
    if (fallback) {
      add(fallback);
      if (rawThemes.some((r) => r.trim())) {
        warnings.push(`Aucun thème reconnu : classé dans « ${fallback.label} ».`);
      }
    }
  }
  return { themes, warnings };
}

const hasVars = (text: string) => /\[[^[\]\n]{1,80}\]/.test(String(text || ''));

function PromptRichText({ text }: { text: string }) {
  const parts = useMemo(() => String(text || '').split(/(\[[^[\]\n]{1,80}\])/g), [text]);
  return (
    <>
      {parts.map((part, i) => (/^\[[^[\]\n]{1,80}\]$/.test(part)
        ? <span key={i} className="bg-secondary-fixed text-on-secondary-fixed-variant font-semibold px-1 rounded">{part}</span>
        : <span key={i}>{part}</span>))}
    </>
  );
}

function CategoryBadge({ category }: { category: Theme | null | undefined }) {
  const meta = categoryMeta(category);
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-headline text-label-sm leading-tight ${meta.cls}`}>
      <span className="material-symbols-outlined text-[14px]">{meta.icon}</span>
      {meta.label}
    </span>
  );
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* on tente le repli ci-dessous */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ─────────────────────────── Formulaire unique (ajout / édition) ───────────────────────────

function PromptFormModal({ open, prompt, categories, onClose, onSubmit }: {
  open: boolean;
  prompt: Prompt | null;
  categories: Theme[];
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [title, setTitle] = useState(prompt?.title || '');
  const [description, setDescription] = useState(prompt?.description || '');
  const [promptText, setPromptText] = useState(prompt?.prompt || '');
  const [themeIds, setThemeIds] = useState<Set<string>>(new Set((prompt?.themes || []).map((t) => String(t.id))));
  const [tools, setTools] = useState<Set<string>>(new Set(prompt?.tools || []));
  const [tagsText, setTagsText] = useState((prompt?.tags || []).join(', '));
  const [error, setError] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);

  const toolOptions = useMemo(() => [...new Set([...TOOLS, ...tools])], [tools]);

  function toggleTool(t: string) {
    setTools((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  }

  function toggleThemeId(id: string) {
    setThemeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const t = title.trim();
    const pr = promptText.trim();
    setAttempted(true);
    if (!t || themeIds.size === 0 || !pr) {
      setError('Veuillez renseigner le titre, au moins un thème et le texte du prompt.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSubmit({
        title: t,
        description: description.trim(),
        prompt: pr,
        theme_ids: [...themeIds].map(Number),
        tags: parseList(tagsText),
        tools: [...tools],
      });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  const titleInvalid = attempted && !title.trim();
  const promptInvalid = attempted && !promptText.trim();
  const themeInvalid = attempted && themeIds.size === 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={prompt ? 'Modifier le prompt' : 'Ajouter un prompt'}
      icon={prompt ? 'edit' : 'add_circle'}
      maxWidthClass="max-w-2xl"
    >
      <p className="font-body text-body-sm text-on-surface-variant -mt-2">
        {prompt
          ? 'Corrigez les informations ou le texte du prompt, puis enregistrez.'
          : 'Partagez un prompt utile : il sera visible par tous, même sans rôle.'}
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
        <StitchField label="Titre *">
          <StitchInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            placeholder="Ex : Résumer une note de service en 5 points"
            className={titleInvalid ? '!bg-error-container/40 ring-1 ring-error' : ''}
          />
        </StitchField>

        <div>
          <span className="block font-headline text-label-sm text-on-surface-variant uppercase tracking-wider mb-1.5">
            Thèmes <span className="text-error">*</span>
            <span className="normal-case tracking-normal font-body font-medium text-outline"> (un ou plusieurs)</span>
          </span>
          {categories.length === 0 ? (
            <p className="font-body text-body-sm text-outline">Aucun thème disponible pour l'instant.</p>
          ) : (
            <div className={`flex flex-wrap gap-1.5 rounded-xl p-0.5 ${themeInvalid ? 'ring-2 ring-error/40' : ''}`} role="group" aria-label="Thèmes du prompt">
              {categories.map((c) => {
                const meta = categoryMeta(c);
                const selected = themeIds.has(String(c.id));
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleThemeId(String(c.id))}
                    aria-pressed={selected}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border-[1.5px] font-headline text-label-md transition-all ${meta.cls} ${
                      selected ? 'border-secondary ring-2 ring-secondary/15' : 'border-transparent opacity-80 hover:opacity-100'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]">{meta.icon}</span>
                    {c.label}
                    {selected && <span className="material-symbols-outlined filled text-[15px]">check_circle</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <StitchField label="Description (conseillé)">
          <StitchTextarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="En une phrase : à quoi sert ce prompt ? quand l'utiliser ?"
          />
        </StitchField>

        <StitchField label="Le prompt *" hint="Mettez entre [crochets] les éléments à adapter (ex. [sujet], [document], [public]).">
          <StitchTextarea
            rows={7}
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder="Écrivez le texte du prompt…"
            className={promptInvalid ? '!bg-error-container/40 ring-1 ring-error' : ''}
          />
        </StitchField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <span className="block font-headline text-label-sm text-on-surface-variant uppercase tracking-wider mb-1.5">
              Outils conseillés <span className="normal-case tracking-normal font-body font-medium text-outline">(facultatif)</span>
            </span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Outils conseillés">
              {toolOptions.map((t) => {
                const selected = tools.has(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTool(t)}
                    aria-pressed={selected}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border-[1.5px] font-headline text-label-md transition-colors ${
                      selected
                        ? 'bg-primary-fixed text-primary border-primary/20'
                        : 'bg-surface-container-low text-on-surface-variant border-transparent hover:bg-surface-container'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]">{selected ? 'check' : 'add'}</span>
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
          <StitchField label="Tags (facultatif)" hint="Séparés par des virgules, pour retrouver le prompt facilement.">
            <StitchInput
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="courrier, relance, usager"
            />
          </StitchField>
        </div>

        {error && <StitchAlert kind="error">{error}</StitchAlert>}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-surface-container-low flex-wrap">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-full font-headline text-label-md text-on-surface-variant hover:bg-surface-container transition-colors">
            Annuler
          </button>
          <PrimaryButton type="submit" icon="publish" disabled={busy}>
            {busy ? 'Enregistrement…' : prompt ? 'Enregistrer les modifications' : 'Publier le prompt'}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}

// ─────────────────────────── Ajout multiple (saisie en série + import) ───────────────────────────

interface BulkDraft {
  key: number;
  title: string;
  themes: string[];
  description: string;
  prompt: string;
  tools: string;
  tags: string;
}

let draftSeq = 0;
const newDraft = (): BulkDraft => ({
  key: ++draftSeq, title: '', themes: [], description: '', prompt: '', tools: '', tags: '',
});

function BulkModal({ open, categories, onClose, onSubmitItems }: {
  open: boolean;
  categories: Theme[];
  onClose: () => void;
  onSubmitItems: (items: Record<string, unknown>[]) => Promise<void>;
}) {
  const { show, Toast } = useToast();
  const [tab, setTab] = useState<'series' | 'import'>('series');
  const [cards, setCards] = useState<BulkDraft[]>(() => [newDraft(), newDraft()]);
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [importText, setImportText] = useState('');
  const [importFileName, setImportFileName] = useState('');
  const [importError, setImportError] = useState('');
  const [importBusy, setImportBusy] = useState(false);

  const parsed: ImportResult = useMemo(() => parsePromptImport(importText), [importText]);
  const resolvedImport = useMemo(() => parsed.items.map((it) => {
    const resolved = resolveImportedThemes(it.themes, categories);
    return { ...it, resolvedThemes: resolved.themes, themeWarnings: resolved.warnings };
  }), [parsed, categories]);
  const importWarnings = useMemo(() => {
    const list = [...parsed.warnings];
    resolvedImport.forEach((it) => { list.push(...it.themeWarnings); });
    return list;
  }, [parsed.warnings, resolvedImport]);

  function updateCard(key: number, field: 'title' | 'description' | 'prompt' | 'tools' | 'tags', value: string) {
    setCards((prev) => prev.map((c) => (c.key === key ? { ...c, [field]: value } : c)));
    setError('');
  }

  function toggleDraftTheme(key: number, themeId: string) {
    setCards((prev) => prev.map((c) => {
      if (c.key !== key) return c;
      const has = c.themes.includes(themeId);
      return { ...c, themes: has ? c.themes.filter((id) => id !== themeId) : [...c.themes, themeId] };
    }));
    setError('');
  }

  function addCard() {
    setCards((prev) => [...prev, newDraft()]);
  }

  function removeCard(key: number) {
    setCards((prev) => (prev.length <= 1 ? prev : prev.filter((c) => c.key !== key)));
  }

  async function submitSeries() {
    setAttempted(true);
    const invalid = cards.some((c) => !c.title.trim() || c.themes.length === 0 || !c.prompt.trim());
    if (invalid) {
      setError('Complétez les champs obligatoires signalés : titre, au moins un thème et texte du prompt.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const items = cards.map((c) => ({
        title: c.title.trim(),
        description: c.description.trim(),
        prompt: c.prompt.trim(),
        theme_ids: c.themes.map(Number),
        tags: parseList(c.tags),
        tools: parseList(c.tools),
      }));
      await onSubmitItems(items);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setImportText(text);
      setImportFileName(file.name);
      setImportError('');
    } catch {
      setImportError(`Impossible de lire le fichier ${file.name}.`);
    }
  }

  function downloadTemplate(kind: 'txt' | 'md' | 'json') {
    const templates = buildImportTemplates();
    const filenames = {
      txt: 'modele-import-prompts.txt',
      md: 'modele-import-prompts.md',
      json: 'modele-import-prompts.json',
    };
    const mimes = {
      txt: 'text/plain;charset=utf-8',
      md: 'text/markdown;charset=utf-8',
      json: 'application/json;charset=utf-8',
    };
    downloadFile(filenames[kind], templates[kind], mimes[kind]);
    show(`Modèle « ${filenames[kind]} » téléchargé`);
  }

  async function submitImport() {
    if (!resolvedImport.length) return;
    setImportBusy(true);
    setImportError('');
    try {
      const items = resolvedImport.map((it) => ({
        title: it.title,
        description: it.description,
        prompt: it.prompt,
        theme_ids: it.resolvedThemes.map((t) => t.id),
        tags: it.tags,
        tools: it.tools,
      }));
      await onSubmitItems(items);
    } catch (err) {
      setImportError(errMsg(err));
    } finally {
      setImportBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Ajouter plusieurs prompts" icon="library_add" maxWidthClass="max-w-4xl">
      {Toast}
      <p className="font-body text-body-sm text-on-surface-variant -mt-2">
        Ajoutez plusieurs prompts d'un coup : fiche par fiche, ou en collant une liste déjà rédigée.
      </p>

      <div className="inline-flex flex-wrap gap-1 p-1 rounded-full bg-surface-container-low" role="tablist" aria-label="Mode d'ajout multiple">
        <button
          type="button" role="tab" aria-selected={tab === 'series'}
          onClick={() => setTab('series')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-headline text-label-md transition-all ${tab === 'series' ? 'bg-surface-container-lowest text-primary shadow-card' : 'text-on-surface-variant hover:text-on-surface'}`}
        >
          <span className="material-symbols-outlined text-[16px]">view_agenda</span>Saisie en série
        </button>
        <button
          type="button" role="tab" aria-selected={tab === 'import'}
          onClick={() => setTab('import')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-headline text-label-md transition-all ${tab === 'import' ? 'bg-surface-container-lowest text-primary shadow-card' : 'text-on-surface-variant hover:text-on-surface'}`}
        >
          <span className="material-symbols-outlined text-[16px]">content_paste</span>Import rapide (texte / .md / JSON)
        </button>
      </div>

      {tab === 'series' && (
        <div role="tabpanel">
          <p className="font-body text-body-sm text-on-surface-variant mb-3">
            Chaque fiche crée un prompt dans la bibliothèque. Seuls le titre, au moins un thème et le texte du prompt sont obligatoires.
          </p>

          <div className="space-y-2.5">
            {cards.map((c, index) => {
              const themesInvalid = attempted && c.themes.length === 0;
              const titleInvalid = attempted && !c.title.trim();
              const promptInvalid = attempted && !c.prompt.trim();
              return (
                <section key={c.key} className="rounded-2xl border border-surface-container-high bg-surface-container-lowest/60 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-headline text-label-sm uppercase tracking-wider text-primary">Prompt {index + 1}</span>
                    <button
                      type="button"
                      onClick={() => removeCard(c.key)}
                      disabled={cards.length <= 1}
                      aria-label="Retirer ce prompt" title="Retirer ce prompt"
                      className="w-7 h-7 rounded-full flex items-center justify-center text-outline hover:bg-error-container hover:text-error transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="sm:col-span-2">
                      <StitchInput
                        value={c.title}
                        onChange={(e) => updateCard(c.key, 'title', e.target.value)}
                        maxLength={120}
                        placeholder="Titre * — ex : Reformuler un e-mail professionnel…"
                        className={titleInvalid ? '!bg-error-container/40 ring-1 ring-error' : ''}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <span className="block font-headline text-label-sm text-on-surface-variant uppercase tracking-wider mb-1">
                        Thèmes * <span className="normal-case tracking-normal font-body font-medium text-outline">(un ou plusieurs)</span>
                      </span>
                      <div
                        className={`flex flex-wrap gap-1.5 rounded-xl p-0.5 ${themesInvalid ? 'ring-2 ring-error/40' : ''}`}
                        role="group"
                        aria-label={`Thèmes du prompt ${index + 1}`}
                      >
                        {categories.map((cat) => {
                          const meta = categoryMeta(cat);
                          const selected = c.themes.includes(String(cat.id));
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => toggleDraftTheme(c.key, String(cat.id))}
                              aria-pressed={selected}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border-[1.5px] font-headline text-[11px] transition-all ${meta.cls} ${
                                selected ? 'border-secondary ring-2 ring-secondary/15' : 'border-transparent opacity-75 hover:opacity-100'
                              }`}
                            >
                              <span className="material-symbols-outlined text-[14px]">{meta.icon}</span>{cat.label}
                              {selected && <span className="material-symbols-outlined filled text-[14px]">check_circle</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <StitchInput
                        value={c.tools}
                        onChange={(e) => updateCard(c.key, 'tools', e.target.value)}
                        placeholder="Outils (facultatif) — ChatGPT, Copilot…"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <StitchInput
                        value={c.description}
                        onChange={(e) => updateCard(c.key, 'description', e.target.value)}
                        placeholder="Description (conseillé) — À quoi ça sert ? Quand l'utiliser ?"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <StitchTextarea
                        rows={4}
                        value={c.prompt}
                        onChange={(e) => updateCard(c.key, 'prompt', e.target.value)}
                        placeholder="Le prompt * — Écrivez le prompt… (mettez [entre crochets] ce qui doit être adapté)"
                        className={promptInvalid ? '!bg-error-container/40 ring-1 ring-error' : ''}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <StitchInput
                        value={c.tags}
                        onChange={(e) => updateCard(c.key, 'tags', e.target.value)}
                        placeholder="Tags (facultatif) — courrier, relance, usager…"
                      />
                    </div>
                  </div>
                </section>
              );
            })}
          </div>

          <button
            type="button"
            onClick={addCard}
            className="mt-2.5 w-full py-2.5 px-4 inline-flex items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-primary-fixed-dim text-primary font-headline text-label-md hover:bg-primary-fixed/30 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>Ajouter un autre prompt
          </button>

          {error && <div className="mt-3"><StitchAlert kind="error">{error}</StitchAlert></div>}

          <div className="flex items-center justify-end gap-2 flex-wrap mt-3 pt-3 border-t border-surface-container-low">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-full font-headline text-label-md text-on-surface-variant hover:bg-surface-container transition-colors">
              Annuler
            </button>
            <PrimaryButton icon="publish" onClick={submitSeries} disabled={busy}>
              {busy ? 'Enregistrement…' : `Publier ${cards.length} prompt${cards.length > 1 ? 's' : ''}`}
            </PrimaryButton>
          </div>
        </div>
      )}

      {tab === 'import' && (
        <div role="tabpanel">
          <div className="rounded-xl border border-surface-container-high bg-[#f4f7ff] p-3.5 mb-3 font-body text-body-sm text-on-surface-variant leading-relaxed">
            <strong className="font-headline text-label-md text-on-surface">Format texte simple</strong> — un nouveau prompt commence par une ligne <code className="px-1 rounded bg-surface-container-high text-primary font-mono text-[11px]">### Titre</code>.
            Les champs Thèmes (un ou plusieurs, séparés par des virgules), Description, Tags et Outils sont facultatifs (thème par défaut : Autre). Tout ce qui suit la ligne <code className="px-1 rounded bg-surface-container-high text-primary font-mono text-[11px]">---</code> est le texte du prompt.
            <pre className="mt-2 mb-1.5 p-3 rounded-lg border border-surface-container-high bg-surface-container-lowest text-[11px] leading-relaxed font-mono text-on-surface whitespace-pre-wrap overflow-x-auto">{`### Résumer un document en 5 points
Thèmes: Synthèse, Analyse
Description: Dégage l'essentiel d'un rapport.
Tags: résumé, lecture
Outils: ChatGPT, Copilot
---
Résume le document suivant en 5 points clés :
[coller le document]`}</pre>
            <span className="block text-[11px] text-outline mt-1.5">
              Le format Markdown (<code>.md</code>) est aussi accepté : chaque prompt est dans une section <code>## Titre</code>, sa description dans un paragraphe et son texte dans un bloc de code clôturé. Lignes <code>Thèmes:</code> (plusieurs possibles), <code>Tags:</code> et <code>Outils:</code> facultatives.
            </span>
            <span className="block text-[11px] text-outline mt-1">
              Le format JSON est aussi accepté : un tableau d'objets avec les clés <code>titre</code>, <code>themes</code> (tableau), <code>description</code>, <code>prompt</code>, <code>tags</code>, <code>outils</code>.
            </span>
          </div>

          <div className="rounded-xl border border-surface-container-high bg-surface-container-lowest p-3 mb-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-0">
              <strong className="block font-headline text-label-md text-primary">Modèles prêts à l'emploi</strong>
              <span className="block font-body text-body-sm text-on-surface-variant">Téléchargez un modèle prérempli de deux exemples, adaptez-le puis rechargez-le ici.</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([
                ['txt', 'Modèle .txt'],
                ['md', 'Modèle .md'],
                ['json', 'Modèle JSON'],
              ] as const).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => downloadTemplate(kind)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-outline-variant/60 bg-surface-container-lowest text-primary hover:bg-surface-container-low font-headline text-label-md transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]">download</span>{label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-outline-variant/60 bg-surface-container-lowest text-primary hover:bg-surface-container-low font-headline text-label-md transition-colors cursor-pointer">
              <span className="material-symbols-outlined text-[16px]">upload_file</span>Charger un fichier (.txt, .md, .json)
              <input
                type="file"
                accept=".txt,.md,.markdown,.json,text/plain,text/markdown,application/json"
                className="hidden"
                onChange={handleFile}
              />
            </label>
            <button
              type="button"
              onClick={() => { setImportText(IMPORT_EXAMPLE); setImportFileName(''); setImportError(''); }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-on-surface-variant hover:bg-surface-container font-headline text-label-md transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">lightbulb</span>Insérer un exemple
            </button>
            <button
              type="button"
              onClick={() => { setImportText(''); setImportFileName(''); setImportError(''); }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-on-surface-variant hover:bg-surface-container font-headline text-label-md transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">clear_all</span>Vider
            </button>
            {importFileName && <span className="font-body text-body-sm text-on-surface-variant break-all">Fichier chargé : {importFileName}</span>}
          </div>

          <StitchField label="Texte ou JSON à importer">
            <textarea
              value={importText}
              onChange={(e) => { setImportText(e.target.value); setImportError(''); }}
              spellCheck={false}
              placeholder="Collez ici votre liste de prompts : l'aperçu des prompts détectés s'affiche ci-dessous…"
              className="w-full px-3.5 py-2.5 bg-surface-container-low rounded-lg font-mono text-[11.5px] leading-relaxed text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary/20 transition-all min-h-[170px]"
            />
          </StitchField>

          {importError && <div className="mt-3"><StitchAlert kind="error">{importError}</StitchAlert></div>}

          <div className="mt-3" aria-live="polite">
            {parsed.error && (
              <div className="rounded-xl bg-error-container text-on-error-container border border-error/20 px-3.5 py-2.5 font-body text-body-sm flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">error</span>{parsed.error}
              </div>
            )}

            {!parsed.error && importText.trim() !== '' && resolvedImport.length === 0 && (
              <div className="rounded-xl border border-warning/40 bg-warning-container text-on-warning-container px-3.5 py-2.5 font-body text-body-sm space-y-1">
                <p>Aucun prompt détecté. Vérifiez que chaque prompt commence par une ligne <strong>### Titre</strong> (ou utilisez le format Markdown / JSON).</p>
                {importWarnings.length > 0 && (
                  <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                    {importWarnings.map((w, i) => <li key={i}>{w}</li>)}
                  </ul>
                )}
              </div>
            )}

            {resolvedImport.length > 0 && (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                  <span className="inline-flex items-center gap-1.5 font-headline text-label-md text-primary">
                    <span className="material-symbols-outlined text-[18px] text-tertiary">task_alt</span>
                    {resolvedImport.length} prompt{resolvedImport.length > 1 ? 's' : ''} détecté{resolvedImport.length > 1 ? 's' : ''}
                  </span>
                  <span className="font-body text-[11px] text-outline">Vérifiez l'aperçu avant d'ajouter à la bibliothèque.</span>
                </div>
                {importWarnings.length > 0 && (
                  <div className="rounded-xl border border-warning/40 bg-warning-container text-on-warning-container px-3.5 py-2 mb-2 font-body text-[11.5px]">
                    <strong>Points à vérifier :</strong>
                    <ul className="list-disc pl-5 mt-1 space-y-0.5">
                      {importWarnings.map((w, i) => <li key={i}>{w}</li>)}
                    </ul>
                  </div>
                )}
                <div className="space-y-2 max-h-[32vh] overflow-y-auto pr-1">
                  {resolvedImport.map((it, i) => (
                    <div key={i} className="rounded-xl border border-surface-container-high bg-surface-container-low px-3 py-2.5 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="w-5 h-5 rounded-full bg-primary text-on-primary inline-flex items-center justify-center font-headline text-[9.5px] font-bold shrink-0">{i + 1}</span>
                        <span className="font-headline text-label-md font-bold text-on-surface">{it.title}</span>
                        {it.resolvedThemes.length > 0
                          ? it.resolvedThemes.map((t) => <CategoryBadge key={t.id} category={t} />)
                          : <CategoryBadge category={null} />}
                      </div>
                      {it.description && <p className="font-body text-body-sm text-on-surface-variant">{it.description}</p>}
                      <div className="font-body text-[11.5px] text-on-surface-variant line-clamp-2 whitespace-pre-line">
                        <PromptRichText text={it.prompt} />
                      </div>
                      {(it.tags.length > 0 || it.tools.length > 0) && (
                        <div className="flex flex-wrap gap-1">
                          {it.tags.slice(0, 6).map((t) => (
                            <span key={`t-${t}`} className="inline-flex items-center px-2 py-0.5 rounded-full bg-surface-container-lowest font-body text-[10.5px] text-on-surface-variant">#{t}</span>
                          ))}
                          {it.tools.slice(0, 4).map((t) => (
                            <span key={`o-${t}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container-lowest font-headline text-[10.5px] text-on-surface-variant">
                              <span className="material-symbols-outlined text-[12px] text-secondary">auto_awesome</span>{t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 flex-wrap mt-3 pt-3 border-t border-surface-container-low">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-full font-headline text-label-md text-on-surface-variant hover:bg-surface-container transition-colors">
              Annuler
            </button>
            <PrimaryButton icon="publish" onClick={submitImport} disabled={importBusy || resolvedImport.length === 0}>
              {importBusy
                ? 'Enregistrement…'
                : resolvedImport.length > 1
                  ? `Ajouter ${resolvedImport.length} prompts`
                  : resolvedImport.length === 1
                    ? 'Ajouter 1 prompt'
                    : 'Ajouter les prompts'}
            </PrimaryButton>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ─────────────────────────── Page Bibliothèque de prompts ───────────────────────────

export default function Prompts() {
  const { user } = useAuth();
  const { summary, refresh } = useGamification();
  const { show, Toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [tool, setTool] = useState('');
  const [sort, setSort] = useState<'recent' | 'copies' | 'alpha'>('recent');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [tagFilter, setTagFilter] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [detailId, setDetailId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Prompt | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);

  const hasAnyRole = (user?.roles?.length || 0) > 0;
  const canManage = (p: Prompt) => hasAnyRole || p.created_by === user?.id;

  async function loadPrompts(silent = false) {
    if (!silent) setLoading(true);
    setError('');
    try {
      const data = await getLibraryPrompts();
      setPrompts(data);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadPrompts();
    getThemes({ scope: 'prompt' }).then(setThemes).catch(() => {});
  }, []);

  // Ouverture directe d'un prompt depuis l'accueil (état de navigation).
  useEffect(() => {
    const openId = (location.state as { openPromptId?: number } | null)?.openPromptId;
    if (!openId) return;
    setDetailId(openId);
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate]);

  // Raccourci clavier « / » : ouvre le cartouche de filtres et focus la recherche.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const tag = t?.tagName;
      if (e.key === 'Escape') {
        if (document.activeElement === searchRef.current && search) setSearch('');
        return;
      }
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      setFiltersOpen(true);
      setTimeout(() => searchRef.current?.focus(), 0);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [search]);

  const categories = useMemo(() => {
    const map = new Map<number, Theme>();
    themes.forEach((t) => map.set(t.id, t));
    prompts.forEach((p) => {
      (p.themes || []).forEach((t) => { if (!map.has(t.id)) map.set(t.id, t); });
    });
    return [...map.values()].sort((a, b) => (a.position || 0) - (b.position || 0) || a.id - b.id);
  }, [themes, prompts]);

  const allTools = useMemo(() => (
    [...new Set([...TOOLS, ...prompts.flatMap((p) => p.tools || [])])]
  ), [prompts]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    prompts.forEach((p) => {
      const list = p.themes || [];
      if (!list.length) counts.__none__ = (counts.__none__ || 0) + 1;
      else list.forEach((t) => { counts[t.slug] = (counts[t.slug] || 0) + 1; });
    });
    return counts;
  }, [prompts]);

  const filtered = useMemo(() => {
    const tokens = norm(search).trim().split(/\s+/).filter(Boolean);
    const list = prompts.filter((p) => {
      if (category !== 'all') {
        if (category === '__none__') {
          if ((p.themes || []).length) return false;
        } else if (!(p.themes || []).some((t) => t.slug === category)) return false;
      }
      if (tool && !(p.tools || []).includes(tool)) return false;
      if (favoritesOnly && !p.favorite) return false;
      if (tagFilter && !(p.tags || []).some((t) => norm(t) === norm(tagFilter))) return false;
      if (tokens.length) {
        const hay = norm([
          p.title, p.description, p.prompt,
          ...(p.tags || []), ...(p.tools || []),
          ...(p.themes || []).map((t) => t.label), p.created_by_name,
        ].join(' '));
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    });
    if (sort === 'copies') {
      list.sort((a, b) => (b.copies - a.copies) || (new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) || a.id - b.id);
    } else if (sort === 'alpha') {
      list.sort((a, b) => a.title.localeCompare(b.title, 'fr'));
    } else {
      list.sort((a, b) => (new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) || a.id - b.id);
    }
    return list;
  }, [prompts, search, category, tool, favoritesOnly, tagFilter, sort]);

  const hasActiveFilters = Boolean(
    search.trim() || category !== 'all' || tool || favoritesOnly || tagFilter || sort !== 'recent'
  );
  const favoritesCount = prompts.filter((p) => p.favorite).length;

  const resultLabel = filtered.length === prompts.length
    ? `${prompts.length} prompt${prompts.length > 1 ? 's' : ''}`
    : `${filtered.length} prompt${filtered.length > 1 ? 's' : ''} sur ${prompts.length}`;

  const topPrompts = useMemo(() => (
    [...prompts]
      .sort((a, b) => (b.copies - a.copies) || (new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) || a.id - b.id)
      .slice(0, 3)
  ), [prompts]);

  const detail = detailId != null ? (prompts.find((p) => p.id === detailId) || null) : null;

  function resetFiltersState() {
    setSearch('');
    setCategory('all');
    setTool('');
    setSort('recent');
    setFavoritesOnly(false);
    setTagFilter('');
  }

  function resetFilters() {
    resetFiltersState();
  }

  function openForm(p: Prompt | null) {
    setEditing(p);
    setFormOpen(true);
  }

  function toggleTagFilter(tag: string) {
    setTagFilter((prev) => (norm(prev) === norm(tag) ? '' : tag));
  }

  async function savePrompt(payload: Record<string, unknown>) {
    if (editing) {
      await updateLibraryPrompt(editing.id, payload);
      setFormOpen(false);
      setEditing(null);
      await loadPrompts(true);
      show('Prompt modifié');
      return;
    }
    await createLibraryPrompt(payload);
    setFormOpen(false);
    setEditing(null);
    resetFiltersState();
    await loadPrompts(true);
    try {
      const after = await refresh();
      const delta = (after?.points ?? 0) - (summary?.points ?? 0);
      show(delta > 0 ? `Prompt ajouté à la bibliothèque ! · +${delta} pts` : 'Prompt ajouté à la bibliothèque !');
    } catch {
      show('Prompt ajouté à la bibliothèque !');
    }
  }

  async function saveBulk(items: Record<string, unknown>[]) {
    const res = await createLibraryPromptsBulk(items);
    setBulkOpen(false);
    resetFiltersState();
    await loadPrompts(true);
    try {
      const after = await refresh();
      const delta = (after?.points ?? 0) - (summary?.points ?? 0);
      const added = res.count === 1 ? '1 prompt ajouté' : `${res.count} prompts ajoutés`;
      show(`${added} à la bibliothèque !${delta > 0 ? ` · +${delta} pts` : ''}`);
    } catch {
      show(res.count === 1 ? '1 prompt ajouté à la bibliothèque !' : `${res.count} prompts ajoutés à la bibliothèque !`);
    }
  }

  async function copyPrompt(p: Prompt) {
    const ok = await copyTextToClipboard(p.prompt);
    if (!ok) {
      show('Copie automatique impossible : ouvrez « Voir » pour sélectionner le texte.');
      return;
    }
    try {
      const res = await registerLibraryPromptCopy(p.id);
      setPrompts((prev) => prev.map((x) => (x.id === p.id ? { ...x, copies: res.copies } : x)));
    } catch { /* la copie reste utile même si le compteur n'est pas enregistré */ }
    show('Prompt copié dans le presse-papiers !');
  }

  async function toggleFavorite(p: Prompt) {
    try {
      const res = await toggleLibraryPromptFavorite(p.id);
      setPrompts((prev) => prev.map((x) => (x.id === p.id ? { ...x, favorite: res.favorite } : x)));
      show(res.favorite ? 'Ajouté à vos favoris' : 'Retiré de vos favoris');
    } catch (e) {
      show(errMsg(e));
    }
  }

  async function removePrompt(p: Prompt) {
    if (!window.confirm(`Supprimer définitivement le prompt « ${p.title} » ?`)) return;
    try {
      await deleteLibraryPrompt(p.id);
      setDetailId(null);
      setPrompts((prev) => prev.filter((x) => x.id !== p.id));
      show('Prompt supprimé');
    } catch (e) {
      show(errMsg(e));
    }
  }

  return (
    <div className="w-full max-w-7xl mx-auto px-4 lg:px-6 py-6 flex flex-col gap-6">
      {Toast}

      {/* Bandeau titre */}
      <SectionCard className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 bg-primary-fixed text-on-primary-fixed-variant rounded-full font-headline text-label-sm uppercase tracking-wider">Boîte à outils IA</span>
            <span className="flex items-center gap-1 font-headline text-label-sm text-tertiary">
              <span className="w-1.5 h-1.5 rounded-full bg-tertiary-fixed-dim" />
              {prompts.length} prompt{prompts.length > 1 ? 's' : ''} partagé{prompts.length > 1 ? 's' : ''} · accessible{prompts.length > 1 ? 's' : ''} à tous
            </span>
          </div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary tracking-tight mt-1">Bibliothèque de prompts</h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            Trouvez le bon prompt en quelques secondes, copiez-le et adaptez-le à votre besoin. Partagez aussi les vôtres avec le réseau des IAmbassadeurs d'Ivry.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row md:flex-col xl:flex-row gap-2 shrink-0">
          <PrimaryButton icon="add_circle" onClick={() => openForm(null)} className="py-2.5 px-5">
            Ajouter un prompt
          </PrimaryButton>
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full border border-outline-variant/60 bg-surface-container-lowest text-primary hover:bg-surface-container-low font-headline text-label-md transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">library_add</span>Ajouter plusieurs prompts
          </button>
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Colonne principale (même largeur que la Base documentaire : 8/12) */}
        <section className="xl:col-span-8 flex flex-col gap-5 min-w-0">
          {/* Cartouche recherche & filtres, replié par défaut */}
          <SectionCard className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => setFiltersOpen((v) => !v)}
                  aria-expanded={filtersOpen}
                  aria-controls="prompts-filters"
                  className="flex items-center gap-2 text-left"
                >
                  <span className="material-symbols-outlined text-primary text-[20px]">filter_list</span>
                  <span className="font-headline text-headline-sm text-on-surface">Filtrer les prompts</span>
                  <span className={`material-symbols-outlined text-[24px] text-primary transition-transform ${filtersOpen ? 'rotate-180' : ''}`}>arrow_drop_down</span>
                </button>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="font-body text-body-sm text-outline hover:text-primary transition-colors"
                  >
                    Réinitialiser
                  </button>
                )}
              </div>
              <span className="font-body text-body-sm text-on-surface-variant whitespace-nowrap" aria-live="polite">{resultLabel}</span>
            </div>

            {filtersOpen && (
              <div id="prompts-filters" className="mt-4 pt-4 border-t border-surface-container-low flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[220px]">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[18px]">search</span>
                    <input
                      ref={searchRef}
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Rechercher un besoin, un mot-clé, un outil… (ex. résumé, courrier, tableau)"
                      aria-label="Rechercher un prompt"
                      className="w-full pl-9 pr-9 py-2 bg-surface-container-low rounded-full font-body text-body-sm text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary/20 transition-all"
                    />
                    {search ? (
                      <button
                        type="button"
                        onClick={() => { setSearch(''); searchRef.current?.focus(); }}
                        aria-label="Effacer la recherche" title="Effacer"
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-outline hover:bg-surface-container"
                      >
                        <span className="material-symbols-outlined text-[17px]">close</span>
                      </button>
                    ) : (
                      <kbd className="absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 border border-outline-variant rounded bg-surface-container-lowest font-body text-[10px] text-outline pointer-events-none">/</kbd>
                    )}
                  </div>
                  <StitchSelect
                    className="!w-auto !py-1.5 !rounded-full !bg-surface-container-low"
                    value={tool}
                    onChange={(e) => setTool(e.target.value)}
                    aria-label="Filtrer par outil conseillé"
                  >
                    <option value="">Tous les outils</option>
                    {allTools.map((t) => <option key={t} value={t}>{t}</option>)}
                  </StitchSelect>
                  <StitchSelect
                    className="!w-auto !py-1.5 !rounded-full !bg-surface-container-low"
                    value={sort}
                    onChange={(e) => setSort(e.target.value as 'recent' | 'copies' | 'alpha')}
                    aria-label="Trier les prompts"
                  >
                    <option value="recent">Plus récents</option>
                    <option value="copies">Les plus copiés</option>
                    <option value="alpha">A → Z</option>
                  </StitchSelect>
                </div>

                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrer par thème">
                  <button
                    type="button"
                    onClick={() => setCategory('all')}
                    aria-pressed={category === 'all'}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-headline text-label-md transition-colors ${
                      category === 'all' ? 'bg-primary text-on-primary shadow-sm' : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">apps</span>Toutes
                    <span className={`inline-flex items-center justify-center min-w-[17px] h-[17px] px-1 rounded-full text-[9.5px] font-bold ${category === 'all' ? 'bg-white/25 text-on-primary' : 'bg-white/80 text-on-surface-variant'}`}>{prompts.length}</span>
                  </button>
                  {categories.map((cat) => {
                    const meta = categoryMeta(cat);
                    const n = categoryCounts[cat.slug] || 0;
                    const active = category === cat.slug;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.slug)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-headline text-label-md transition-colors ${
                          active ? 'bg-primary text-on-primary shadow-sm' : `bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface ${n === 0 ? 'opacity-50' : ''}`
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]">{meta.icon}</span>{cat.label}
                        <span className={`inline-flex items-center justify-center min-w-[17px] h-[17px] px-1 rounded-full text-[9.5px] font-bold ${active ? 'bg-white/25 text-on-primary' : 'bg-white/80 text-on-surface-variant'}`}>{n}</span>
                      </button>
                    );
                  })}
                  {(categoryCounts.__none__ || 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => setCategory('__none__')}
                      aria-pressed={category === '__none__'}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-headline text-label-md transition-colors ${
                        category === '__none__' ? 'bg-primary text-on-primary shadow-sm' : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]">sell</span>Sans thème
                      <span className={`inline-flex items-center justify-center min-w-[17px] h-[17px] px-1 rounded-full text-[9.5px] font-bold ${category === '__none__' ? 'bg-white/25 text-on-primary' : 'bg-white/80 text-on-surface-variant'}`}>{categoryCounts.__none__}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap pt-3 border-t border-surface-container-low">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setFavoritesOnly((v) => !v)}
                      aria-pressed={favoritesOnly}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-headline text-label-md transition-colors border ${
                        favoritesOnly
                          ? 'bg-warning-container text-on-warning-container border-warning/40'
                          : 'bg-surface-container-low text-on-surface-variant border-transparent hover:bg-surface-container'
                      }`}
                    >
                      <span className={`material-symbols-outlined text-[16px] ${favoritesOnly ? 'filled text-[#d97706]' : ''}`}>star</span>
                      Mes favoris
                      <span className="text-[9.5px] font-bold opacity-80">{favoritesCount}</span>
                    </button>
                    {tagFilter && (
                      <button
                        type="button"
                        onClick={() => setTagFilter('')}
                        title="Retirer ce filtre de tag"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-full border border-secondary-fixed-dim bg-secondary-fixed text-on-secondary-fixed-variant font-headline text-label-md hover:brightness-95"
                      >
                        <span className="material-symbols-outlined text-[14px]">sell</span>Tag : #{tagFilter}
                        <span className="material-symbols-outlined text-[14px]">close</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </SectionCard>

          {error && <StitchAlert kind="error">{error}</StitchAlert>}

          {loading ? (
            <StitchSpinner />
          ) : filtered.length === 0 ? (
            <SectionCard className="p-10 flex flex-col items-center gap-2 text-center border border-dashed border-outline-variant">
              <span className="material-symbols-outlined text-[40px] text-outline">{prompts.length ? 'search_off' : 'terminal'}</span>
              <h3 className="font-headline text-headline-sm text-on-surface">
                {prompts.length ? 'Aucun prompt pour ces critères' : 'Aucun prompt partagé pour le moment'}
              </h3>
              <p className="font-body text-body-sm text-on-surface-variant max-w-md">
                {prompts.length
                  ? 'Essayez un autre mot-clé, un autre thème, ou réinitialisez les filtres pour revoir toute la bibliothèque.'
                  : 'Soyez le premier à partager un prompt utile pour le réseau des IAmbassadeurs.'}
              </p>
              {prompts.length ? (
                <PrimaryButton icon="restart_alt" onClick={resetFilters} className="mt-2">Réinitialiser les filtres</PrimaryButton>
              ) : (
                <PrimaryButton icon="add_circle" onClick={() => openForm(null)} className="mt-2">Ajouter le premier prompt</PrimaryButton>
              )}
            </SectionCard>
          ) : (
            <div className="flex flex-col gap-3.5">
              {filtered.map((p) => (
                <article key={p.id} className="bg-surface-container-lowest rounded-2xl p-4 shadow-card hover:shadow-card-hover border border-[#eef2fb] transition-shadow flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    {p.themes.length > 0
                      ? p.themes.map((t) => <CategoryBadge key={t.id} category={t} />)
                      : <CategoryBadge category={null} />}
                    <span className="inline-flex items-center gap-1.5 font-body text-[11px] text-outline whitespace-nowrap">
                      <Avatar name={p.created_by_name} size={20} userId={p.created_by} v={p.created_by_avatar_v ?? undefined} />
                      {p.created_by_name}
                      <span className="text-outline-variant">•</span>
                      {timeAgo(p.created_at)}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(p)}
                      aria-label={p.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                      aria-pressed={p.favorite}
                      title={p.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                      className={`ml-auto w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                        p.favorite
                          ? 'text-warning hover:bg-warning-container hover:text-on-warning'
                          : 'text-on-surface-variant hover:text-warning hover:bg-surface-container-low'
                      }`}
                    >
                      <span className={`material-symbols-outlined text-[20px] ${p.favorite ? 'filled' : ''}`}>star</span>
                    </button>
                  </div>

                  <h3 className="font-headline text-headline-sm text-on-surface">
                    <button type="button" onClick={() => setDetailId(p.id)} className="text-left hover:text-secondary transition-colors">
                      {p.title}
                    </button>
                  </h3>

                  {p.description && <p className="font-body text-body-sm text-on-surface-variant">{p.description}</p>}

                  <button
                    type="button"
                    onClick={() => setDetailId(p.id)}
                    aria-label={`Voir le prompt complet : ${p.title}`}
                    className="text-left bg-[#f4f7ff] border-l-[3px] border-primary-fixed-dim rounded-lg px-3 py-2 text-[12.5px] leading-relaxed text-on-surface-variant hover:bg-[#eaf1ff] transition-colors"
                  >
                    <span className="line-clamp-3 whitespace-pre-line"><PromptRichText text={p.prompt} /></span>
                  </button>

                  {(p.tags.length > 0 || p.tools.length > 0) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {p.tags.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleTagFilter(t)}
                          title="Filtrer sur ce tag"
                          className="inline-flex items-center h-[22px] px-2 rounded-full bg-surface-container-low font-body text-[10.5px] text-on-surface-variant hover:bg-secondary-fixed hover:text-on-secondary-fixed-variant transition-colors"
                        >
                          #{t}
                        </button>
                      ))}
                      {p.tools.map((t) => (
                        <span key={t} className="inline-flex items-center gap-1 h-[22px] px-2 rounded-full bg-surface-container-low font-headline text-label-sm text-on-surface-variant">
                          <span className="material-symbols-outlined text-[12px] text-secondary">auto_awesome</span>{t}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 flex-wrap pt-2.5 border-t border-surface-container-low">
                    <span className="inline-flex items-center gap-1 font-body text-[11px] text-outline" title={`${p.copies} copie${p.copies > 1 ? 's' : ''}`}>
                      <span className="material-symbols-outlined text-[15px]">content_copy</span>
                      {p.copies} copie{p.copies > 1 ? 's' : ''}
                    </span>
                    <div className="flex items-center gap-1.5 ml-auto flex-wrap">
                      <button
                        type="button"
                        onClick={() => setDetailId(p.id)}
                        className="px-3 py-1.5 rounded-full font-headline text-label-md text-on-surface-variant hover:bg-surface-container transition-colors"
                      >
                        Voir
                      </button>
                      <PrimaryButton icon="content_copy" onClick={() => copyPrompt(p)} className="!px-4 !py-1.5">
                        Copier le prompt
                      </PrimaryButton>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Colonne latérale (4/12 comme la Base documentaire) */}
        <aside className="xl:col-span-4 flex flex-col gap-6">
          <SectionCard className="p-5">
            <h2 className="font-headline text-headline-sm text-primary flex items-center gap-2 mb-3">
              <span className="material-symbols-outlined text-secondary text-[19px]">auto_awesome</span>En 1 minute
            </h2>
            <ol className="flex flex-col gap-3">
              {[
                ['Cherchez par besoin', 'Un mot-clé, un thème ou un tag : la liste se filtre instantanément.'],
                ['Copiez le prompt', 'Le bouton « Copier le prompt » place tout le texte dans votre presse-papiers.'],
                ['Adaptez les crochets', 'Remplacez les éléments surlignés entre [crochets] par votre contenu, puis envoyez à l\'IA.'],
              ].map(([title, text], i) => (
                <li key={title} className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-primary-fixed text-primary inline-flex items-center justify-center font-headline text-[10.5px] font-bold shrink-0 mt-0.5">{i + 1}</span>
                  <span className="min-w-0">
                    <strong className="block font-headline text-label-md text-on-surface">{title}</strong>
                    <span className="block font-body text-[11.5px] leading-snug text-on-surface-variant mt-0.5">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </SectionCard>

          {topPrompts.length > 0 && topPrompts[0].copies > 0 && (
            <SectionCard className="p-5">
              <h2 className="font-headline text-headline-sm text-primary flex items-center gap-2 mb-3">
                <span className="material-symbols-outlined text-secondary text-[19px]">trending_up</span>Les plus copiés
              </h2>
              <div className="flex flex-col gap-1">
                {topPrompts.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setDetailId(p.id)}
                    title="Voir le prompt"
                    className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-surface-container-low transition-colors text-left"
                  >
                    <span className={`w-6 h-6 rounded-full text-on-secondary inline-flex items-center justify-center font-headline text-[10.5px] font-bold shrink-0 ${i === 0 ? 'bg-primary' : i === 1 ? 'bg-secondary' : 'bg-secondary/70'}`}>{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-headline text-label-md text-on-surface truncate">{p.title}</span>
                      <span className="block font-body text-[11px] text-outline">{p.copies} copie{p.copies > 1 ? 's' : ''}</span>
                    </span>
                  </button>
                ))}
              </div>
            </SectionCard>
          )}

          <SectionCard className="p-5 flex flex-col gap-2.5">
            <h2 className="font-headline text-headline-sm text-primary flex items-center gap-2 mb-0.5">
              <span className="material-symbols-outlined text-secondary text-[19px]">verified_user</span>Bon à savoir
            </h2>
            <div className="flex items-start gap-2">
              <span className="material-symbols-outlined text-[17px] text-tertiary mt-0.5">shield</span>
              <p className="font-body text-[11.5px] leading-snug text-on-surface-variant">Relisez toujours les réponses générées par l'IA avant de les utiliser : chiffres, références et données personnelles doivent être vérifiés.</p>
            </div>
            <div className="flex items-start gap-2">
              <span className="material-symbols-outlined text-[17px] text-tertiary mt-0.5">group</span>
              <p className="font-body text-[11.5px] leading-snug text-on-surface-variant">Un prompt qui fonctionne bien pour vous ? Ajoutez-le à la bibliothèque pour faire gagner du temps à vos collègues.</p>
            </div>
          </SectionCard>
        </aside>
      </div>

      {/* Modale détail */}
      <Modal open={!!detail} onClose={() => setDetailId(null)} title="Détail du prompt" icon="terminal" maxWidthClass="max-w-2xl">
        {detail && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                {detail.themes.length > 0
                  ? detail.themes.map((t) => <CategoryBadge key={t.id} category={t} />)
                  : <CategoryBadge category={null} />}
                <span className="inline-flex items-center gap-1.5 font-body text-[11px] text-outline whitespace-nowrap">
                  <Avatar name={detail.created_by_name} size={20} userId={detail.created_by} v={detail.created_by_avatar_v ?? undefined} />
                  {detail.created_by_name}
                  <span className="text-outline-variant">•</span>
                  {timeAgo(detail.created_at)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => toggleFavorite(detail)}
                aria-label={detail.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                aria-pressed={detail.favorite}
                title={detail.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                  detail.favorite ? 'text-warning hover:bg-warning-container hover:text-on-warning' : 'text-on-surface-variant hover:text-warning hover:bg-surface-container-low'
                }`}
              >
                <span className={`material-symbols-outlined text-[20px] ${detail.favorite ? 'filled' : ''}`}>star</span>
              </button>
            </div>

            <h2 className="font-headline text-headline-md font-bold text-on-surface leading-snug">{detail.title}</h2>
            {detail.description && <p className="font-body text-body-md text-on-surface-variant">{detail.description}</p>}

            <div className="rounded-xl overflow-hidden border border-surface-container-high bg-[#f4f7ff]">
              <div className="flex items-center gap-1.5 px-3.5 py-2 bg-[#eef4ff] border-b border-[#e0eaff] font-headline text-label-sm uppercase tracking-wider text-primary">
                <span className="material-symbols-outlined text-[16px]">terminal</span>Le prompt
              </div>
              <div className="px-4 py-3.5 font-body text-body-md text-on-surface whitespace-pre-wrap break-words max-h-[44vh] overflow-y-auto leading-relaxed">
                <PromptRichText text={detail.prompt} />
              </div>
              {hasVars(detail.prompt) && (
                <p className="flex items-start gap-1.5 px-3.5 py-2 bg-warning-container/60 border-t border-warning/30 text-[11px] text-on-warning leading-snug">
                  <span className="material-symbols-outlined text-[15px] mt-px">lightbulb</span>
                  <span>Pensez à remplacer les éléments surlignés entre [crochets] par votre contenu avant d'envoyer le prompt à l'IA.</span>
                </p>
              )}
            </div>

            {(detail.tags.length > 0 || detail.tools.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {detail.tags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => { toggleTagFilter(t); setDetailId(null); }}
                    title="Filtrer sur ce tag"
                    className="inline-flex items-center h-[22px] px-2 rounded-full bg-surface-container-low font-body text-[10.5px] text-on-surface-variant hover:bg-secondary-fixed hover:text-on-secondary-fixed-variant transition-colors"
                  >
                    #{t}
                  </button>
                ))}
                {detail.tools.map((t) => (
                  <span key={t} className="inline-flex items-center gap-1 h-[22px] px-2 rounded-full bg-surface-container-low font-headline text-label-sm text-on-surface-variant">
                    <span className="material-symbols-outlined text-[12px] text-secondary">auto_awesome</span>{t}
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 flex-wrap pt-3 border-t border-surface-container-low">
              <span className="font-body text-[11px] text-outline leading-snug">
                {detail.copies} copie{detail.copies > 1 ? 's' : ''} · ajouté {timeAgo(detail.created_at)} par {detail.created_by_name}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap ml-auto">
                {canManage(detail) && (
                  <>
                    <button
                      type="button"
                      onClick={() => removePrompt(detail)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-headline text-label-md text-error hover:bg-error-container/50 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]">delete</span>Supprimer
                    </button>
                    <button
                      type="button"
                      onClick={() => { const p = detail; setDetailId(null); openForm(p); }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-headline text-label-md text-on-surface-variant hover:bg-surface-container transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]">edit</span>Modifier
                    </button>
                  </>
                )}
                <PrimaryButton icon="content_copy" onClick={() => copyPrompt(detail)}>
                  Copier le prompt
                </PrimaryButton>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {formOpen && (
        <PromptFormModal
          open={formOpen}
          prompt={editing}
          categories={categories}
          onClose={() => { setFormOpen(false); setEditing(null); }}
          onSubmit={savePrompt}
        />
      )}

      {bulkOpen && (
        <BulkModal
          open={bulkOpen}
          categories={categories}
          onClose={() => setBulkOpen(false)}
          onSubmitItems={saveBulk}
        />
      )}
    </div>
  );
}
