import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  createTheme, deleteTheme, deleteUser, getAiModels, getAudit, getMailLog, getPrompts, getSettings, getThemes, getUserGamification,
  getUsers, grantRole, revokeRole, testPrompt, updatePrompt, updateSettings, updateTheme, updateUserGamification,
} from '../api/endpoints';
import { errMsg } from '../api/client';
import {
  Avatar, GhostButton, Modal, PrimaryButton, SectionCard, StitchAlert, StitchField, StitchInput,
  StitchSelect, StitchSpinner, StitchTextarea, useToast,
} from '../components/stitch';
import type { AiResult, Theme, ThemeScope } from '../types';
import AdminAnnouncements from './AdminAnnouncements';
import AdminBacklog from './AdminBacklog';

const ROLES = [
  { key: 'admin', label: 'Admin' },
  { key: 'iambassadeur', label: 'IAmbassadeur' },
  { key: 'iaeclaireur', label: 'IA.Éclaireur' },
  { key: 'ianimateur', label: 'IAnimateur' },
];

const SCOPE_LABELS: Record<string, string> = {
  resource: 'Base documentaire',
  experiment: 'Expérimentations',
  risk: 'Risques',
  prompt: 'Prompts (thèmes)',
};

type TabKey = 'users' | 'prompts' | 'themes' | 'backlog' | 'announcements' | 'settings' | 'audit' | 'mails';

type UserSortKey = 'agent' | 'direction' | 'lastLogin';
type UserSort = { key: UserSortKey; dir: 'asc' | 'desc' } | null;
const NO_ROLE_FILTER = '__none__';

const normaliser = (value: unknown) => String(value ?? '').trim();

function comparerTexte(a: unknown, b: unknown) {
  return normaliser(a).localeCompare(normaliser(b), 'fr', { sensitivity: 'base', numeric: true });
}

function comparerValeurNullable(a: unknown, b: unknown, sens: number) {
  const av = normaliser(a);
  const bv = normaliser(b);
  if (!av && !bv) return 0;
  if (!av) return 1;
  if (!bv) return -1;
  return comparerTexte(av, bv) * sens;
}

function comparerUtilisateurs(a: any, b: any, sort: NonNullable<UserSort>) {
  const sens = sort.dir === 'asc' ? 1 : -1;

  if (sort.key === 'lastLogin') {
    const at = a.last_login_at ? new Date(a.last_login_at).getTime() : null;
    const bt = b.last_login_at ? new Date(b.last_login_at).getTime() : null;
    if (at === null && bt === null) return comparerTexte(a.display_name, b.display_name);
    if (at === null) return 1;
    if (bt === null) return -1;
    return (at - bt) * sens || comparerTexte(a.display_name, b.display_name);
  }

  if (sort.key === 'direction') {
    return comparerValeurNullable(a.direction, b.direction, sens)
      || comparerValeurNullable(a.service, b.service, sens)
      || comparerTexte(a.display_name, b.display_name);
  }

  return comparerTexte(a.display_name, b.display_name) * sens
    || comparerTexte(a.ad_username, b.ad_username) * sens;
}

function SortableTh({ label, column, sort, onSort, className = '' }: {
  label: string; column: UserSortKey; sort: UserSort; onSort: (key: UserSortKey) => void; className?: string;
}) {
  const active = sort?.key === column;
  const ariaSort: 'none' | 'ascending' | 'descending' = !active ? 'none' : sort?.dir === 'asc' ? 'ascending' : 'descending';
  return (
    <th className={`py-3.5 px-4 font-semibold ${className}`} scope="col" aria-sort={ariaSort}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className="inline-flex items-center gap-1 text-left hover:text-primary transition-colors"
        title={`Trier par ${label.toLowerCase()}`}
      >
        <span>{label}</span>
        {active && (
          <span className="material-symbols-outlined text-[15px] leading-none" aria-hidden="true">
            {sort?.dir === 'asc' ? 'arrow_downward' : 'arrow_upward'}
          </span>
        )}
      </button>
    </th>
  );
}

