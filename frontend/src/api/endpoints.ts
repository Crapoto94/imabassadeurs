import { api, API_URL } from './client';
import type { AiResult, Ambassador, Announcement, AnnouncementAdmin, AnnouncementKind, BacklogItem, BacklogStatus, BacklogType, Comment, Experiment, GamificationSummary, GraphData, Principle, Prompt, Resource, Risk, ScheduledWallPost, Theme, User, VoteSession, WallPost } from '../types';

// ── Auth ──
export const getMe = () => api.get<{ user: User }>('/api/v1/auth/me').then((r) => r.data.user);
export const login = (username: string, password: string) =>
  api.post<{ token: string; user: User }>('/api/v1/auth/login', { username, password }).then((r) => r.data);

// ── Thèmes ──
export const getThemes = (params?: { scope?: string; all?: boolean }) =>
  api.get<Theme[]>('/api/v1/themes', { params }).then((r) => r.data);
export const createTheme = (data: { scope: string; label: string; group_label?: string | null; position?: number; group_position?: number }) =>
  api.post<{ id: number }>('/api/v1/themes', data).then((r) => r.data);
export const updateTheme = (id: number, data: Record<string, unknown>) =>
  api.put(`/api/v1/themes/${id}`, data).then((r) => r.data);
export const deleteTheme = (id: number) =>
  api.delete(`/api/v1/themes/${id}`).then((r) => r.data);

// ── Ressources ──
export const getResources = (params?: Record<string, unknown>) =>
  api.get<Resource[]>('/api/v1/resources', { params }).then((r) => r.data);
export const getResource = (id: number) => api.get<Resource>(`/api/v1/resources/${id}`).then((r) => r.data);
export const createResource = (form: FormData) =>
  api.post('/api/v1/resources', form).then((r) => r.data);
export const reviewResource = (id: number, status: string, note?: string) =>
  api.post(`/api/v1/resources/${id}/review`, { status, note }).then((r) => r.data);
export const rateResource = (id: number, stars: number) =>
  api.post(`/api/v1/resources/${id}/rate`, { stars }).then((r) => r.data);
export const setResourceMandatory = (id: number, mandatory: boolean) =>
  api.patch(`/api/v1/resources/${id}/mandatory`, { mandatory }).then((r) => r.data);
export const synthResource = (id: number) =>
  api.post<AiResult>(`/api/v1/resources/${id}/synthesize`).then((r) => r.data);
export const synthResourceThread = (id: number) =>
  api.post<AiResult>(`/api/v1/resources/${id}/synthesize-thread`).then((r) => r.data);
export const setResourceProgress = (id: number, progressPct: number) =>
  api.put(`/api/v1/resources/${id}/progress`, { progress_pct: progressPct }).then((r) => r.data);
export const completeResource = (id: number) =>
  api.post(`/api/v1/resources/${id}/complete`).then((r) => r.data);

// ── Bibliothèque de prompts (accessible à tous les utilisateurs connectés) ──
export const getLibraryPrompts = (params?: Record<string, unknown>) =>
  api.get<Prompt[]>('/api/v1/prompts', { params }).then((r) => r.data);
export const createLibraryPrompt = (data: Record<string, unknown>) =>
  api.post<Prompt>('/api/v1/prompts', data).then((r) => r.data);
export const createLibraryPromptsBulk = (prompts: Record<string, unknown>[]) =>
  api.post<{ ids: number[]; count: number }>('/api/v1/prompts/bulk', { prompts }).then((r) => r.data);
export const updateLibraryPrompt = (id: number, data: Record<string, unknown>) =>
  api.put<Prompt>(`/api/v1/prompts/${id}`, data).then((r) => r.data);
export const deleteLibraryPrompt = (id: number) =>
  api.delete(`/api/v1/prompts/${id}`).then((r) => r.data);
