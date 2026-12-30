import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Blocks,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  getDiskCleanerDetails,
  runDiskCleaner,
  type CleanerItem,
  type DiskCleanerDetails,
} from '../lib/apiService';
import { useMonitor } from '../lib/MonitorContext';
import type { Route } from '../lib/router';
import { Band, Button, Confirm, Empty, Figure, Loading, Notice, Section, Tag } from '../components/ui';

function fmtBytesExact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 o';
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} Go`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} Mo`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${bytes} o`;
}

export function DiskCleanerPage({ navigate }: { navigate: (r: Route) => void }) {
  const { activeNodeId } = useMonitor();
  const [data, setData] = useState<DiskCleanerDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [notifyDiscord, setNotifyDiscord] = useState(false);
  const [confirmIds, setConfirmIds] = useState<string[] | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async (force = false) => {
    setRefreshing(true);
    try {
      const res = await getDiskCleanerDetails(force);
      setData(res);
      setSelected((prev) => {
        if (prev.length > 0) return prev;
        return res.items
          .filter((i) => i.riskLevel === 'safe' && i.canClean && i.sizeBytes > 0)
          .map((i) => i.id);
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Impossible d’analyser le disque.',
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    setSelected([]);
    void load(false);
  }, [activeNodeId, load]);

  const safeItems = useMemo(() => (data?.items ?? []).filter((i) => i.riskLevel === 'safe'), [data]);
  const cautionItems = useMemo(() => (data?.items ?? []).filter((i) => i.riskLevel === 'caution'), [data]);
  const keepItems = useMemo(() => (data?.items ?? []).filter((i) => i.riskLevel === 'keep'), [data]);

  const selectedBytes = useMemo(() => {
    const map = new Map((data?.items ?? []).map((i) => [i.id, i.sizeBytes]));
    return selected.reduce((sum, id) => sum + (map.get(id) ?? 0), 0);
  }, [data, selected]);

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function executeClean(ids: string[]) {
    if (ids.length === 0) return;
    setConfirmIds(null);
    setCleaning(true);
    setFeedback(null);
    try {
      const res = await runDiskCleaner(ids, notifyDiscord);
      setFeedback({ ok: res.ok, text: res.message });
      await load(true);
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors du nettoyage.',
      });
    } finally {
      setCleaning(false);
    }
  }

  if (loading && !data) return <Loading>Analyse de l&apos;espace disque en cours…</Loading>;

  if (data && !data.summary.installed) {
    return (
      <Empty icon={Sparkles} title="Le module Linux-Monitor Cleaner n'est pas installé">
        <p>
          Installez <strong>Linux-Monitor Cleaner</strong> depuis le catalogue pour repérer les fichiers temporaires
          inutiles, comprendre ce qu&apos;il ne faut pas supprimer et libérer de la place en 1 clic.
        </p>
        <Button variant="primary" icon={Blocks} className="mt-5" onClick={() => navigate('modules')}>
          Ouvrir les modules
        </Button>
      </Empty>
    );
  }

  const rootFree = data?.rootFreeBytes ?? 0;
  const rootTotal = data?.rootTotalBytes ?? 0;
  const lastRun = data?.lastRun;

  const renderItemRow = (item: CleanerItem) => {
    const isChecked = selected.includes(item.id);
    const isSafe = item.riskLevel === 'safe';
    return (
      <div key={item.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          {item.canClean && (
            <input
              type="checkbox"
              checked={isChecked}
              disabled={cleaning}
              onChange={() => toggle(item.id)}
              className="mt-1 h-4 w-4 shrink-0 accent-cpu"
              aria-label={`Sélectionner ${item.name}`}
            />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-fg">{item.name}</span>
              <Tag tone={isSafe ? 'ok' : 'warn'}>{isSafe ? 'Sûr à nettoyer' : 'À vérifier'}</Tag>
              <span className="font-mono text-xs text-fg-3">{item.path}</span>
            </div>
            <p className="mt-1 text-sm text-fg-2">
              <strong className="font-medium text-fg">Utilité :</strong> {item.whatIsIt}
            </p>
            <p className="mt-0.5 text-sm text-fg-2">
              <strong className="font-medium text-fg">Impact :</strong> {item.whySafeOrNot}
            </p>
            <p className="mt-1 font-mono text-xs text-fg-3">Commande : {item.commandPreview}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
          <span className="figure text-lg">{fmtBytesExact(item.sizeBytes)}</span>
          {item.canClean && (
            <Button
              small
              variant={isSafe ? 'ghost' : 'danger'}
              icon={Trash2}
              disabled={cleaning || item.sizeBytes === 0}
              onClick={() => setConfirmIds([item.id])}
            >
              Nettoyer
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {feedback && (
        <Notice band tone={feedback.ok ? 'ok' : 'crit'} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Notice>
      )}

      <div className="cells grid-cols-2 lg:grid-cols-4">
        <Figure
          label="Récupérable (sans risque)"
          value={fmtBytesExact(data?.totalReclaimableSafeBytes ?? 0)}
          tone={(data?.totalReclaimableSafeBytes ?? 0) > 250 * 1024 * 1024 ? 'warn' : 'ok'}
          sub="Caches, journaux, /tmp, paquets orphelins"
        />
        <Figure
          label="À vérifier (Docker)"
          value={fmtBytesExact(data?.totalReclaimableCautionBytes ?? 0)}
          sub="Images & build cache inutilisés"
        />
        <Figure
          label="Espace libre (/)"
          value={fmtBytesExact(rootFree)}
          sub={rootTotal > 0 ? `Sur ${fmtBytesExact(rootTotal)}` : undefined}
        />
        <Figure
          label="Dernier nettoyage"
          value={lastRun ? fmtBytesExact(lastRun.freedBytes) : '—'}
          sub={
            lastRun
              ? new Date(lastRun.timestamp).toLocaleString('fr-FR', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Aucun nettoyage effectué'
          }
        />
      </div>

      {/* Barre d'action globale */}
      <Band
        title="Nettoyage guidé"
        hint="Seules des commandes système sûres et pré-validées sont exécutées. Aucun fichier personnel ni volume Docker n'est supprimé."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button icon={RefreshCw} loading={refreshing} disabled={cleaning} onClick={() => void load(true)}>
              Ré-analyser
            </Button>
            <Button
              variant="primary"
              icon={Sparkles}
              loading={cleaning}
              disabled={selected.length === 0 || cleaning}
              onClick={() => setConfirmIds(selected)}
            >
              Nettoyer la sélection ({fmtBytesExact(selectedBytes)})
            </Button>
          </div>
        }
      >
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-fg-2">
          <input
            type="checkbox"
            checked={notifyDiscord}
            onChange={(e) => setNotifyDiscord(e.target.checked)}
            className="h-4 w-4 accent-cpu"
          />
          <BellRing size={14} />
          Envoyer un résumé via le système d&apos;alerte après le nettoyage
        </label>
      </Band>

      {/* Catégories sûres */}
      <Section
        title="Sûr à nettoyer (fichiers temporaires & caches)"
        hint="Ces fichiers sont recréés automatiquement par Linux si besoin : vous pouvez les nettoyer sans risque."
      >
        <div className="divide-y divide-line">
          {safeItems.length === 0 ? (
            <p className="flex items-center gap-2 py-3 text-sm text-fg-2">
              <CheckCircle2 size={16} className="text-ok" />
              Votre serveur est déjà propre !
            </p>
          ) : (
            safeItems.map(renderItemRow)
          )}
        </div>
      </Section>

      {/* Catégories à vérifier */}
      {cautionItems.length > 0 && (
        <Section
          title="À vérifier avant nettoyage"
          hint="Peut libérer plusieurs gigaoctets, mais vérifiez que vous n'avez pas besoin d'un conteneur arrêté."
        >
          <div className="divide-y divide-line">{cautionItems.map(renderItemRow)}</div>
        </Section>
      )}

      {/* Guide pédagogique : ce qu'il NE faut PAS supprimer */}
      <Section
        title="Comprendre votre disque — Ce qu'il NE faut PAS supprimer"
        hint="Ces dossiers peuvent peser plusieurs gigaoctets : c'est normal. Les supprimer à la main casserait le serveur."
      >
        <div className="grid gap-4 md:grid-cols-2">
          {keepItems.map((item) => (
            <div key={item.id} className="rounded-xl border border-line bg-well/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold">
                  <ShieldAlert size={16} className="text-crit" />
                  {item.name}
                </span>
                <span className="font-mono text-sm font-semibold">{fmtBytesExact(item.sizeBytes)}</span>
              </div>
              <p className="mt-1 font-mono text-xs text-fg-3">{item.path}</p>
              <p className="mt-2 text-sm text-fg-2">{item.whatIsIt}</p>
              <p className="mt-1.5 flex items-start gap-1.5 text-xs text-warn-ink">
                <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                <span>{item.whySafeOrNot}</span>
              </p>
            </div>
          ))}
        </div>
      </Section>

      {/* Journal du dernier nettoyage */}
      {lastRun && lastRun.logs.length > 0 && (
        <Section
          title="Journal du dernier nettoyage"
          hint={`Exécuté le ${new Date(lastRun.timestamp).toLocaleString('fr-FR')} — ${fmtBytesExact(lastRun.freedBytes)} libérés`}
        >
          <pre className="log max-h-64">{lastRun.logs.join('\n')}</pre>
        </Section>
      )}

      {confirmIds && (
        <Confirm
          question={
            <>
              Lancer le nettoyage de <strong>{confirmIds.length} catégorie{confirmIds.length > 1 ? 's' : ''}</strong>{' '}
              ({confirmIds.join(', ')}) ? Cette action est enregistrée dans le Journal d&apos;audit.
            </>
          }
          confirmLabel="Lancer le nettoyage"
          onCancel={() => setConfirmIds(null)}
          onConfirm={() => void executeClean(confirmIds)}
        />
      )}
    </>
  );
}
