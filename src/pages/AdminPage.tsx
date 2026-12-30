import { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Eye,
  KeyRound,
  LogOut,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  addOpsLogEntry,
  createAdminUser,
  deleteAdminUser,
  deleteOpsLogEntry,
  getAdminUsers,
  getOpsLogEntries,
  revokeAdminUserSessions,
  updateAdminUser,
  type AdminUsersResponse,
  type OpsLogCategory,
  type OpsLogEntry,
  type PanelRole,
  type PanelUserInfo,
} from '../lib/apiService';
import { useMonitor } from '../lib/MonitorContext';
import {
  Band,
  Button,
  Confirm,
  Empty,
  Field,
  Figure,
  Loading,
  Notice,
  PasswordInput,
  Section,
  Select,
  Tag,
} from '../components/ui';

const GRADE_DETAILS: Record<
  PanelRole,
  {
    label: string;
    short: string;
    tone: 'crit' | 'warn' | 'neutral';
    icon: typeof ShieldCheck;
    allowed: string[];
    blocked: string[];
  }
> = {
  admin: {
    label: 'Administrateur',
    short: 'Contrôle total du panel, des comptes, de la sécurité et du serveur.',
    tone: 'crit',
    icon: ShieldCheck,
    allowed: [
      'Gérer les comptes, les grades et les sessions actives',
      'Modifier la sécurité, le pare-feu UFW, le système d’alerte et les Nodes',
      'Installer, mettre à jour ou supprimer les modules et Linux-Monitor',
      'Redémarrer / éteindre le serveur et publier dans le Journal d’interventions',
    ],
    blocked: ['Aucune restriction'],
  },
  operator: {
    label: 'Opérateur',
    short: 'Exploitation quotidienne sans accès aux réglages critiques de sécurité.',
    tone: 'warn',
    icon: Wrench,
    allowed: [
      'Consulter toutes les métriques, graphiques, journaux et l’écran NOC',
      'Démarrer, arrêter ou redémarrer les services systemd et conteneurs Docker',
      'Lancer un Speedtest, une sauvegarde manuelle ou une MAJ APT',
      'Publier des notes horodatées dans le Journal d’interventions (+ système d’alerte)',
    ],
    blocked: [
      'Créer ou modifier des comptes / grades / sessions',
      'Modifier le pare-feu UFW, le système d’alerte ou les serveurs Nodes',
      'Installer/supprimer des modules ou redémarrer/éteindre la machine',
    ],
  },
  viewer: {
    label: 'Lecteur',
    short: 'Supervision en lecture seule stricte, idéal pour un invité ou un écran TV.',
    tone: 'neutral',
    icon: Eye,
    allowed: [
      'Consulter les tableaux de bord, graphiques SQLite et l’écran plein écran NOC',
      'Lire les services, disques, réseau, journaux et le Journal d’interventions',
    ],
    blocked: [
      'Toute action de modification, redémarrage ou exécution (bloqué côté API en 403)',
      'Accès à l’espace Administration et aux sessions actives',
    ],
  },
};

const OPS_CATEGORIES: Record<OpsLogCategory, { label: string; tone: 'neutral' | 'warn' | 'crit' | 'ok' }> = {
  note: { label: 'Note', tone: 'neutral' },
  maintenance: { label: 'Maintenance', tone: 'warn' },
  incident: { label: 'Incident', tone: 'crit' },
  deployment: { label: 'Déploiement', tone: 'ok' },
};