export const registerLibraryPromptCopy = (id: number) =>
  api.post<{ id: number; copies: number }>(`/api/v1/prompts/${id}/copy`).then((r) => r.data);
export const toggleLibraryPromptFavorite = (id: number) =>
  api.post<{ id: number; favorite: boolean }>(`/api/v1/prompts/${id}/favorite`).then((r) => r.data);

// ── Expérimentations ──
export const getExperiments = (params?: Record<string, unknown>) =>
  api.get<Experiment[]>('/api/v1/experiments', { params }).then((r) => r.data);
export const getExperiment = (id: number) => api.get<Experiment>(`/api/v1/experiments/${id}`).then((r) => r.data);
export const createExperiment = (data: Partial<Experiment> & { theme_ids?: number[] }) =>
  api.post('/api/v1/experiments', data).then((r) => r.data);
export const updateExperimentStatus = (id: number, status: string) =>
  api.patch(`/api/v1/experiments/${id}/status`, { status }).then((r) => r.data);
export const joinExperiment = (id: number) => api.post(`/api/v1/experiments/${id}/join`).then((r) => r.data);
export const addExperimentAttachment = (id: number, file: File) => {
  const form = new FormData();
  form.append('file', file);
  return api.post(`/api/v1/experiments/${id}/attachments`, form).then((r) => r.data);
};
export const deleteExperimentAttachment = (id: number, attachmentId: number) =>
  api.delete(`/api/v1/experiments/${id}/attachments/${attachmentId}`).then((r) => r.data);
export const synthExperiment = (id: number) =>
  api.post<AiResult>(`/api/v1/experiments/${id}/synthesize`).then((r) => r.data);

// ── Risques ──
export const getRisks = (params?: Record<string, unknown>) =>
  api.get<Risk[]>('/api/v1/risks', { params }).then((r) => r.data);
export const getRisk = (id: number) => api.get<Risk>(`/api/v1/risks/${id}`).then((r) => r.data);
export const createRisk = (data: Partial<Risk> & { theme_ids?: number[] }) => api.post('/api/v1/risks', data).then((r) => r.data);
export const amendRisk = (id: number, data: { importance: number; probability: number; reason?: string }) =>
  api.post(`/api/v1/risks/${id}/amend`, data).then((r) => r.data);
export const synthRisk = (id: number) =>
  api.post<AiResult>(`/api/v1/risks/${id}/synthesize`).then((r) => r.data);

// ── Votes ──
export const getVotes = () => api.get<VoteSession[]>('/api/v1/votes').then((r) => r.data);
export const getVote = (id: number) => api.get<VoteSession>(`/api/v1/votes/${id}`).then((r) => r.data);
export const createVote = (data: Record<string, unknown>) => api.post('/api/v1/votes', data).then((r) => r.data);
export const addVoteOption = (id: number, label: string, justification?: string) =>
  api.post(`/api/v1/votes/${id}/options`, { label, justification }).then((r) => r.data);
export const castVote = (id: number, optionId: number) =>
  api.post(`/api/v1/votes/${id}/vote`, { option_id: optionId }).then((r) => r.data);
export const closeVote = (id: number) => api.post(`/api/v1/votes/${id}/close`).then((r) => r.data);

// ── Commentaires ──
export const getComments = (type: string, id: number) =>
  api.get<Comment[]>(`/api/v1/comments/${type}/${id}`).then((r) => r.data);
export const addComment = (type: string, id: number, body: string, parentId?: number, sourceRef?: string) =>
  api.post(`/api/v1/comments/${type}/${id}`, { body, parent_id: parentId, source_ref: sourceRef }).then((r) => r.data);
export const likeComment = (commentId: number) =>
  api.post<{ liked: boolean }>(`/api/v1/comments/${commentId}/like`).then((r) => r.data);

