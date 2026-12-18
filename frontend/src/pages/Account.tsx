import { useEffect, useRef, useState } from 'react';
import { getAccount, removeAvatar, saveBio, sendNotificationTest, setAvatar, setPreference } from '../api/endpoints';
import { useAuth } from '../hooks/useAuth';
import { errMsg } from '../api/client';
import AvatarCropper from '../components/AvatarCropper';
import ProgressionPanel from '../components/ProgressionPanel';
import { useGamification } from '../hooks/useGamification';
import {
  Avatar, PrimaryButton, RoleBadge, SectionCard, StitchAlert, StitchSelect, StitchTextarea, StitchSpinner, useToast,
} from '../components/stitch';

const CATEGORIES: { key: string; label: string }[] = [
  { key: 'app', label: "L'application en elle-même (annonces générales)" },
  { key: 'comment_replies', label: "Une réponse à l'un de mes commentaires" },
  { key: 'resources', label: 'Le module Ressources' },
  { key: 'risks', label: 'Le module Risques' },
  { key: 'my_experiments', label: 'Mes expérimentations' },
  { key: 'other_experiments', label: 'Les autres expérimentations' },
  { key: 'prompts', label: 'La bibliothèque de prompts' },
];
const FREQUENCIES = [
  { key: 'instant', label: 'À chaque nouveauté' },
  { key: 'daily', label: 'Résumé quotidien' },
  { key: 'weekly', label: 'Résumé hebdomadaire' },
  { key: 'never', label: 'Jamais' },
];

