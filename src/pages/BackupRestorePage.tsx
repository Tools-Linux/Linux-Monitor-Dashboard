import { useCallback, useEffect, useRef, useState } from 'react';
import { Archive, Blocks, CheckCircle2, Download, Loader2, RefreshCw, RotateCcw, Save } from 'lucide-react';
import {
  createBackup,
  exportBackup,
  getBackupRestoreDetails,
  restoreBackup,
  saveBackupRestoreConfig,
  type BackupRestoreDetails,
} from '../lib/apiService';
import {
  Band,
  Button,
  Confirm,
  Empty,
  Field,
  Figure,
  IconButton,
  Loading,
  Notice,
  Select,
  SettingRow,
  Switch,
} from '../components/ui';

const GOOD_TO_KNOW = [
  {
    title: 'Ce qui est sauvegardé',
    text: 'Uniquement les chemins listés, par défaut /etc et /home s’ils existent. La racine / est interdite et les disques montés sous ces chemins sont ignorés.',
  },
  {
    title: 'Où vont les archives',
    text: 'Dans des fichiers .tar.gz sur ce serveur. Rien n’est envoyé vers un cloud et rien n’est chiffré.',
  },
  {
    title: 'Données sensibles',
    text: 'Certains chemins, notamment /etc, en contiennent : protégez le disque et les archives exportées.',
  },
  {
    title: 'Rétention',
    text: 'Contenu, propriétaires et permissions sont conservés. Au-delà de la limite, les archives les plus anciennes sont supprimées.',
  },
  {
    title: 'Export et restauration',
    text: 'L’export télécharge une copie et laisse l’archive sur le serveur. La restauration réécrit les fichiers à leur emplacement d’origine et peut remplacer leur contenu actuel.',
  },
];