export default function Admin() {
  const [tab, setTab] = useState<TabKey>('users');
  const tabs: { key: TabKey; icon: string; label: string }[] = [
    { key: 'users', icon: 'group', label: 'Utilisateurs & Rôles' },
    { key: 'prompts', icon: 'psychology', label: 'Paramétrage Prompts IA' },
    { key: 'themes', icon: 'sell', label: 'Thèmes' },
    { key: 'backlog', icon: 'lightbulb', label: 'Backlog' },
    { key: 'announcements', icon: 'campaign', label: 'Annonces' },
    { key: 'settings', icon: 'tune', label: 'Paramètres Généraux & Footer' },
    { key: 'audit', icon: 'receipt_long', label: "Journal d'Audit" },
    { key: 'mails', icon: 'outgoing_mail', label: 'Mails envoyés' },
  ];

  return (
    <div>
      {/* Bannière système */}
      <div className="w-full bg-surface-container-low px-4 sm:px-6 lg:px-8 py-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center text-on-primary shadow-sm">
              <span className="material-symbols-outlined text-[26px]">admin_panel_settings</span>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary tracking-tight">Console d'Administration</h1>
                <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-headline text-label-sm font-semibold tracking-wide uppercase">Accès Réservé</span>
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">Direction des Systèmes d'Information • Ville d'Ivry-sur-Seine</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-2 bg-surface-container-lowest rounded-xl shadow-card">
              <span className="w-2.5 h-2.5 rounded-full bg-tertiary-fixed-dim animate-pulse" />
              <div className="flex flex-col">
                <span className="font-headline text-label-sm text-outline">Passerelle AD APM</span>
                <span className="font-headline text-label-md text-on-surface font-semibold">Fédération des comptes</span>
              </div>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 bg-surface-container-lowest rounded-xl shadow-card">
              <span className="material-symbols-outlined text-primary-container text-[20px]">security</span>
              <div className="flex flex-col">
                <span className="font-headline text-label-sm text-outline">Audit Log Actif</span>
                <span className="font-headline text-label-md text-on-surface font-semibold">Traçabilité nominative</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Onglets */}
      <div className="w-full bg-surface-container-lowest shadow-sm sticky top-16 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex space-x-1 sm:space-x-4 overflow-x-auto py-2.5" aria-label="Onglets d'administration">
            {tabs.map(({ key, icon, label }) => (
              <button
                key={key}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-full font-headline text-label-md transition-all whitespace-nowrap ${tab === key ? 'bg-primary-container text-on-primary-container font-semibold shadow-sm' : 'text-on-surface-variant hover:bg-surface-container'}`}
                onClick={() => setTab(key)} type="button"
              >
                <span className="material-symbols-outlined text-[18px]">{icon}</span>
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        {tab === 'users' && <UsersTab />}
        {tab === 'prompts' && <PromptsTab />}
        {tab === 'themes' && <ThemesTab />}
        {tab === 'backlog' && <AdminBacklog />}
        {tab === 'announcements' && <AdminAnnouncements />}
        {tab === 'settings' && <SettingsTab />}
        {tab === 'audit' && <AuditTab />}
        {tab === 'mails' && <MailLogTab />}
      </div>
    </div>
  );
}

// ── Onglet Utilisateurs & rôles ──

function UsersTab() {
  const { show, Toast } = useToast();
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [sort, setSort] = useState<UserSort>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toDelete, setToDelete] = useState<any>(null);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [gamifUser, setGamifUser] = useState<any>(null);
  const [gamifData, setGamifData] = useState<any>(null);
  const [gamifVisible, setGamifVisible] = useState(true);
  const [gamifAdjustment, setGamifAdjustment] = useState('0');
  const [gamifBusy, setGamifBusy] = useState(false);

  async function load() {
    setLoading(true);
    try { setUsers(await getUsers({ search: search || undefined })); }
    catch (e) { setError(errMsg(e)); } finally { setLoading(false); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [search]);

  const filtered = useMemo(
    () => users.filter((u) => {
      if (!roleFilter) return true;
      if (roleFilter === NO_ROLE_FILTER) return !u.roles?.length;
      return u.roles?.includes(roleFilter);
    }),
    [users, roleFilter]
  );

  const visible = useMemo(
    () => sort ? [...filtered].sort((a, b) => comparerUtilisateurs(a, b, sort)) : filtered,
    [filtered, sort]
  );

  function cycleSort(key: UserSortKey) {
    setSort((current) => {
      if (!current || current.key !== key) return { key, dir: 'asc' };
      if (current.dir === 'asc') return { key, dir: 'desc' };
      return null;
    });
  }

  async function toggle(u: any, role: string, grant: boolean) {
    try {
      if (grant) await grantRole(u.id, role); else await revokeRole(u.id, role);
      show(`${grant ? 'Rôle attribué' : 'Rôle retiré'} : ${role} → ${u.display_name}`);
      load();
    } catch (e) { setError(errMsg(e)); }
  }

  function askDelete(u: any) {
    setToDelete(u);
    setConfirmChecked(false);
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteUser(toDelete.id);
      show(`Compte supprimé : ${toDelete.display_name}`);
      setToDelete(null);
      load();
    } catch (e) { setError(errMsg(e)); } finally { setDeleting(false); }
  }

  async function openGamification(u: any) {
    setGamifUser(u);
    setGamifData(null);
    setGamifVisible(u.gamification_hidden !== true);
    setGamifAdjustment(String(u.gamification_points_adjustment ?? 0));
    try { setGamifData(await getUserGamification(u.id)); }
    catch (e) { setError(errMsg(e)); }
  }

  async function saveGamification() {
    if (!gamifUser) return;
    setGamifBusy(true);
    try {
      const updated = await updateUserGamification(gamifUser.id, {
        hidden: !gamifVisible,
        points_adjustment: parseInt(gamifAdjustment, 10) || 0,
      });
      setGamifData(updated);
      show('Gamification mise à jour');
      load();
    } catch (e) { setError(errMsg(e)); } finally { setGamifBusy(false); }
  }

  return (
    <div className="flex flex-col space-y-6">
      {Toast}
      <SectionCard className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-headline-md text-primary font-bold">Comptes &amp; Cumul des Rôles</h2>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            Les comptes sont créés à la première connexion des agents. Cochez les privilèges cumulables pour actualiser leurs droits applicatifs.
          </p>
        </div>
      </SectionCard>

      <SectionCard className="p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-8 relative">
          <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px]">search</span>
          <input
            className="w-full pl-10 pr-4 py-2.5 bg-surface-container-low rounded-xl font-body text-body-sm text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary/30 transition-all"
            placeholder="Rechercher par identifiant, nom d'agent, e-mail…"
            value={search} onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="md:col-span-4">
          <StitchSelect value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="">Tous les rôles actifs</option>
            {ROLES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
            <option value={NO_ROLE_FILTER}>Sans rôle</option>
          </StitchSelect>
        </div>
      </SectionCard>

      {error && <StitchAlert kind="error">{error}</StitchAlert>}

      <SectionCard className="overflow-hidden">
        {loading ? <StitchSpinner /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-body text-body-sm">
              <thead className="bg-surface-container text-on-surface-variant font-headline text-label-md">
                <tr>
                  <SortableTh label="Agent" column="agent" sort={sort} onSort={cycleSort} />
                  <SortableTh label="Direction & Service" column="direction" sort={sort} onSort={cycleSort} />
                  {ROLES.map((r) => <th key={r.key} className="py-3.5 px-4 font-semibold text-center" scope="col">{r.label}</th>)}
                  <SortableTh label="Dernière session" column="lastLogin" sort={sort} onSort={cycleSort} />
                  <th className="py-3.5 px-4 font-semibold" scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container text-on-surface">
                {visible.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-container-low/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={u.display_name} size={36} />
                        <div>
                          <div className="font-headline text-headline-sm text-on-surface">{u.display_name}</div>
                          <div className="font-body text-body-sm text-outline">{u.ad_username}{u.email ? ` • ${u.email}` : ''}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-on-surface">{u.direction || '—'}</div>
                      <div className="font-body text-body-sm text-on-surface-variant">{u.service || '—'}</div>
                    </td>
                    {ROLES.map((r) => (
                      <td key={r.key} className="py-3.5 px-4 text-center">
                        <input
                          type="checkbox"
                          className="w-4 h-4 rounded accent-secondary cursor-pointer"
                          checked={u.roles?.includes(r.key) || false}
                          onChange={(e) => toggle(u, r.key, e.target.checked)}
                          aria-label={`${r.label} pour ${u.display_name}`}
                        />
                      </td>
                    ))}
                    <td className="py-3.5 px-4">
                      <span className="font-headline text-label-sm text-on-surface">
                        {u.last_login_at ? new Date(u.last_login_at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Jamais connecté'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-tertiary hover:bg-tertiary-fixed/40 rounded-full font-headline text-label-sm transition-colors"
                          onClick={() => openGamification(u)}
                          type="button"
                          title="Gamification"
                        >
                          <span className="material-symbols-outlined text-[16px]">bolt</span>
                          <span>Gamification</span>
                        </button>
                        {!u.roles?.includes('admin') && (
                          <button
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-error hover:bg-error-container/40 rounded-full font-headline text-label-sm transition-colors"
                            onClick={() => askDelete(u)}
                            type="button"
                            title={`Supprimer ${u.display_name}`}
                          >
                            <span className="material-symbols-outlined text-[16px]">delete</span>
                            <span>Supprimer</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {visible.length === 0 && (
                  <tr><td colSpan={9} className="py-8 text-center text-outline">Aucun utilisateur pour ces critères.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        <div className="p-4 bg-surface-container flex flex-col sm:flex-row items-center justify-between gap-3 font-body text-body-sm text-on-surface-variant">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-tertiary-container">verified_user</span>
            <span>Chaque bascule de rôle génère immédiatement une entrée d'audit nominative.</span>
          </div>
          <span className="font-headline text-label-md">{visible.length} agent(s) affiché(s)</span>
        </div>
      </SectionCard>

      <Modal open={!!toDelete} onClose={() => setToDelete(null)} title="Supprimer un compte" icon="delete">
        {toDelete && (
          <div className="space-y-4">
            <StitchAlert kind="error">
              Vous êtes sur le point de supprimer définitivement le compte « {toDelete.display_name} » ({toDelete.ad_username}).
            </StitchAlert>
            <p className="font-body text-body-sm text-on-surface-variant">
              Ses contributions (commentaires, ressources, risques, votes…) seront réaffectées à un doublon le cas échéant. Cette action est irréversible.
            </p>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-secondary"
                checked={confirmChecked}
                onChange={(e) => setConfirmChecked(e.target.checked)}
              />
              <span className="font-body text-body-sm text-on-surface">Je confirme vouloir supprimer définitivement ce compte.</span>
            </label>
            <div className="flex items-center justify-end gap-3 pt-2">
              <GhostButton onClick={() => setToDelete(null)}>Annuler</GhostButton>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={!confirmChecked || deleting}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-error hover:brightness-110 text-on-error font-headline text-label-md shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-[18px]">delete</span>
                {deleting ? 'Suppression…' : 'Supprimer définitivement'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!gamifUser} onClose={() => setGamifUser(null)} title="Gamification" icon="bolt">
        {gamifUser && (
          <div className="space-y-4">
            <p className="font-body text-body-md text-on-surface">
              Réglages pour <strong>{gamifUser.display_name}</strong> ({gamifUser.ad_username}).
            </p>
            <div className="rounded-xl bg-surface-container-low p-4 space-y-2">
              {gamifData ? (
                <>
                  <div className="flex justify-between font-headline text-label-md">
                    <span className="text-on-surface-variant">Points calculés</span>
                    <span className="text-on-surface">{gamifData.points - gamifData.points_adjustment}</span>
                  </div>
                  <div className="flex justify-between font-headline text-label-md">
                    <span className="text-on-surface-variant">Ajustement</span>
                    <span className="text-on-surface">{gamifData.points_adjustment}</span>
                  </div>
                  <div className="flex justify-between font-headline text-label-md">
                    <span className="text-on-surface-variant">Total</span>
                    <span className="text-primary font-bold">{gamifData.points} pts · {gamifData.level_label}</span>
                  </div>
                </>
              ) : (
                <span className="font-body text-body-sm text-outline">Chargement…</span>
              )}
            </div>
            <label className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="h-4 w-4 accent-secondary"
                checked={gamifVisible}
                onChange={(e) => setGamifVisible(e.target.checked)}
              />
              <span className="font-body text-body-sm text-on-surface">Afficher la gamification pour cet utilisateur</span>
            </label>
            <label className="block space-y-1.5">
              <span className="block font-headline text-label-sm text-on-surface-variant uppercase tracking-wider">Ajustement de points</span>
              <input
                type="number"
                className="w-full px-3.5 py-2.5 bg-surface-container-low rounded-lg font-body text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/20"
                value={gamifAdjustment}
                onChange={(e) => setGamifAdjustment(e.target.value)}
              />
              <span className="block font-body text-body-sm text-outline">
                Valeur ajoutée (ou retirée) au total calculé. Utile pour les tests.
              </span>
            </label>
            <div className="flex items-center justify-end gap-3 pt-2">
              <GhostButton onClick={() => setGamifUser(null)}>Annuler</GhostButton>
              <button
                type="button"
                onClick={saveGamification}
                disabled={gamifBusy}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-secondary hover:bg-secondary-container text-on-secondary font-headline text-label-md shadow-sm transition-all disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[18px]">save</span>
                {gamifBusy ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ── Onglet Prompts IA ──

function PromptsTab() {
  const { show, Toast } = useToast();
  const [prompts, setPrompts] = useState<any[]>([]);
  const [models, setModels] = useState<any[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [test, setTest] = useState<Record<string, AiResult | undefined>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getPrompts(), getAiModels().catch(() => [])])
      .then(([p, m]) => {
        setPrompts(p);
        setModels(Array.isArray(m) ? m : []);
        if (p.length) setActive(p[0].action_key);
      })
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, []);

  function update(key: string, patch: any) {
    setPrompts((ps) => ps.map((p) => p.action_key === key ? { ...p, ...patch } : p));
  }

  const current = prompts.find((p) => p.action_key === active);

  return (
    <div className="flex flex-col space-y-6">
      {Toast}
      <SectionCard className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-headline text-headline-md text-primary font-bold">Catalogue des Actions IA ({prompts.length})</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed-variant font-headline text-label-sm font-bold">APM LLM Engine</span>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            Les clés d'actions sont normalisées. Affinez le template de consigne et routez l'inférence vers les modèles certifiés de la Ville.
          </p>
        </div>
      </SectionCard>

      {error && <StitchAlert kind="error">{error}</StitchAlert>}
      {loading ? <StitchSpinner /> : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Liste des actions */}
          <div className="lg:col-span-4 bg-surface-container-lowest p-3 rounded-2xl shadow-card flex flex-col space-y-1">
            <div className="px-3 py-2 font-headline text-label-sm uppercase tracking-wider text-outline">Actions Algorithmiques Système</div>
            {prompts.map((p) => (
              <button
                key={p.action_key}
                className={`text-left p-3 rounded-xl flex items-center justify-between transition-colors ${active === p.action_key ? 'bg-primary-fixed/40' : 'hover:bg-surface-container-low'}`}
                onClick={() => setActive(p.action_key)} type="button"
              >
                <div>
                  <div className={`font-headline text-headline-sm ${active === p.action_key ? 'text-primary' : 'text-on-surface'}`}>{p.label}</div>
                  <div className="font-mono text-label-sm text-outline">{p.action_key}</div>
                </div>
                <span className={`material-symbols-outlined text-[20px] ${active === p.action_key ? 'text-primary' : 'text-outline'}`}>chevron_right</span>
              </button>
            ))}
          </div>

          {/* Éditeur */}
          <div className="lg:col-span-8 flex flex-col space-y-4">
            {current && (
              <SectionCard className="p-6 flex flex-col space-y-5">
                <div className="pb-4 border-b border-surface-container">
                  <span className="font-headline text-label-sm px-2.5 py-0.5 rounded-full bg-secondary text-on-secondary font-bold">Action Active</span>
                  <h3 className="font-headline text-headline-md text-primary mt-1">{current.label} ({current.action_key})</h3>
                </div>
                <StitchField label="Libellé">
                  <StitchInput value={current.label} onChange={(e) => update(current.action_key, { label: e.target.value })} />
                </StitchField>
                <StitchField label="Gabarit du prompt (variables {{...}})">
                  <StitchTextarea rows={8} className="font-mono !text-body-sm" value={current.prompt_template} onChange={(e) => update(current.action_key, { prompt_template: e.target.value })} />
                </StitchField>
                <StitchField label="Modèle préférentiel" hint="Laissé vide, le modèle par défaut de l'APM est utilisé.">
                  <StitchSelect value={current.preferred_model || ''} onChange={(e) => update(current.action_key, { preferred_model: e.target.value || null })}>
                    <option value="">Modèle par défaut APM</option>
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>{m.provider_label || m.provider} — {m.name}{m.active === false ? ' (inactif)' : ''}</option>
                    ))}
                  </StitchSelect>
                </StitchField>
                <div className="flex items-center gap-2 pt-2">
                  <PrimaryButton
                    icon="save"
                    onClick={async () => { await updatePrompt(current.action_key, current); show(`Template « ${current.label} » enregistré`); }}
                  >
                    Enregistrer le template
                  </PrimaryButton>
                  <GhostButton
                    icon="play_arrow"
                    onClick={async () => {
                      try {
                        const r = await testPrompt(current.action_key, {});
                        setTest((t) => ({ ...t, [current.action_key]: r }));
                      } catch (e) { setError(errMsg(e)); }
                    }}
                  >
                    Tester l'inférence
                  </GhostButton>
                </div>
                {test[current.action_key] && (
                  <div className="bg-tertiary-fixed/30 rounded-xl p-4 space-y-2">
                    <span className="font-headline text-label-md text-on-tertiary-fixed-variant font-bold flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px]">smart_toy</span>
                      Réponse de test{test[current.action_key]!.model_name ? ` — ${test[current.action_key]!.model_name}` : ''}
                    </span>
                    <p className="whitespace-pre-wrap font-body text-body-sm text-on-surface">{test[current.action_key]!.response}</p>
                  </div>
                )}
              </SectionCard>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Onglet Paramètres ──

function SettingsTab() {
  const { show, Toast } = useToast();
  const [s, setS] = useState<any>(null);
  const [error, setError] = useState('');
  useEffect(() => { getSettings().then(setS).catch((e) => setError(errMsg(e))); }, []);
  if (!s) return <StitchSpinner />;

  async function save(e: FormEvent) {
    e.preventDefault(); setError('');
    try { await updateSettings(s); show('Paramètres enregistrés'); }
    catch (err) { setError(errMsg(err)); }
  }

  return (
    <SectionCard className="p-6">
      {Toast}
      <h2 className="font-headline text-headline-md text-primary font-bold mb-1">Paramètres Généraux</h2>
      <p className="font-body text-body-sm text-on-surface-variant mb-5">Identité de l'organisation et pied de page des communications (e-mails, exports).</p>
      <form onSubmit={save} className="space-y-4">
        <StitchField label="Nom de l'organisation">
          <StitchInput value={s.org_name || ''} onChange={(e) => setS({ ...s, org_name: e.target.value })} />
        </StitchField>
        <div className="grid gap-4 sm:grid-cols-3">
          <StitchField label="Pied de page 1">
            <StitchInput value={s.footer_line1 || ''} onChange={(e) => setS({ ...s, footer_line1: e.target.value })} />
          </StitchField>
          <StitchField label="Pied de page 2">
            <StitchInput value={s.footer_line2 || ''} onChange={(e) => setS({ ...s, footer_line2: e.target.value })} />
          </StitchField>
          <StitchField label="Pied de page 3">
            <StitchInput value={s.footer_line3 || ''} onChange={(e) => setS({ ...s, footer_line3: e.target.value })} />
          </StitchField>
        </div>
        <StitchField label="Couleur du pied de page">
          <input
            type="color" value={s.footer_color || '#0055A4'}
            onChange={(e) => setS({ ...s, footer_color: e.target.value })}
            className="w-16 h-10 rounded-lg border border-outline-variant cursor-pointer bg-surface-container-lowest"
          />
        </StitchField>
        <div className="flex items-center gap-3 rounded-xl bg-surface-container-low px-4 py-3">
          <input
            id="gamification-enabled"
            type="checkbox"
            checked={s.gamification_enabled !== false}
            onChange={(e) => setS({ ...s, gamification_enabled: e.target.checked })}
            className="h-4 w-4 accent-secondary"
          />
          <label htmlFor="gamification-enabled" className="cursor-pointer">
            <span className="block font-headline text-label-md text-on-surface">Activer la gamification (points et niveaux)</span>
            <span className="block font-body text-body-sm text-on-surface-variant">
              Désactiver masque la progression personnelle sans supprimer les contributions.
            </span>
          </label>
        </div>
        {error && <StitchAlert kind="error">{error}</StitchAlert>}
        <PrimaryButton type="submit" icon="save">Enregistrer</PrimaryButton>
      </form>
    </SectionCard>
  );
}

// ── Onglet Journal d'audit ──

function AuditTab() {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    getAudit({ limit: 100 }).then(setRows).catch((e) => setError(errMsg(e))).finally(() => setLoading(false));
  }, []);

  return (
    <SectionCard className="p-6">
      <h2 className="font-headline text-headline-md text-primary font-bold mb-1">Journal d'Audit</h2>
      <p className="font-body text-body-sm text-on-surface-variant mb-5">100 dernières actions tracées sur la plateforme.</p>
      {error && <StitchAlert kind="error">{error}</StitchAlert>}
      {loading ? <StitchSpinner /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-body-sm">
            <thead className="bg-surface-container text-on-surface-variant font-headline text-label-md">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Date</th>
                <th className="px-3 py-2.5 font-semibold">Utilisateur</th>
                <th className="px-3 py-2.5 font-semibold">Action</th>
                <th className="px-3 py-2.5 font-semibold">Entité</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-surface-container-low/60 transition-colors">
                  <td className="px-3 py-2 text-on-surface-variant whitespace-nowrap">{new Date(r.created_at).toLocaleString('fr-FR')}</td>
                  <td className="px-3 py-2 text-on-surface">{r.user_name || '—'}</td>
                  <td className="px-3 py-2">
                    <span className="px-2 py-0.5 rounded-full bg-surface-container font-headline text-label-sm text-on-surface-variant">{r.action}</span>
                  </td>
                  <td className="px-3 py-2 text-on-surface-variant">{r.entity_type || '—'} {r.entity_id ? `#${r.entity_id}` : ''}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={4} className="py-8 text-center text-outline">Aucune entrée d'audit.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}


// ── Onglet Mails envoyés (journal mail_log, admin uniquement) ──
const MAIL_KINDS: Record<string, string> = {
  instant: 'Instantané', daily: 'Quotidien', weekly: 'Hebdomadaire', test: 'Test',
};

function MailLogTab() {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    getMailLog({ limit: 100 }).then(setRows).catch((e) => setError(errMsg(e))).finally(() => setLoading(false));
  }, []);

  return (
    <SectionCard className="p-6">
      <h2 className="font-headline text-headline-md text-primary font-bold mb-1">Mails envoyés</h2>
      <p className="font-body text-body-sm text-on-surface-variant mb-5">
        100 derniers e-mails traités par l'application (résumés, alertes instantanées et tests), avec leur statut d'envoi.
      </p>
      {error && <StitchAlert kind="error">{error}</StitchAlert>}
      {loading ? <StitchSpinner /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-body-sm">
            <thead className="bg-surface-container text-on-surface-variant font-headline text-label-md">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Date</th>
                <th className="px-3 py-2.5 font-semibold">Destinataire</th>
                <th className="px-3 py-2.5 font-semibold">Type</th>
                <th className="px-3 py-2.5 font-semibold">Sujet</th>
                <th className="px-3 py-2.5 font-semibold">Statut</th>
                <th className="px-3 py-2.5 font-semibold">Détail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-surface-container-low/60 transition-colors align-top">
                  <td className="px-3 py-2 text-on-surface-variant whitespace-nowrap">{new Date(r.created_at).toLocaleString('fr-FR')}</td>
                  <td className="px-3 py-2">
                    <div className="text-on-surface">{r.user_name || '—'}</div>
                    <div className="text-on-surface-variant">{r.recipient}</div>
                  </td>
                  <td className="px-3 py-2 text-on-surface-variant whitespace-nowrap">{MAIL_KINDS[r.kind] || r.kind}</td>
                  <td className="px-3 py-2 text-on-surface-variant">{r.subject}</td>
                  <td className="px-3 py-2">
                    <span className={`px-2 py-0.5 rounded-full font-headline text-label-sm ${r.status === 'sent' ? 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant' : 'bg-error-container text-on-error-container'}`}>
                      {r.status === 'sent' ? 'Envoyé' : 'Échec'}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-on-surface-variant">
                    {r.status === 'sent' ? `${r.duration_ms ?? '—'} ms` : (r.error || '—')}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={6} className="py-8 text-center text-outline">Aucun e-mail envoyé pour l'instant.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}

// ── Onglet Thèmes ──
const THEME_SCOPES: ThemeScope[] = ['resource', 'experiment', 'risk', 'prompt'];

function ThemesTab() {
  const { show, Toast } = useToast();
  const [themes, setThemes] = useState<Theme[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<Record<number, { label: string; group_label: string }>>({});
  const [newLabel, setNewLabel] = useState<Record<string, string>>({});
  const [newGroup, setNewGroup] = useState<Record<string, string>>({});

  async function load() {
    setLoading(true);
    try {
      const data = await getThemes({ all: true });
      setThemes(data);
      const d: Record<number, { label: string; group_label: string }> = {};
      data.forEach((t) => { d[t.id] = { label: t.label, group_label: t.group_label || '' }; });
      setDrafts(d);
    } catch (e) { setError(errMsg(e)); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const scopeThemes = (scope: ThemeScope) =>
    themes.filter((t) => t.scope === scope).sort((a, b) =>
      (a.group_position || 0) - (b.group_position || 0) || (a.position || 0) - (b.position || 0) || a.id - b.id);

  async function saveTheme(t: Theme) {
    const d = drafts[t.id];
    if (!d) return;
    try { await updateTheme(t.id, { label: d.label, group_label: d.group_label || null }); show(`Thème « ${d.label} » enregistré`); load(); }
    catch (e) { setError(errMsg(e)); }
  }
  async function toggleActive(t: Theme) {
    try { await updateTheme(t.id, { active: !t.active }); load(); } catch (e) { setError(errMsg(e)); }
  }
  async function removeTheme(t: Theme) {
    if (!window.confirm(`Supprimer le thème « ${t.label} » ? Il sera retiré de tous les contenus associés.`)) return;
    try { await deleteTheme(t.id); show('Thème supprimé'); load(); } catch (e) { setError(errMsg(e)); }
  }
  async function addTheme(scope: ThemeScope) {
    const label = (newLabel[scope] || '').trim();
    if (!label) return;
    try {
      await createTheme({ scope, label, group_label: scope === 'experiment' ? ((newGroup[scope] || '').trim() || null) : null, position: scopeThemes(scope).length + 1 });
      setNewLabel((s) => ({ ...s, [scope]: '' }));
      show('Thème créé'); load();
    } catch (e) { setError(errMsg(e)); }
  }
  async function move(t: Theme, dir: -1 | 1, siblings: Theme[]) {
    const idx = siblings.findIndex((x) => x.id === t.id);
    const j = idx + dir;
    if (j < 0 || j >= siblings.length) return;
    const reordered = [...siblings];
    [reordered[idx], reordered[j]] = [reordered[j], reordered[idx]];
    try { await Promise.all(reordered.map((x, i) => updateTheme(x.id, { position: i + 1 }))); load(); }
    catch (e) { setError(errMsg(e)); }
  }

  function ThemeRow({ t, siblings }: { t: Theme; siblings: Theme[] }) {
    const d = drafts[t.id] || { label: t.label, group_label: t.group_label || '' };
    return (
      <div className={`flex flex-wrap items-center gap-2 p-2 rounded-xl ${t.active ? 'bg-surface-container-low' : 'bg-surface-container opacity-70'}`}>
        <div className="flex flex-col">
          <button onClick={() => move(t, -1, siblings)} className="text-outline hover:text-primary" aria-label="Monter"><span className="material-symbols-outlined text-[16px]">keyboard_arrow_up</span></button>
          <button onClick={() => move(t, 1, siblings)} className="text-outline hover:text-primary" aria-label="Descendre"><span className="material-symbols-outlined text-[16px]">keyboard_arrow_down</span></button>
        </div>
        <input
          className="flex-1 min-w-[180px] px-3 py-1.5 bg-surface-container-lowest rounded-lg font-body text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/20"
          value={d.label}
          onChange={(e) => setDrafts((s) => ({ ...s, [t.id]: { ...d, label: e.target.value } }))}
        />
        {t.scope === 'experiment' && (
          <input
            className="w-44 px-3 py-1.5 bg-surface-container-lowest rounded-lg font-body text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/20"
            value={d.group_label} placeholder="Sous-groupe"
            onChange={(e) => setDrafts((s) => ({ ...s, [t.id]: { ...d, group_label: e.target.value } }))}
          />
        )}
        <span className="font-mono text-label-sm text-outline hidden lg:inline">{t.slug}</span>
        <label className="flex items-center gap-1 font-headline text-label-sm text-on-surface-variant cursor-pointer">
          <input type="checkbox" className="accent-secondary w-4 h-4" checked={!!t.active} onChange={() => toggleActive(t)} /> actif
        </label>
        <button onClick={() => saveTheme(t)} className="px-2.5 py-1 bg-secondary text-on-secondary rounded-full font-headline text-label-sm" title="Enregistrer">Enregistrer</button>
        <button onClick={() => removeTheme(t)} className="px-2.5 py-1 text-error hover:bg-error-container/40 rounded-full font-headline text-label-sm" title="Supprimer">Supprimer</button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {Toast}
      <SectionCard className="p-6">
        <h2 className="font-headline text-headline-md text-primary font-bold mb-1">Groupes thématiques</h2>
        <p className="font-body text-body-sm text-on-surface-variant">
          Quatre nomenclatures indépendantes (base documentaire, expérimentations, risques, thèmes des prompts — un prompt peut en avoir plusieurs). Créez, renommez, réordonnez, activez/désactivez ou supprimez les thèmes.
        </p>
      </SectionCard>

      {error && <StitchAlert kind="error">{error}</StitchAlert>}
      {loading ? <StitchSpinner /> : THEME_SCOPES.map((scope) => {
        const list = scopeThemes(scope);
        const groups = scope === 'experiment'
          ? [...new Set(list.map((t) => t.group_label || 'Autres'))]
          : [null];
        return (
          <SectionCard key={scope} className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary text-[20px]">sell</span>
              <h3 className="font-headline text-headline-sm text-primary">{SCOPE_LABELS[scope]}</h3>
              <span className="font-headline text-label-sm text-outline">({list.length} thèmes)</span>
            </div>

            {groups.map((g) => {
              const siblings = g === null ? list : list.filter((t) => (t.group_label || 'Autres') === g);
              return (
                <div key={g ?? '_'} className="space-y-2">
                  {g !== null && <div className="font-headline text-label-sm text-outline uppercase tracking-wider">{g}</div>}
                  {siblings.map((t) => <ThemeRow key={t.id} t={t} siblings={siblings} />)}
                  {siblings.length === 0 && <p className="font-body text-body-sm text-outline italic">Aucun thème.</p>}
                </div>
              );
            })}

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-surface-container-low">
              <input
                className="flex-1 min-w-[200px] px-3 py-2 bg-surface-container-low rounded-lg font-body text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/20"
                placeholder="Nouveau thème…" value={newLabel[scope] || ''}
                onChange={(e) => setNewLabel((s) => ({ ...s, [scope]: e.target.value }))}
                onKeyDown={(e) => e.key === 'Enter' && addTheme(scope)}
              />
              {scope === 'experiment' && (
                <input
                  className="w-48 px-3 py-2 bg-surface-container-low rounded-lg font-body text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/20"
                  placeholder="Sous-groupe (facultatif)" value={newGroup[scope] || ''}
                  onChange={(e) => setNewGroup((s) => ({ ...s, [scope]: e.target.value }))}
                />
              )}
              <PrimaryButton icon="add" onClick={() => addTheme(scope)}>Ajouter</PrimaryButton>
            </div>
          </SectionCard>
        );
      })}
    </div>
  );
}