export function AdminPage() {
  const { auth } = useMonitor();
  const [data, setData] = useState<AdminUsersResponse | null>(null);
  const [entries, setEntries] = useState<OpsLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Formulaire de création d'utilisateur
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<PanelRole>('operator');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [creating, setCreating] = useState(false);

  // Actions utilisateur
  const [busyUserId, setBusyUserId] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<PanelUserInfo | null>(null);
  const [resetPwdUser, setResetPwdUser] = useState<PanelUserInfo | null>(null);
  const [resetPwdValue, setResetPwdValue] = useState('');

  // Formulaire Journal d'interventions (Ops Log)
  const [opsMessage, setOpsMessage] = useState('');
  const [opsCategory, setOpsCategory] = useState<OpsLogCategory>('maintenance');
  const [opsDiscord, setOpsDiscord] = useState(true);
  const [postingOps, setPostingOps] = useState(false);

  const load = useCallback(async () => {
    try {
      const [usersRes, opsRes] = await Promise.all([
        getAdminUsers(),
        getOpsLogEntries(50).catch(() => ({ entries: [], pinned: { content: '', updatedAt: '' } })),
      ]);
      setData(usersRes);
      setEntries(opsRes.entries ?? []);
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Impossible de charger l'administration.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (auth.role === 'admin') {
      void load();
    } else {
      setLoading(false);
    }
  }, [auth.role, load]);

  if (auth.role !== 'admin') {
    return (
      <Empty icon={ShieldCheck} title="Accès réservé aux Administrateurs">
        <p>Votre grade actuel ne permet pas d&apos;accéder à la gestion des comptes et des permissions.</p>
      </Empty>
    );
  }

  if (loading && !data) {
    return <Loading>Chargement de l&apos;espace Administration…</Loading>;
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setFeedback(null);
    try {
      const res = await createAdminUser({
        username: username.trim(),
        displayName: displayName.trim() || undefined,
        role,
        password,
      });
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setUsername('');
        setDisplayName('');
        setPassword('');
        setRole('operator');
        await load();
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleRoleChange(user: PanelUserInfo, nextRole: PanelRole) {
    setBusyUserId(user.id);
    setFeedback(null);
    try {
      const res = await updateAdminUser(user.id, { role: nextRole });
      setFeedback({ ok: res.ok, text: res.message });
      await load();
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleToggleEnabled(user: PanelUserInfo) {
    setBusyUserId(user.id);
    setFeedback(null);
    try {
      const res = await updateAdminUser(user.id, { enabled: !user.enabled });
      setFeedback({ ok: res.ok, text: res.message });
      await load();
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleResetPassword() {
    if (!resetPwdUser || resetPwdValue.length < 8) return;
    setBusyUserId(resetPwdUser.id);
    setFeedback(null);
    try {
      const res = await updateAdminUser(resetPwdUser.id, { password: resetPwdValue });
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setResetPwdUser(null);
        setResetPwdValue('');
      }
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleRevokeSessions(user: PanelUserInfo) {
    setBusyUserId(user.id);
    setFeedback(null);
    try {
      const res = await revokeAdminUserSessions(user.id);
      setFeedback({ ok: res.ok, text: res.message });
      await load();
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleDeleteUser() {
    if (!confirmDelete) return;
    setBusyUserId(confirmDelete.id);
    setFeedback(null);
    try {
      const res = await deleteAdminUser(confirmDelete.id);
      setFeedback({ ok: res.ok, text: res.message });
      setConfirmDelete(null);
      await load();
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleAddOps() {
    if (!opsMessage.trim()) return;
    setPostingOps(true);
    setFeedback(null);
    try {
      const res = await addOpsLogEntry({
        message: opsMessage.trim(),
        category: opsCategory,
        notifyDiscord: opsDiscord,
      });
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok && res.entry) {
        setEntries((prev) => [res.entry!, ...prev]);
        setOpsMessage('');
      }
    } finally {
      setPostingOps(false);
    }
  }

  async function handleDeleteOps(id: number) {
    const res = await deleteOpsLogEntry(id);
    if (res.ok) {
      setEntries((prev) => prev.filter((e) => e.id !== id));
    } else {
      setFeedback({ ok: false, text: res.message });
    }
  }

  const stats = data?.stats;
  const users = data?.users ?? [];
  const selectedGrade = GRADE_DETAILS[role];

  return (
    <>
      {feedback && (
        <Notice band tone={feedback.ok ? 'ok' : 'crit'} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Notice>
      )}

      <div className="cells grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        <Figure label="Comptes du panel" value={String(stats?.total ?? users.length)} sub="Indépendants de Linux" />
        <Figure label="Administrateurs" value={String(stats?.admins ?? 0)} tone="crit" />
        <Figure label="Opérateurs" value={String(stats?.operators ?? 0)} tone="warn" />
        <Figure label="Lecteurs" value={String(stats?.viewers ?? 0)} />
        <Figure label="Sessions actives" value={String(stats?.activeSessions ?? 0)} tone="ok" />
      </div>

      {/* Explication claire des 3 grades */}
      <Band
        title="Comprendre les grades du panel"
        hint="Les comptes créés ici sont stockés dans SQLite (chiffrés PBKDF2-SHA256) et totalement séparés des comptes système Linux (/etc/passwd) : aucun accès SSH n'est accordé."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          {(['admin', 'operator', 'viewer'] as PanelRole[]).map((r) => {
            const g = GRADE_DETAILS[r];
            const Icon = g.icon;
            return (
              <div key={r} className="rounded-xl border border-line bg-well/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-semibold">
                    <Icon size={16} />
                    {g.label}
                  </span>
                  <Tag tone={g.tone}>{r}</Tag>
                </div>
                <p className="mt-1.5 text-sm text-fg-2">{g.short}</p>
                <div className="mt-3 space-y-1.5 border-t border-line pt-3 text-xs">
                  {g.allowed.map((item) => (
                    <p key={item} className="flex items-start gap-1.5 text-fg-2">
                      <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-ok" />
                      <span>{item}</span>
                    </p>
                  ))}
                  {r !== 'admin' &&
                    g.blocked.map((item) => (
                      <p key={item} className="flex items-start gap-1.5 text-fg-3">
                        <XCircle size={13} className="mt-0.5 shrink-0 text-crit" />
                        <span>{item}</span>
                      </p>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      </Band>

      {/* Création d'un compte */}
      <Section
        title="Créer un compte"
        hint="Ajoutez un collaborateur ou un compte de supervision avec le grade adapté."
      >
        <form onSubmit={(e) => void handleCreateUser(e)} className="space-y-5">
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Field label="Identifiant de connexion" hint="Lettres, chiffres, . _ - (2 à 48 caractères).">
              <input
                className="input font-mono text-sm"
                required
                minLength={2}
                maxLength={48}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ex: lucas.ops"
              />
            </Field>
            <Field label="Nom affiché (optionnel)" hint="Affiché dans le Journal d'interventions et l'audit.">
              <input
                className="input text-sm"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="ex: Lucas (Équipe Infra)"
              />
            </Field>
            <Field label="Grade (permissions)">
              <Select value={role} onChange={(e) => setRole(e.target.value as PanelRole)}>
                <option value="admin">Administrateur — Contrôle total</option>
                <option value="operator">Opérateur — Exploitation quotidienne</option>
                <option value="viewer">Lecteur — Lecture seule stricte</option>
              </Select>
            </Field>
            <Field label="Mot de passe initial" hint="8 caractères minimum.">
              <PasswordInput
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                visible={showPwd}
                onVisibleChange={setShowPwd}
                placeholder="Mot de passe sécurisé"
              />
            </Field>
          </div>

          <div className="rounded-lg border border-line bg-well/60 px-4 py-3 text-sm">
            <p className="font-medium">
              Résumé du grade sélectionné : <span className="text-fg">{selectedGrade.label}</span>
            </p>
            <p className="mt-0.5 text-fg-2">{selectedGrade.short}</p>
          </div>

          <Button
            type="submit"
            variant="primary"
            icon={UserPlus}
            loading={creating}
            disabled={!username.trim() || password.length < 8}
          >
            Créer le compte
          </Button>
        </form>
      </Section>

      {/* Liste des comptes */}
      <Band title="Comptes enregistrés" hint={`${users.length} compte${users.length > 1 ? 's' : ''}`} flush>
        <div className="tbl-fit">
          <table className="tbl tbl-stack">
            <thead>
              <tr>
                <th>Identifiant</th>
                <th>Grade</th>
                <th>Statut</th>
                <th className="num">Sessions</th>
                <th>Dernière connexion</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const g = GRADE_DETAILS[u.role] ?? GRADE_DETAILS.viewer;
                const busy = busyUserId === u.id;
                return (
                  <tr key={`${u.isPrimaryAdmin ? 'primary' : u.id}`}>
                    <td data-label="Identifiant">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-medium">{u.username}</span>
                        {u.isPrimaryAdmin && <Tag tone="ok">Principal</Tag>}
                      </div>
                      {u.displayName && u.displayName !== u.username && (
                        <p className="text-xs text-fg-2">{u.displayName}</p>
                      )}
                    </td>
                    <td data-label="Grade">
                      {u.isPrimaryAdmin ? (
                        <Tag tone={g.tone}>{g.label}</Tag>
                      ) : (
                        <Select
                          className="w-40"
                          aria-label={`Grade de ${u.username}`}
                          disabled={busy}
                          value={u.role}
                          onChange={(e) => void handleRoleChange(u, e.target.value as PanelRole)}
                        >
                          <option value="admin">Administrateur</option>
                          <option value="operator">Opérateur</option>
                          <option value="viewer">Lecteur</option>
                        </Select>
                      )}
                    </td>
                    <td data-label="Statut">
                      <Tag tone={u.enabled ? 'ok' : 'crit'}>{u.enabled ? 'Actif' : 'Désactivé'}</Tag>
                    </td>
                    <td data-label="Sessions" className="num font-mono">
                      {u.activeSessions}
                    </td>
                    <td data-label="Dernière connexion" className="text-sm text-fg-2">
                      {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('fr-FR') : '—'}
                    </td>
                    <td data-label="Actions">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {u.activeSessions > 0 && (
                          <Button
                            small
                            variant="ghost"
                            icon={LogOut}
                            disabled={busy}
                            onClick={() => void handleRevokeSessions(u)}
                            title="Déconnecter les sessions de ce compte"
                          >
                            Déco.
                          </Button>
                        )}
                        {!u.isPrimaryAdmin && (
                          <>
                            <Button
                              small
                              variant="ghost"
                              icon={KeyRound}
                              disabled={busy}
                              onClick={() => {
                                setResetPwdUser(u);
                                setResetPwdValue('');
                              }}
                              title="Réinitialiser le mot de passe"
                            >
                              MDP
                            </Button>
                            <Button
                              small
                              variant="ghost"
                              disabled={busy}
                              onClick={() => void handleToggleEnabled(u)}
                            >
                              {u.enabled ? 'Désactiver' : 'Activer'}
                            </Button>
                            <Button
                              small
                              variant="danger"
                              icon={Trash2}
                              disabled={busy}
                              onClick={() => setConfirmDelete(u)}
                              title="Supprimer le compte"
                            >
                              Supprimer
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Band>

      {/* Modale inline de réinitialisation MDP */}
      {resetPwdUser && (
        <Section
          title={`Réinitialiser le mot de passe de ${resetPwdUser.username}`}
          hint="Toutes les sessions actives de ce compte seront immédiatement déconnectées."
        >
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Nouveau mot de passe (min. 8 car.)" className="min-w-64 flex-1">
              <input
                type="password"
                className="input"
                minLength={8}
                value={resetPwdValue}
                onChange={(e) => setResetPwdValue(e.target.value)}
                placeholder="Nouveau mot de passe"
              />
            </Field>
            <Button
              variant="primary"
              disabled={resetPwdValue.length < 8 || busyUserId === resetPwdUser.id}
              onClick={() => void handleResetPassword()}
            >
              Enregistrer
            </Button>
            <Button variant="ghost" onClick={() => setResetPwdUser(null)}>
              Annuler
            </Button>
          </div>
        </Section>
      )}

      {/* Journal d'interventions (Ops Log) en pleine page */}
      <Section
        title="Journal d'interventions (Ops Log)"
        hint="Consignez les maintenances, mises à jour noyau ou incidents sur ce serveur avec horodatage et envoi optionnel via le système d'alerte."
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(OPS_CATEGORIES) as OpsLogCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setOpsCategory(cat)}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                  opsCategory === cat
                    ? 'bg-fg text-plane'
                    : 'bg-fg/[0.06] text-fg-2 hover:bg-fg/[0.12] hover:text-fg'
                }`}
              >
                {OPS_CATEGORIES[cat].label}
              </button>
            ))}
          </div>

          <textarea
            rows={3}
            maxLength={1500}
            value={opsMessage}
            onChange={(e) => setOpsMessage(e.target.value)}
            placeholder="Ex : 14h20 — MAJ noyau Linux effectuée, redémarrage planifié dimanche à 03h00."
            className="input resize-y text-sm"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-fg-2">
              <input
                type="checkbox"
                checked={opsDiscord}
                onChange={(e) => setOpsDiscord(e.target.checked)}
                className="h-4 w-4 accent-cpu"
              />
              <BellRing size={14} />
              Envoyer via le système d&apos;alerte
            </label>
            <Button
              variant="primary"
              icon={Send}
              loading={postingOps}
              disabled={!opsMessage.trim()}
              onClick={() => void handleAddOps()}
            >
              Publier l&apos;intervention
            </Button>
          </div>

          <div className="divide-y divide-line rounded-xl border border-line bg-well/40">
            {entries.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-fg-2">
                Aucune note d&apos;intervention enregistrée pour le moment.
              </p>
            ) : (
              entries.map((entry) => {
                const meta = OPS_CATEGORIES[entry.category] ?? OPS_CATEGORIES.note;
                const roleMeta = GRADE_DETAILS[entry.authorRole] ?? GRADE_DETAILS.viewer;
                return (
                  <div key={entry.id} className="flex items-start justify-between gap-4 px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono text-fg-3">
                          {new Date(entry.timestamp).toLocaleString('fr-FR', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span className="font-semibold text-fg">{entry.author}</span>
                        <Tag tone={roleMeta.tone}>{roleMeta.label}</Tag>
                        <Tag tone={meta.tone}>{meta.label}</Tag>
                        {entry.syncedDiscord && <Tag tone="ok">Alerte envoyée</Tag>}
                      </div>
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-fg-2">{entry.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteOps(entry.id)}
                      title="Supprimer cette note"
                      className="shrink-0 rounded p-1.5 text-fg-3 hover:bg-fg/[0.08] hover:text-crit-ink"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </Section>

      {confirmDelete && (
        <Confirm
          question={
            <>
              Supprimer le compte <strong>{confirmDelete.username}</strong> ? Toutes ses sessions actives seront
              révoquées immédiatement.
            </>
          }
          confirmLabel="Supprimer définitivement"
          danger
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => void handleDeleteUser()}
        />
      )}
    </>
  );
}