function formatBytes(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(0)} KB`;
}

export function BackupRestorePage() {
  const [details, setDetails] = useState<BackupRestoreDetails | null>(null);
  const [sourcesText, setSourcesText] = useState('');
  const [destination, setDestination] = useState('/var/backups/linux-monitor');
  const [automaticEnabled, setAutomaticEnabled] = useState(true);
  const [retention, setRetention] = useState(7);
  const [schedule, setSchedule] = useState<'daily' | 'weekly'>('daily');
  const [notifyDiscord, setNotifyDiscord] = useState(false);
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState('');
  const [confirmRestore, setConfirmRestore] = useState<string | null>(null);
  const [exportingBackupId, setExportingBackupId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const initialized = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const next = await getBackupRestoreDetails();
      setDetails(next);
      if (!initialized.current && next.summary.installed) {
        setSourcesText(next.config.sources.join('\n'));
        setDestination(next.config.destination);
        setAutomaticEnabled(next.config.enabled ?? true);
        setRetention(next.config.retention);
        setSchedule(next.config.schedule === 'weekly' ? 'weekly' : 'daily');
        setNotifyDiscord(Boolean(next.config.notifyDiscord));
        setDiscordWebhookUrl(next.config.discordWebhookUrl ?? '');
        initialized.current = true;
      }
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible de charger le module de sauvegarde.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), details?.summary.busy ? 2000 : 15000);
    return () => window.clearInterval(timer);
  }, [details?.summary.busy, refresh]);

  async function handleBackup() {
    setFeedback(null);
    try {
      const result = await createBackup();
      setFeedback({ ok: result.ok, message: result.message });
      await refresh();
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible de lancer la sauvegarde.',
      });
    }
  }

  async function handleRestore(backupId: string) {
    setConfirmRestore(null);
    setFeedback(null);
    try {
      const result = await restoreBackup(backupId);
      setFeedback({ ok: result.ok, message: result.message });
      await refresh();
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible de lancer la restauration.',
      });
    }
  }

  async function handleExport(backupId: string) {
    setExportingBackupId(backupId);
    setFeedback(null);
    try {
      await exportBackup(backupId);
      setFeedback({ ok: true, message: `Archive ${backupId} téléchargée.` });
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible d’exporter cette archive.',
      });
    } finally {
      setExportingBackupId(null);
    }
  }

  async function handleSave() {
    setSaving(true);
    setFeedback(null);
    try {
      const result = await saveBackupRestoreConfig({
        enabled: automaticEnabled,
        sources: sourcesText.split(/\r?\n/).map((path) => path.trim()).filter(Boolean),
        destination,
        retention,
        schedule,
        notifyDiscord,
        discordWebhookUrl: discordWebhookUrl.trim(),
      });
      setFeedback({ ok: result.ok, message: result.message });
      if (result.ok && result.config) {
        setDetails((current) => current
          ? { ...current, config: result.config! }
          : current);
      }
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'Impossible d’enregistrer la configuration.',
      });
    } finally {
      setSaving(false);
      await refresh();
    }
  }

  const busy = Boolean(details?.summary.busy);
  const configuredAutomaticEnabled = details?.config.enabled ?? true;

  if (loading && !details) return <Loading>Chargement des sauvegardes…</Loading>;

  const notice = feedback && (
    <Notice band tone={feedback.ok ? 'ok' : 'crit'} onDismiss={() => setFeedback(null)}>
      {feedback.message}
    </Notice>
  );

  if (!details?.summary.installed) {
    return (
      <>
        {notice}
        <Empty icon={Archive} title="Le module de sauvegarde n'est pas installé">
          <p>Installez Linux-Monitor Backup depuis le catalogue pour planifier vos sauvegardes.</p>
          <a href="#/modules" className="btn btn-primary mt-5">
            <Blocks size={15} /> Ouvrir les modules
          </a>
        </Empty>
      </>
    );
  }

  const totalSize = details.backups.reduce((sum, backup) => sum + backup.sizeBytes, 0);
  const { lastTaskState, lastTaskMessage } = details.summary;
  const timerOk = !configuredAutomaticEnabled || details.timerStatus === 'active';

  return (
    <>
      {notice}

      <div className="cells sm:grid-cols-3">
        <Figure
          label="Archives disponibles"
          value={String(details.backups.length)}
          sub={details.backups.length > 0 ? `${formatBytes(totalSize)} au total` : 'Aucune pour le moment'}
        />
        <Figure
          label="Fréquence"
          value={
            !configuredAutomaticEnabled
              ? 'Manuelle'
              : details.config.schedule === 'weekly'
                ? 'Hebdomadaire'
                : 'Quotidienne'
          }
          sub={
            !configuredAutomaticEnabled
              ? 'Sauvegardes automatiques désactivées'
              : details.config.schedule === 'weekly'
                ? 'Le lundi à 02:00'
                : 'Chaque nuit à 02:00'
          }
        />
        <Figure
          label="Minuteur systemd"
          value={
            !configuredAutomaticEnabled
              ? 'Désactivé'
              : details.timerStatus === 'active'
                ? 'Actif'
                : details.timerStatus
          }
          tone={timerOk ? 'ok' : 'warn'}
          sub={timerOk ? undefined : 'Les sauvegardes automatiques ne partiront pas'}
        />
      </div>

      <Band
        title="Archives"
        hint="Une restauration remplace les fichiers actuels du serveur. Vérifiez l'archive et les chemins avant de confirmer."
        flush
        className="pb-0"
        actions={
          <>
            <Button
              variant="primary"
              icon={Archive}
              loading={busy && details.summary.busyAction === 'backup'}
              disabled={busy}
              onClick={() => void handleBackup()}
            >
              Lancer une sauvegarde
            </Button>
            <IconButton icon={RefreshCw} label="Actualiser" onClick={() => void refresh()} />
          </>
        }
      >
        {busy ? (
          <p className="gutter flex items-center gap-2.5 pb-5 font-medium" role="status">
            <Loader2 size={15} className="shrink-0 animate-spin" />
            {lastTaskMessage}
          </p>
        ) : lastTaskState === 'failed' ? (
          <div className="gutter pb-5">
            <Notice tone="crit">{lastTaskMessage}</Notice>
          </div>
        ) : (
          lastTaskState === 'succeeded' && (
            <p className="gutter flex items-center gap-2 pb-5 text-sm text-fg-2">
              <CheckCircle2 size={15} className="shrink-0 text-ok" />
              {lastTaskMessage}
            </p>
          )
        )}

        {details.backups.length === 0 ? (
          <p className="border-t border-line px-6 py-12 text-center text-fg-2">
            Aucune archive. Lancez une sauvegarde ou attendez le prochain passage planifié.
          </p>
        ) : (
          <ul>
            {details.backups.map((backup) => (
              <li
                key={backup.id}
                className="gutter flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line py-3 transition-colors hover:bg-fg/[0.035]"
              >
                <div className="min-w-0">
                  <p className="break-all font-mono text-sm font-medium">{backup.id}</p>
                  <p className="mt-0.5 text-sm text-fg-2">
                    {new Date(backup.createdAt).toLocaleString('fr-FR')}, {formatBytes(backup.sizeBytes)}
                  </p>
                </div>
                {confirmRestore === backup.id ? (
                  <Confirm
                    danger
                    question="Remplacer les fichiers actuels ?"
                    confirmLabel="Restaurer"
                    onConfirm={() => void handleRestore(backup.id)}
                    onCancel={() => setConfirmRestore(null)}
                  />
                ) : (
                  <div className="flex items-center gap-2">
                    <Button
                      small
                      variant="ghost"
                      icon={Download}
                      loading={exportingBackupId === backup.id}
                      disabled={busy || exportingBackupId !== null}
                      onClick={() => void handleExport(backup.id)}
                    >
                      Exporter
                    </Button>
                    <Button small icon={RotateCcw} disabled={busy} onClick={() => setConfirmRestore(backup.id)}>
                      Restaurer
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Band>

      <div className="cells xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Band title="Planification et rétention">
          <SettingRow
            title="Sauvegardes automatiques"
            hint="À 02:00, par un minuteur systemd. Désactivées, les sauvegardes manuelles restent possibles."
          >
            <Switch
              checked={automaticEnabled}
              onChange={setAutomaticEnabled}
              label="Activer les sauvegardes automatiques"
              disabled={busy}
            />
          </SettingRow>
          <div className="grid gap-x-6 gap-y-5 border-t border-line pt-5 sm:grid-cols-2">
            <Field label="Fréquence">
              <Select
                value={schedule}
                onChange={(event) => setSchedule(event.target.value as 'daily' | 'weekly')}
                disabled={busy}
              >
                <option value="daily">Tous les jours à 02:00</option>
                <option value="weekly">Chaque lundi à 02:00</option>
              </Select>
            </Field>
            <Field label="Archives à conserver (1 à 365)">
              <input
                className="input"
                type="number"
                min={1}
                max={365}
                value={retention}
                onChange={(event) => setRetention(Number(event.target.value))}
                disabled={busy}
              />
            </Field>
            <Field
              className="sm:col-span-2"
              label="Chemins à sauvegarder"
              hint="Un chemin absolu par ligne. La racine / n'est pas acceptée."
            >
              <textarea
                className="input min-h-24 font-mono text-sm"
                value={sourcesText}
                onChange={(event) => setSourcesText(event.target.value)}
                disabled={busy}
                placeholder="/etc&#10;/home"
              />
            </Field>
            <Field className="sm:col-span-2" label="Dossier des archives">
              <input
                className="input font-mono text-sm"
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
                disabled={busy}
              />
            </Field>
          </div>

          <div className="mt-5 border-t border-line pt-4">
            <SettingRow
              title="Alertes Discord"
              hint="Envoie un embed lors d'une sauvegarde réussie, d'un échec ou d'une restauration d'archive."
            >
              <Switch
                checked={notifyDiscord}
                onChange={setNotifyDiscord}
                label="Activer les alertes Discord pour les sauvegardes"
                disabled={busy}
              />
            </SettingRow>
            {notifyDiscord && (
              <Field
                className="mt-3"
                label="Webhook Discord spécifique (optionnel)"
                hint="Laissez vide pour utiliser le webhook global configuré dans les Paramètres."
              >
                <input
                  type="url"
                  className="input font-mono text-sm"
                  value={discordWebhookUrl}
                  onChange={(event) => setDiscordWebhookUrl(event.target.value)}
                  disabled={busy}
                  placeholder="https://discord.com/api/webhooks/..."
                />
              </Field>
            )}
          </div>

          <Button
            variant="primary"
            className="mt-6"
            icon={Save}
            loading={saving}
            disabled={busy}
            onClick={() => void handleSave()}
          >
            Enregistrer la planification
          </Button>
        </Band>

        <Band title="Bon à savoir">
          <dl className="space-y-4">
            {GOOD_TO_KNOW.map((item) => (
              <div key={item.title}>
                <dt className="font-medium">{item.title}</dt>
                <dd className="mt-0.5 max-w-[60ch] text-sm text-fg-2">{item.text}</dd>
              </div>
            ))}
          </dl>
        </Band>
      </div>
    </>
  );
}
