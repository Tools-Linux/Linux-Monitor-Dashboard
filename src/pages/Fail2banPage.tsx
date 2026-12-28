import { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Bell,
  CheckCircle2,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import {
  fail2banBanIp,
  fail2banUnbanIp,
  getFail2banDetails,
  saveFail2banConfig,
  type Fail2banDetails,
} from '../lib/apiService';
import { Band, Button, Field, Figure, Notice, Section, Select, SettingRow, Status, Switch, Tag } from '../components/ui';

export function Fail2banPage() {
  const [details, setDetails] = useState<Fail2banDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [banJail, setBanJail] = useState('sshd');
  const [banIp, setBanIp] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [notifyOnBan, setNotifyOnBan] = useState(true);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  const load = useCallback(async (force = false) => {
    try {
      const data = await getFail2banDetails(force);
      setDetails(data);
      setNotifyOnBan(data.config.notifyOnBan);
      setWebhookUrl(data.config.discordWebhookUrl || '');
      if (data.jails.length > 0 && !data.jails.some((j) => j.name === banJail)) {
        setBanJail(data.jails[0].name);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger Fail2ban.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [banJail]);

  useEffect(() => {
    void load(false);
    const id = window.setInterval(() => void load(false), 15000);
    return () => window.clearInterval(id);
  }, [load]);

  async function handleBan() {
    if (!banIp.trim()) return;
    setBusyAction('ban');
    setFeedback(null);
    try {
      const res = await fail2banBanIp(banJail, banIp.trim());
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setBanIp('');
        await load(false);
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleUnban(jail: string, ip: string) {
    setBusyAction(`${jail}:${ip}`);
    setFeedback(null);
    try {
      const res = await fail2banUnbanIp(jail, ip);
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) await load(false);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSaveConfig() {
    setSavingConfig(true);
    setFeedback(null);
    try {
      const res = await saveFail2banConfig({
        notifyOnBan,
        discordWebhookUrl: webhookUrl.trim(),
      });
      setFeedback({ ok: res.ok, text: res.message });
    } finally {
      setSavingConfig(false);
    }
  }

  const allBannedRows = (details?.jails ?? []).flatMap((j) =>
    j.bannedIps.map((ip) => ({ jail: j.name, ip }))
  );

  return (
    <>
      <Band
        title="Fail2ban & Pare-feu UFW"
        hint="Surveillance temps réel des IP bannies, débannissement en 1 clic et alertes multi-canaux."
        actions={
          <Button
            small
            icon={RefreshCw}
            loading={refreshing}
            onClick={() => {
              setRefreshing(true);
              void load(true);
            }}
          >
            Actualiser
          </Button>
        }
      >
        {error && (
          <Notice tone="crit" className="mb-5">
            {error}
          </Notice>
        )}

        {details && !details.fail2banInstalled && (
          <Notice tone="warn" icon={ShieldAlert} title="Fail2ban n'est pas installé sur ce serveur" className="mb-5">
            Installez-le avec <code className="code">sudo apt install -y fail2ban && sudo systemctl enable --now fail2ban</code>{' '}
            ou réinstallez le module depuis l&apos;onglet Modules.
          </Notice>
        )}

        {details && details.fail2banInstalled && !details.fail2banActive && (
          <Notice tone="warn" icon={ShieldAlert} title="Le service fail2ban est arrêté" className="mb-5">
            Démarrez-le depuis l&apos;onglet <strong>Services</strong> ou via{' '}
            <code className="code">sudo systemctl start fail2ban</code>.
          </Notice>
        )}

        {feedback && (
          <Notice tone={feedback.ok ? 'ok' : 'crit'} className="mb-5">
            {feedback.text}
          </Notice>
        )}

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <Figure
            label="Service Fail2ban"
            value={loading ? '…' : details?.fail2banActive ? 'Actif' : 'Inactif'}
            sub={
              <Status tone={details?.fail2banActive ? 'ok' : 'warn'}>
                {details?.fail2banInstalled ? 'fail2ban-client détecté' : 'Non installé'}
              </Status>
            }
          />
          <Figure
            label="Jails actives"
            value={loading ? '…' : String(details?.jails.length ?? 0)}
            sub="Protections surveillées"
          />
          <Figure
            label="IP actuellement bannies"
            value={loading ? '…' : String(details?.totalBanned ?? 0)}
            sub="Toutes jails confondues"
          />
          <Figure
            label="Pare-feu UFW"
            value={loading ? '…' : details?.ufwActive ? 'Actif' : details?.ufwInstalled ? 'Inactif' : 'Absent'}
            sub={`${details?.ufwRules.length ?? 0} règle(s) listée(s)`}
          />
        </div>
      </Band>

      <Band
        title="IP actuellement bannies"
        hint={`${allBannedRows.length} adresse(s) bloquée(s) en ce moment`}
        flush
        className="pb-0"
      >
        <div className="tbl-fit">
          <table className="tbl">
            <thead>
              <tr>
                <th>Adresse IP</th>
                <th>Jail</th>
                <th className="num">Action</th>
              </tr>
            </thead>
            <tbody>
              {allBannedRows.map((row) => (
                <tr key={`${row.jail}-${row.ip}`}>
                  <td className="font-mono font-medium">{row.ip}</td>
                  <td>
                    <Tag>{row.jail}</Tag>
                  </td>
                  <td className="num">
                    <Button
                      small
                      icon={Unlock}
                      loading={busyAction === `${row.jail}:${row.ip}`}
                      onClick={() => void handleUnban(row.jail, row.ip)}
                    >
                      Débannir
                    </Button>
                  </td>
                </tr>
              ))}
              {allBannedRows.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-10 text-center text-fg-2">
                    <span className="inline-flex items-center gap-2">
                      <CheckCircle2 size={16} className="text-ok" />
                      Aucune IP bannie actuellement.
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Band>

      <Band title="Jails Fail2ban" hint="Détails par service protégé (échecs et bans cumulés)" flush className="pb-0">
        <div className="tbl-fit">
          <table className="tbl">
            <thead>
              <tr>
                <th>Jail</th>
                <th className="num">Échecs actuels</th>
                <th className="num">Total échecs</th>
                <th className="num">Bannis actuels</th>
                <th className="num">Total bannis</th>
              </tr>
            </thead>
            <tbody>
              {(details?.jails ?? []).map((j) => (
                <tr key={j.name}>
                  <td className="font-mono font-medium">{j.name}</td>
                  <td className="num">{j.currentlyFailed}</td>
                  <td className="num text-fg-2">{j.totalFailed}</td>
                  <td className="num font-semibold">{j.currentlyBanned}</td>
                  <td className="num text-fg-2">{j.totalBanned}</td>
                </tr>
              ))}
              {(details?.jails ?? []).length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-fg-2">
                    {loading ? 'Chargement des jails…' : 'Aucune jail active détectée.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Band>

      <Section
        title="Bannir une IP manuellement"
        hint="Bloque immédiatement une adresse IPv4 ou IPv6 dans la jail choisie."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Jail cible">
            <Select value={banJail} onChange={(e) => setBanJail(e.target.value)}>
              {(details?.jails.length ? details.jails.map((j) => j.name) : ['sshd']).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Adresse IP" className="sm:col-span-2">
            <span className="flex gap-2">
              <input
                type="text"
                value={banIp}
                onChange={(e) => setBanIp(e.target.value)}
                placeholder="203.0.113.42"
                className="input min-w-0 font-mono text-sm"
              />
              <Button
                variant="danger"
                icon={Ban}
                loading={busyAction === 'ban'}
                disabled={!banIp.trim() || !details?.fail2banActive}
                onClick={() => void handleBan()}
              >
                Bannir
              </Button>
            </span>
          </Field>
        </div>
      </Section>

      <Section
        title="Règles UFW actives"
        hint="Aperçu rapide de votre pare-feu UFW (gestion complète dans l'onglet Pare-feu)."
        actions={
          <a href="#/firewall" className="btn btn-secondary btn-sm">
            Ouvrir Pare-feu
          </a>
        }
      >
        {details?.ufwRules && details.ufwRules.length > 0 ? (
          <ul className="space-y-1.5 font-mono text-xs text-fg-2">
            {details.ufwRules.map((rule, i) => (
              <li key={i} className="rounded-lg border border-line bg-surface px-3 py-2">
                {rule}
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-2 text-sm text-fg-2">
            <ShieldCheck size={16} className="text-fg-3" />
            {details?.ufwInstalled
              ? details.ufwActive
                ? 'UFW est actif sans règle numérotée.'
                : 'UFW est installé mais actuellement inactif.'
              : 'UFW n’est pas installé sur ce serveur.'}
          </p>
        )}
      </Section>

      <Section
        title="Alertes lors d'un bannissement"
        hint="Compatible automatiquement avec tous vos canaux actifs (Discord, Telegram, ntfy, Gotify, Webhook)."
        actions={
          <Button small icon={Save} loading={savingConfig} onClick={() => void handleSaveConfig()}>
            Enregistrer
          </Button>
        }
      >
        <SettingRow
          title="Notifier dès qu'une nouvelle IP est bannie"
          hint="Envoie une alerte sur vos canaux configurés à chaque nouveau ban Fail2ban."
        >
          <Switch checked={notifyOnBan} onChange={setNotifyOnBan} label="Activer les alertes Fail2ban" />
        </SettingRow>
        <Field
          label="Webhook Discord dédié (optionnel)"
          hint="Laissez vide pour utiliser les canaux globaux configurés dans Paramètres → Alertes & Canaux."
          className="mt-4"
        >
          <span className="flex items-center gap-2">
            <Bell size={15} className="shrink-0 text-fg-3" />
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://discord.com/api/webhooks/…"
              className="input font-mono text-sm"
            />
          </span>
        </Field>
      </Section>
    </>
  );
}