// ── Cartographie ──
export const getGraph = () => api.get<GraphData>('/api/v1/mapping/graph').then((r) => r.data);
export const getStats = () => api.get<any>('/api/v1/mapping/stats').then((r) => r.data);
export const getPrinciples = () => api.get<Principle[]>('/api/v1/mapping/principles').then((r) => r.data);
export const createPrinciple = (data: { title: string; body: string }) =>
  api.post('/api/v1/mapping/principles', data).then((r) => r.data);
export const setPrincipleStatus = (id: number, status: string) =>
  api.patch(`/api/v1/mapping/principles/${id}/status`, { status }).then((r) => r.data);
export const createLink = (data: Record<string, unknown>) =>
  api.post('/api/v1/mapping/links', data).then((r) => r.data);
export const generateClusters = () => api.post<GraphData>('/api/v1/mapping/clusters/generate').then((r) => r.data);
export const getConsensus = () => api.get<any>('/api/v1/mapping/consensus').then((r) => r.data);

// ── Analyse ──
export const getActivity = (params?: Record<string, unknown>) =>
  api.get<any[]>('/api/v1/analytics/activity', { params }).then((r) => r.data);
export const getInteractions = (params?: Record<string, unknown>) =>
  api.get<any[]>('/api/v1/analytics/interactions', { params }).then((r) => r.data);
export const getKpis = () => api.get<any>('/api/v1/analytics/kpis').then((r) => r.data);
export const getDigestQuality = () => api.get<any[]>('/api/v1/analytics/digest-quality').then((r) => r.data);
export const exportAnalyticsWorkbook = (params?: Record<string, unknown>) =>
  api.get<Blob>('/api/v1/analytics/export', { params, responseType: 'blob' }).then((r) => r.data);

// ── Télémétrie (indicateurs d'engagement) ──
// Trace une visite de page, sans gêner la navigation : fetch keepalive + erreurs avalées.
export function trackPageView(section: string) {
  const token = localStorage.getItem('token');
  if (!token) return;
  try {
    fetch(`${API_URL}/api/v1/activity/page-view`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ section }),
      keepalive: true,
    }).catch(() => {});
  } catch { /* silencieux */ }
}

// ── Compte ──
export const setAvatar = (image: string) =>
  api.put<{ avatar_v: number }>('/api/v1/account/avatar', { image }).then((r) => r.data);
export const saveBio = (bio: string) => api.put<{ bio: string | null }>('/api/v1/account/profile', { bio }).then((r) => r.data);
export const getAmbassadors = () => api.get<Ambassador[]>('/api/v1/ambassadors').then((r) => r.data);
export const removeAvatar = () => api.delete('/api/v1/account/avatar').then((r) => r.data);

export const getAccount = () => api.get<{ user: User; preferences: Record<string, string> }>('/api/v1/account').then((r) => r.data);
export const setPreference = (category: string, frequency: string) =>
  api.put('/api/v1/account/preferences', { category, frequency }).then((r) => r.data);

// E-mail de test contenant les nouveautés du jour (réservé à l'utilisateur connecté).
export const sendNotificationTest = () =>
  api.post<{ sent: boolean; to: string; counts: Record<string, number> }>('/api/v1/account/notifications/test').then((r) => r.data);

// ── Gamification ──
export const getGamificationMe = () => api.get<GamificationSummary>('/api/v1/gamification/me').then((r) => r.data);

// ── Admin ──
export const getSettings = () => api.get<any>('/api/v1/admin/settings').then((r) => r.data);
export const updateSettings = (data: Record<string, unknown>) => api.put('/api/v1/admin/settings', data).then((r) => r.data);
export const getUsers = (params?: Record<string, unknown>) => api.get<any[]>('/api/v1/admin/users', { params }).then((r) => r.data);
export const grantRole = (userId: number, role: string) => api.post(`/api/v1/admin/users/${userId}/roles`, { role }).then((r) => r.data);
export const revokeRole = (userId: number, role: string) => api.delete(`/api/v1/admin/users/${userId}/roles/${role}`).then((r) => r.data);
export const deleteUser = (userId: number) => api.delete(`/api/v1/admin/users/${userId}`).then((r) => r.data);
export const getUserGamification = (userId: number) => api.get<any>(`/api/v1/admin/users/${userId}/gamification`).then((r) => r.data);
export const updateUserGamification = (userId: number, data: Record<string, unknown>) =>
  api.patch(`/api/v1/admin/users/${userId}/gamification`, data).then((r) => r.data);