export default function Account() {
  const { show, Toast } = useToast();
  const { summary } = useGamification();
  const { updateUser } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [bio, setBio] = useState('');
  const [data, setData] = useState<{ user: any; preferences: Record<string, string> } | null>(null);
  const [error, setError] = useState('');
  const [testing, setTesting] = useState(false);

  async function load() { try { const d = await getAccount(); setData(d); setBio(d.user.bio || ''); } catch (e) { setError(errMsg(e)); } }
  useEffect(() => { load(); }, []);

  // La photo est recadrée / réduite à 256 px par AvatarCropper avant envoi.
  async function uploadAvatar(dataUrl: string) {
    setCropFile(null);
    setBusy(true);
    try {
      const { avatar_v } = await setAvatar(dataUrl);
      updateUser({ avatar_v });
      setData((d) => d && { ...d, user: { ...d.user, avatar_v } });
      show('Photo mise à jour');
    } catch (e) { show(errMsg(e, "Impossible d'enregistrer la photo")); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  }
  async function submitBio() {
    setBusy(true);
    try {
      const r = await saveBio(bio);
      updateUser({ bio: r.bio });
      setData((d) => d && { ...d, user: { ...d.user, bio: r.bio } });
      show('Petit mot enregistré');
    } catch (e) { show(errMsg(e)); } finally { setBusy(false); }
  }

  // Envoie un e-mail de test avec les nouveautés du jour à l'adresse du compte.
  async function sendTest() {
    setTesting(true);
    try {
      const r = await sendNotificationTest();
      show(`E-mail de test envoyé à ${r.to}`);
    } catch (e) { setError(errMsg(e, "L'e-mail de test n'a pas pu être envoyé")); } finally { setTesting(false); }
  }
  async function dropAvatar() {
    setBusy(true);
    try {
      await removeAvatar();
      updateUser({ avatar_v: null });
      setData((d) => d && { ...d, user: { ...d.user, avatar_v: null } });
      show('Photo supprimée');
    } catch (e) { show(errMsg(e)); } finally { setBusy(false); }
  }

  if (error) return <div className="max-w-7xl mx-auto px-4 py-8"><StitchAlert kind="error">{error}</StitchAlert></div>;
  if (!data) return <div className="flex justify-center py-12"><StitchSpinner /></div>;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 lg:px-8 py-8">
      {Toast}
      <div className="mb-6">
        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary tracking-tight">Mon compte</h1>
        <p className="mt-1 font-body text-body-md text-on-surface-variant">Vos informations et vos préférences de notification.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Profil */}
        <SectionCard className="lg:col-span-4 p-6 flex flex-col items-center text-center gap-4">
          <Avatar name={data.user.display_name} size={96} userId={data.user.id} v={data.user.avatar_v} />
          <div className="flex flex-wrap justify-center gap-2">
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => e.target.files?.[0] && setCropFile(e.target.files[0])} />
            <AvatarCropper file={cropFile} onCancel={() => { setCropFile(null); if (fileRef.current) fileRef.current.value = ''; }} onConfirm={uploadAvatar} />
            <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary-container text-on-primary-container font-headline text-label-md disabled:opacity-50">
              <span className="material-symbols-outlined text-[16px]">photo_camera</span>
              {data.user.avatar_v ? 'Changer la photo' : 'Ajouter une photo'}
            </button>
            {data.user.avatar_v && (
              <button type="button" disabled={busy} onClick={dropAvatar}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-on-surface-variant hover:bg-surface-container font-headline text-label-md disabled:opacity-50">
                <span className="material-symbols-outlined text-[16px]">delete</span> Retirer
              </button>
            )}
          </div>
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">{data.user.display_name}</h2>
            <p className="font-body text-body-sm text-on-surface-variant">{data.user.email || data.user.ad_username}</p>
          </div>
          <div className="w-full text-left">
            <label className="font-headline text-label-md text-on-surface-variant" htmlFor="bio">Mon petit mot</label>
            <StitchTextarea id="bio" rows={2} maxLength={160} value={bio} onChange={(e) => setBio(e.target.value)}
              placeholder="Ex. : Curieux d'IA, fan de données ouvertes…" />
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="font-body text-body-sm text-outline">{bio.length}/160 · visible dans l'annuaire</span>
              <button type="button" disabled={busy || bio === (data.user.bio || '')} onClick={submitBio}
                className="rounded-full bg-primary-container px-3 py-1 font-headline text-label-md text-on-primary-container disabled:opacity-40">
                Enregistrer
              </button>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {data.user.roles?.length
              ? data.user.roles.map((r: string) => <RoleBadge key={r} role={r} />)
              : <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-headline text-label-sm">Lecteur</span>}
          </div>
          <p className="font-body text-body-sm text-outline">Les rôles sont gérés par les administrateurs depuis le module Admin.</p>
        </SectionCard>

        {/* Informations */}
        <div className="lg:col-span-8 space-y-6">
          {summary?.enabled && (
            <SectionCard className="p-6">
              <h2 className="mb-1 font-headline text-headline-sm text-primary flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px]">bolt</span>
                Ma progression
              </h2>
              <ProgressionPanel summary={summary} />
            </SectionCard>
          )}

          <SectionCard className="p-6">
            <h2 className="mb-4 font-headline text-headline-sm text-primary flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px]">person</span>
              Informations
            </h2>
            <dl className="grid gap-x-6 gap-y-3 font-body text-body-md sm:grid-cols-2">
              {[
                { label: 'Identifiant', value: data.user.ad_username },
                { label: 'Email', value: data.user.email || '—' },
                { label: 'Direction', value: data.user.direction || '—' },
                { label: 'Service', value: data.user.service || '—' },
              ].map(({ label, value }) => (
                <div key={label} className="bg-surface-container-low rounded-xl px-4 py-3">
                  <dt className="font-headline text-label-sm text-outline uppercase tracking-wider">{label}</dt>
                  <dd className="text-on-surface mt-0.5">{value}</dd>
                </div>
              ))}
            </dl>
          </SectionCard>

          <SectionCard className="p-6">
            <h2 className="mb-1 font-headline text-headline-sm text-primary flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px]">notifications</span>
              Préférences de notification
            </h2>
            <p className="mb-5 font-body text-body-sm text-on-surface-variant">
              Choisissez la fréquence à laquelle vous souhaitez être notifié pour chaque type d'activité.
            </p>
            <div className="space-y-4">
              {CATEGORIES.map((c) => (
                <div key={c.key} className="grid items-center gap-2 sm:grid-cols-2">
                  <span className="font-body text-body-md text-on-surface">{c.label}</span>
                  <StitchSelect
                    value={data.preferences[c.key] || 'daily'}
                    onChange={async (e) => {
                      try {
                        const prefs = await setPreference(c.key, e.target.value);
                        setData({ ...data, preferences: prefs });
                        show('Préférence enregistrée');
                      } catch (err) { setError(errMsg(err)); }
                    }}
                  >
                    {FREQUENCIES.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                  </StitchSelect>
                </div>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-surface-container pt-4">
              <PrimaryButton icon="send" onClick={sendTest} disabled={testing || !data.user.email}>
                {testing ? 'Envoi…' : "M'envoyer un e-mail de test"}
              </PrimaryButton>
              <p className="font-body text-body-sm text-on-surface-variant">
                {data.user.email
                  ? `Envoie à ${data.user.email} un récapitulatif des nouveautés du jour (sans consommer vos notifications en attente).`
                  : "Aucune adresse e-mail n'est associée à votre compte : l'envoi est impossible."}
              </p>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