export const getAudit = (params?: Record<string, unknown>) => api.get<any[]>('/api/v1/admin/audit', { params }).then((r) => r.data);
// Journal des e-mails envoyés (admin uniquement).
export const getMailLog = (params?: Record<string, unknown>) => api.get<any[]>('/api/v1/admin/mail-log', { params }).then((r) => r.data);
export const getPrompts = () => api.get<any[]>('/api/v1/admin/prompts').then((r) => r.data);
export const updatePrompt = (actionKey: string, data: Record<string, unknown>) =>
  api.put(`/api/v1/admin/prompts/${actionKey}`, data).then((r) => r.data);
export const testPrompt = (actionKey: string, variables: Record<string, unknown>) =>
  api.post<AiResult>(`/api/v1/admin/prompts/${actionKey}/test`, { variables }).then((r) => r.data);
export const getAiModels = () => api.get<any>('/api/v1/admin/ai-models').then((r) => r.data);

// ── Modération (admin & modérateurs) ──
export const updateResource = (id: number, data: FormData) =>
  api.put<Resource>(`/api/v1/resources/${id}`, data).then((r) => r.data);
export const deleteResource = (id: number) => api.delete(`/api/v1/resources/${id}`).then((r) => r.data);
export const updateComment = (id: number, body: string) => api.put(`/api/v1/comments/${id}`, { body }).then((r) => r.data);
export const deleteComment = (id: number) => api.delete(`/api/v1/comments/${id}`).then((r) => r.data);
export const updateExperiment = (id: number, data: Record<string, unknown>) =>
  api.put<Experiment>(`/api/v1/experiments/${id}`, data).then((r) => r.data);
export const deleteExperiment = (id: number) => api.delete(`/api/v1/experiments/${id}`).then((r) => r.data);
export const updateRisk = (id: number, data: Record<string, unknown>) =>
  api.put<Risk>(`/api/v1/risks/${id}`, data).then((r) => r.data);
export const deleteRisk = (id: number) => api.delete(`/api/v1/risks/${id}`).then((r) => r.data);
export const updateVote = (id: number, data: Record<string, unknown>) =>
  api.put<VoteSession>(`/api/v1/votes/${id}`, data).then((r) => r.data);
export const deleteVote = (id: number) => api.delete(`/api/v1/votes/${id}`).then((r) => r.data);
export const deleteVoteOption = (optionId: number) => api.delete(`/api/v1/votes/options/${optionId}`).then((r) => r.data);
export const updatePrinciple = (id: number, data: { title: string; body: string }) =>
  api.put(`/api/v1/mapping/principles/${id}`, data).then((r) => r.data);
export const deletePrinciple = (id: number) => api.delete(`/api/v1/mapping/principles/${id}`).then((r) => r.data);

// ── Backlog (bugs et idées) ──
export const createBacklogItem = (data: { type: BacklogType; title: string; description: string; app_version?: string }) =>
  api.post<BacklogItem>('/api/v1/backlog', data).then((r) => r.data);
export const getMyBacklog = () => api.get<BacklogItem[]>('/api/v1/backlog/mine').then((r) => r.data);
export const getBacklog = (status?: BacklogStatus) =>
  api.get<BacklogItem[]>('/api/v1/backlog', { params: status ? { status } : undefined }).then((r) => r.data);
export const setBacklogStatus = (id: number, status: BacklogStatus, reason?: string) =>
  api.put<BacklogItem>(`/api/v1/backlog/${id}`, { status, reason }).then((r) => r.data);
export const deleteBacklogItem = (id: number) => api.delete(`/api/v1/backlog/${id}`).then((r) => r.data);

// ── Annonces (bandeau / modale d'ouverture) ──
export interface AnnouncementInput {
  kind: AnnouncementKind; title: string; message: string; starts_at: string; ends_at: string; active: boolean;
}
export const getActiveAnnouncements = () =>
  api.get<{ items: Announcement[] }>('/api/v1/announcements/active').then((r) => r.data.items);
export const dismissAnnouncement = (id: number) => api.post(`/api/v1/announcements/${id}/dismiss`).then((r) => r.data);
export const getAnnouncements = () => api.get<AnnouncementAdmin[]>('/api/v1/announcements').then((r) => r.data);
export const createAnnouncement = (data: AnnouncementInput) => api.post('/api/v1/announcements', data).then((r) => r.data);
export const updateAnnouncement = (id: number, data: AnnouncementInput) =>
  api.put(`/api/v1/announcements/${id}`, data).then((r) => r.data);
export const deleteAnnouncement = (id: number) => api.delete(`/api/v1/announcements/${id}`).then((r) => r.data);

// ── Le Mur de l'IA ──
export const getWall = (before?: number) =>
  api.get<{ items: WallPost[]; has_more: boolean; reactions: string[] }>('/api/v1/wall', { params: before ? { before } : undefined }).then((r) => r.data);
export const createWallPost = (body: string, quoteId?: number | null) =>
  api.post<WallPost>('/api/v1/wall', { body, quote_id: quoteId || undefined }).then((r) => r.data);
export const updateWallPost = (id: number, body: string) => api.put<WallPost>(`/api/v1/wall/${id}`, { body }).then((r) => r.data);
export const deleteWallPost = (id: number) => api.delete(`/api/v1/wall/${id}`).then((r) => r.data);
export const reactWallPost = (id: number, emoji: string) =>
  api.post<WallPost>(`/api/v1/wall/${id}/reactions`, { emoji }).then((r) => r.data);

// Programmation d'un message (réservé IAnimateur/Admin) : visible et notifié à la date choisie.
export const createScheduledWallPost = (body: string, scheduledAt: string) =>
  api.post<{ id: number; body: string; scheduled_at: string; scheduled: boolean }>('/api/v1/wall/scheduled', { body, scheduled_at: scheduledAt }).then((r) => r.data);
export const getScheduledWallPosts = () =>
  api.get<{ items: ScheduledWallPost[] }>('/api/v1/wall/scheduled').then((r) => r.data);

// Commentaires rattachés à un message : renvoient le message à jour.
export const createWallComment = (postId: number, body: string) =>
  api.post<WallPost>(`/api/v1/wall/${postId}/comments`, { body }).then((r) => r.data);
export const updateWallComment = (id: number, body: string) =>
  api.put<WallPost>(`/api/v1/wall/comments/${id}`, { body }).then((r) => r.data);
export const deleteWallComment = (id: number) =>
  api.delete<WallPost>(`/api/v1/wall/comments/${id}`).then((r) => r.data);

// ── Pastilles « nouveau » du menu ──
export type BadgeCounts = Partial<Record<'ressources' | 'experimentations' | 'risques' | 'votes' | 'mur' | 'prompts' | 'admin' | 'votes_closing', number>>;
export const getBadges = () => api.get<BadgeCounts>('/api/v1/badges').then((r) => r.data);
export const markSectionSeen = (section: string) => api.post(`/api/v1/badges/${section}/seen`).then((r) => r.data);

// ── Tags « @ » ──
export interface MentionUser { id: number; display_name: string; direction: string | null; avatar_v: number | null }
export const searchMentions = (q: string) =>
  api.get<MentionUser[]>('/api/v1/mentions/search', { params: { q } }).then((r) => r.data);

export { API_URL };
