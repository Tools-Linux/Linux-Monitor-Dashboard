import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpCircle,
  Check,
  Copy,
  Download,
  Edit3,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Server,
  Shield,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  createNode,
  deleteNode,
  getNodeAgentConfig,
  getNodes,
  getSystemUpdates,
  rotateNodeAgentKey,
  testNode,
  updateNode,
  updateNodeAgentConfig,
  type NodeAgentConfig,
  type NodeSummary,
  type SystemUpdatesSnapshot,
} from '../lib/apiService';
import { useMonitor } from '../lib/MonitorContext';
import type { Route } from '../lib/router';

interface NodesPageProps {
  navigate: (r: Route) => void;
}

export function NodesPage({ navigate }: NodesPageProps) {
  const { cpu, memory, disk, versionInfo, activeNodeId, selectNode, refreshNodes } = useMonitor();

  const [nodes, setNodes] = useState<NodeSummary[]>([]);
  const [masterUpdates, setMasterUpdates] = useState<SystemUpdatesSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [probingId, setProbingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Add / Edit modal state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formGroup, setFormGroup] = useState('Production');
  const [formUrl, setFormUrl] = useState('');
  const [formApiKey, setFormApiKey] = useState('');
  const [formInsecureTls, setFormInsecureTls] = useState(false);
  const [savingForm, setSavingForm] = useState(false);

  // Local Agent config state
  const [agent, setAgent] = useState<NodeAgentConfig | null>(null);
  const [allowedIpsText, setAllowedIpsText] = useState('');
  const [savingAgent, setSavingAgent] = useState(false);
  const [rotatingKey, setRotatingKey] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const loadAll = useCallback(async (probe = true) => {
    setLoading(true);
    try {
      const [list, agentCfg, localUpd] = await Promise.all([
        getNodes(probe),
        getNodeAgentConfig().catch(() => null),
        !activeNodeId ? getSystemUpdates().catch(() => null) : Promise.resolve(null),
      ]);
      setNodes(list);
      if (localUpd) setMasterUpdates(localUpd);
      if (agentCfg) {
        setAgent(agentCfg);
        setAllowedIpsText((agentCfg.allowedMasterIps ?? []).join(', '));
      }
      await refreshNodes();
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors du chargement des nodes.',
      });
    } finally {
      setLoading(false);
    }
  }, [refreshNodes]);

  useEffect(() => {
    void loadAll(true);
  }, [loadAll]);

  // Rafraîchit régulièrement les connexions Master actives sur ce Node (toutes les 8s)
  useEffect(() => {
    const id = window.setInterval(() => {
      getNodeAgentConfig()
        .then((cfg) => setAgent(cfg))
        .catch(() => {});
    }, 8000);
    return () => window.clearInterval(id);
  }, []);

  function openAddModal() {
    setEditingId(null);
    setFormName('');
    setFormGroup('Production');
    setFormUrl('http://');
    setFormApiKey('');
    setFormInsecureTls(false);
    setShowForm(true);
  }

  function openEditModal(node: NodeSummary) {
    setEditingId(node.id);
    setFormName(node.name);
    setFormGroup(node.group || 'Production');
    setFormUrl(node.url);
    setFormApiKey('');
    setFormInsecureTls(Boolean(node.allowInsecureTls));
    setShowForm(true);
  }

  async function handleSaveNode(e: React.FormEvent) {
    e.preventDefault();
    setSavingForm(true);
    setFeedback(null);
    try {
      const payload = {
        name: formName.trim(),
        group: formGroup.trim() || 'Production',
        url: formUrl.trim(),
        apiKey: formApiKey.trim() || undefined,
        allowInsecureTls: formInsecureTls,
      };
      const res = editingId
        ? await updateNode(editingId, payload)
        : await createNode({ ...payload, apiKey: formApiKey.trim() });

      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setShowForm(false);
        await loadAll(true);
      }
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Erreur réseau.' });
    } finally {
      setSavingForm(false);
    }
  }

  async function handleDeleteNode(node: NodeSummary) {
    if (!window.confirm(`Supprimer le node « ${node.name} » de la liste ?`)) return;
    const res = await deleteNode(node.id);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      if (activeNodeId === node.id) {
        selectNode(null);
      }
      await loadAll(true);
    }
  }

  async function handleTestNode(node: NodeSummary) {
    setProbingId(node.id);
    try {
      const res = await testNode(node.id);
      setFeedback({ ok: res.ok, text: res.message });
      if (res.node) {
        setNodes((prev) => prev.map((n) => (n.id === node.id ? res.node! : n)));
      }
    } finally {
      setProbingId(null);
    }
  }

  async function handleToggleAgent(
    enabled: boolean,
    permission: 'readonly' | 'full',
    saveIps = false
  ) {
    setSavingAgent(true);
    setFeedback(null);
    try {
      const ips = saveIps
        ? allowedIpsText
            .split(/[,\s]+/)
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;
      const res = await updateNodeAgentConfig({ enabled, permission, allowedMasterIps: ips });
      setFeedback({ ok: res.ok, text: res.message });
      if (res.agent) {
        setAgent(res.agent);
        setAllowedIpsText((res.agent.allowedMasterIps ?? []).join(', '));
      }
      if (res.generatedKey) setRevealedKey(res.generatedKey);
    } finally {
      setSavingAgent(false);
    }
  }

  async function handleRotateKey() {
    if (
      agent?.hasKey &&
      !window.confirm('Générer une nouvelle clé API ? L’ancienne clé cessera immédiatement de fonctionner.')
    ) {
      return;
    }
    setRotatingKey(true);
    try {
      const res = await rotateNodeAgentKey();
      setFeedback({ ok: res.ok, text: res.message });
      if (res.apiKey) setRevealedKey(res.apiKey);
      if (res.agent) setAgent(res.agent);
    } finally {
      setRotatingKey(false);
    }
  }

  function copyKey(key: string) {
    navigator.clipboard.writeText(key).catch(() => {});
    setCopiedKey(true);
    window.setTimeout(() => setCopiedKey(false), 2000);
  }

  function pilotNode(nodeId: string | null) {
    selectNode(nodeId);
    navigate('dashboard');
  }

  const onlineCount = nodes.filter((n) => n.status === 'online').length;
  const masterHasLmUpdate = Boolean(versionInfo?.api.updateAvailable || versionInfo?.dashboard.updateAvailable);
  const totalAptPending =
    (masterUpdates?.totalCount ?? 0) +
    nodes.reduce((acc, n) => acc + (n.status === 'online' ? (n.aptPendingCount ?? 0) : 0), 0);
  const totalAptSecurity =
    (masterUpdates?.securityCount ?? 0) +
    nodes.reduce((acc, n) => acc + (n.status === 'online' ? (n.aptSecurityCount ?? 0) : 0), 0);
  const serversWithLmUpdate =
    (masterHasLmUpdate ? 1 : 0) +
    nodes.filter((n) => n.status === 'online' && (n.apiUpdateAvailable || n.dashboardUpdateAvailable)).length;

  return (
    <div className="space-y-6">
      {/* Header action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-ink-400">
            Supervisez plusieurs serveurs Linux / VM Proxmox depuis ce panneau Master grâce au proxy sécurisé (Option B).
          </p>
          <p className="mt-1 font-mono text-[11px] text-ink-500">
            1 serveur local (Master) · {nodes.length} node(s) distant(s) ({onlineCount} en ligne)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAll(true)}
            disabled={loading}
            className="btn btn-ghost text-xs"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Actualiser
          </button>
          <button type="button" onClick={openAddModal} className="btn btn-primary text-xs">
            <Plus size={15} />
            Ajouter un Node
          </button>
        </div>
      </div>

      {agent?.enabled && agent.activeConnections && agent.activeConnections.length > 0 && (
        <div className="rounded-2xl border border-warn-500/40 bg-warn-500/10 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warn-500/20 text-warn-300 ring-1 ring-warn-500/40">
                <Wifi size={18} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-warn-400" />
                  <h3 className="text-sm font-semibold text-white">
                    Connexion Master active sur cet appareil ({agent.activeConnections.length})
                  </h3>
                </div>
                <p className="mt-1 text-xs text-warn-200/90">
                  Ce serveur est actuellement supervisé à distance par :
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {agent.activeConnections.map((conn) => (
                    <div
                      key={`${conn.masterIp}-${conn.masterHost}`}
                      className="flex flex-wrap items-center gap-2 rounded-xl border border-warn-500/30 bg-ink-950/70 px-3 py-1.5 text-xs"
                    >
                      <span className="font-semibold text-white">{conn.masterHost}</span>
                      <span className="font-mono text-[11px] text-ink-400">({conn.masterIp})</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          conn.permission === 'full'
                            ? 'bg-err-500/20 text-err-300'
                            : 'bg-brand-500/20 text-brand-300'
                        }`}
                      >
                        {conn.permission === 'full' ? 'Contrôle complet' : 'Lecture seule'}
                      </span>
                      <span className="font-mono text-[10px] text-ink-500">
                        vu il y a {conn.secondsAgo < 5 ? 'quelques s' : `${conn.secondsAgo}s`} · {conn.requestCount} req
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={rotatingKey}
              onClick={() => void handleRotateKey()}
              className="shrink-0 rounded-xl border border-err-500/40 bg-err-500/15 px-3 py-1.5 text-xs font-medium text-err-200 hover:bg-err-500/25"
            >
              Couper l&apos;accès (révoquer la clé)
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs ${
            feedback.ok
              ? 'border-brand-500/35 bg-brand-500/10 text-brand-200'
              : 'border-err-500/35 bg-err-500/10 text-err-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-ink-400 hover:text-white">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Bilan des mises à jour Multi-Nodes */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="card flex items-center justify-between px-4 py-3">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-ink-500">Paquets APT en attente (parc)</p>
            <p className={`mt-0.5 font-mono text-lg font-bold ${totalAptPending > 0 ? 'text-warn-300' : 'text-brand-300'}`}>
              {totalAptPending > 0 ? `${totalAptPending} paquet(s)` : 'Tout est à jour'}
            </p>
          </div>
          <Download size={18} className={totalAptPending > 0 ? 'text-warn-400' : 'text-brand-400'} />
        </div>

        <div className="card flex items-center justify-between px-4 py-3">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-ink-500">Correctifs de sécurité APT</p>
            <p className={`mt-0.5 font-mono text-lg font-bold ${totalAptSecurity > 0 ? 'text-err-400' : 'text-brand-300'}`}>
              {totalAptSecurity > 0 ? `${totalAptSecurity} critique(s)` : '0 en attente'}
            </p>
          </div>
          <Shield size={18} className={totalAptSecurity > 0 ? 'text-err-400' : 'text-brand-400'} />
        </div>

        <div className="card flex items-center justify-between px-4 py-3">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-ink-500">Mises à jour Linux-Monitor</p>
            <p className={`mt-0.5 font-mono text-lg font-bold ${serversWithLmUpdate > 0 ? 'text-warn-300' : 'text-brand-300'}`}>
              {serversWithLmUpdate > 0 ? `${serversWithLmUpdate} serveur(s)` : 'Tous à jour'}
            </p>
          </div>
          <ArrowUpCircle size={18} className={serversWithLmUpdate > 0 ? 'text-warn-400' : 'text-brand-400'} />
        </div>
      </div>

      {/* Cluster grid: Local Master + Remote Nodes */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* Local Master Card */}
        <div
          className={`card flex flex-col justify-between p-5 ${
            !activeNodeId ? 'ring-1 ring-brand-500/60' : ''
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500/15 text-brand-300 ring-1 ring-brand-500/30">
                  <Server size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-white">Serveur local (Master)</h3>
                    {!activeNodeId && (
                      <span className="rounded-full bg-brand-500/20 px-2 py-0.5 text-[10px] font-semibold text-brand-300">
                        Actif
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-[11px] text-ink-400">
                    {!activeNodeId ? cpu?.host || 'localhost' : 'Machine hébergeant ce panel'}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-500/15 px-2 py-0.5 text-[10px] font-medium text-brand-300">
                <Wifi size={11} /> Local
              </span>
            </div>

            {!activeNodeId && (
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-ink-950/60 p-3 text-center">
                <div>
                  <p className="text-[10px] text-ink-500">CPU</p>
                  <p className="font-mono text-sm font-semibold text-white">
                    {cpu ? `${cpu.usage.toFixed(0)}%` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-ink-500">RAM</p>
                  <p className="font-mono text-sm font-semibold text-white">
                    {memory ? `${memory.usage.toFixed(0)}%` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-ink-500">Disque</p>
                  <p className="font-mono text-sm font-semibold text-white">
                    {disk ? `${disk.usage.toFixed(0)}%` : '—'}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-ink-800/80 pt-3">
            <span className="font-mono text-[10px] text-ink-500">
              API {versionInfo?.api.current || '—'}
            </span>
            <button
              type="button"
              onClick={() => pilotNode(null)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                !activeNodeId
                  ? 'bg-brand-500/20 text-brand-300'
                  : 'bg-brand-500 text-ink-950 hover:bg-brand-400'
              }`}
            >
              {!activeNodeId ? 'Déjà affiché' : 'Basculer sur Master'}
            </button>
          </div>
        </div>

        {/* Remote Nodes Cards */}
        {nodes.map((node) => {
          const isSelected = activeNodeId === node.id;
          const isOnline = node.status === 'online';
          const statusColor =
            node.status === 'online'
              ? 'bg-brand-500/15 text-brand-300'
              : node.status === 'unauthorized' || node.status === 'forbidden'
                ? 'bg-warn-500/15 text-warn-300'
                : 'bg-err-500/15 text-err-300';

          return (
            <div
              key={node.id}
              className={`card flex flex-col justify-between p-5 ${
                isSelected ? 'ring-1 ring-accent-500/70' : ''
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-white">{node.name}</h3>
                      <span className="rounded-md bg-ink-800 px-1.5 py-0.5 text-[10px] text-ink-300">
                        {node.group}
                      </span>
                      {isSelected && (
                        <span className="rounded-full bg-accent-500/20 px-2 py-0.5 text-[10px] font-semibold text-accent-300">
                          Actif
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-ink-400">{node.url}</p>
                  </div>

                  <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${statusColor}`}>
                    {isOnline ? <Wifi size={11} /> : <WifiOff size={11} />}
                    {isOnline
                      ? `${node.latencyMs ?? 0} ms`
                      : node.status === 'unauthorized'
                        ? 'Clé invalide'
                        : 'Hors ligne'}
                  </span>
                </div>

                {isOnline ? (
                  <div className="mt-4 space-y-2">
                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-ink-950/60 p-3 text-center">
                      <div>
                        <p className="text-[10px] text-ink-500">CPU</p>
                        <p className="font-mono text-sm font-semibold text-white">
                          {node.cpuUsage != null ? `${node.cpuUsage.toFixed(0)}%` : '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-ink-500">RAM</p>
                        <p className="font-mono text-sm font-semibold text-white">
                          {node.memoryUsage != null ? `${node.memoryUsage.toFixed(0)}%` : '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-ink-500">Disque</p>
                        <p className="font-mono text-sm font-semibold text-white">
                          {node.diskUsage != null ? `${node.diskUsage.toFixed(0)}%` : '—'}
                        </p>
                      </div>
                    </div>
                    <p className="truncate font-mono text-[10px] text-ink-500">
                      {node.hostname || node.name} · {node.os || 'Linux'} · API {node.apiVersion || '—'}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {node.aptPendingCount != null && (
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
                            (node.aptSecurityCount ?? 0) > 0
                              ? 'bg-err-500/15 text-err-300'
                              : node.aptPendingCount > 0
                                ? 'bg-warn-500/15 text-warn-300'
                                : 'bg-brand-500/15 text-brand-300'
                          }`}
                        >
                          {node.aptPendingCount > 0
                            ? `APT : ${node.aptPendingCount} MAJ${(node.aptSecurityCount ?? 0) > 0 ? ` (${node.aptSecurityCount} sécu)` : ''}`
                            : 'APT : À jour'}
                        </span>
                      )}
                      {(node.apiUpdateAvailable || node.dashboardUpdateAvailable) && (
                        <span className="rounded-full bg-warn-500/15 px-2 py-0.5 font-mono text-[10px] font-medium text-warn-300">
                          MAJ Linux-Monitor ({node.apiLatestVersion || 'dispo'})
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl border border-err-500/20 bg-err-500/5 p-3 text-[11px] text-err-300">
                    {node.error || 'Serveur distant injoignable.'}
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-ink-800/80 pt-3">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleTestNode(node)}
                    disabled={probingId === node.id}
                    className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-800 hover:text-white"
                    title="Tester la connexion"
                  >
                    <Activity size={14} className={probingId === node.id ? 'animate-pulse text-brand-400' : ''} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(node)}
                    className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-800 hover:text-white"
                    title="Modifier"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteNode(node)}
                    className="rounded-lg p-1.5 text-ink-400 hover:bg-err-500/15 hover:text-err-300"
                    title="Supprimer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!isOnline}
                  onClick={() => pilotNode(node.id)}
                  className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-ink-950 transition hover:bg-brand-400 disabled:opacity-40"
                >
                  {isSelected ? 'Affiché' : 'Piloter ce serveur'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mode Node Agent sur CETTE machine */}
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-500/15 text-accent-300 ring-1 ring-accent-500/30">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">
                Mode Node Agent (sur cette machine)
              </h3>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-400">
                Activez cette option si vous souhaitez qu&apos;un <strong className="text-ink-200">autre serveur Linux-Monitor (Master)</strong>{' '}
                puisse superviser cette machine à distance via une clé API dédiée (<code className="text-ink-300">X-Node-Api-Key</code>).
                Par sécurité, ce mode est désactivé par défaut.
              </p>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-ink-200">
            <input
              type="checkbox"
              checked={Boolean(agent?.enabled)}
              disabled={savingAgent}
              onChange={(e) =>
                void handleToggleAgent(e.target.checked, (agent?.permission as 'readonly' | 'full') || 'readonly')
              }
              className="h-4 w-4 accent-brand-500"
            />
            {agent?.enabled ? 'Activé' : 'Désactivé'}
          </label>
        </div>

        {agent?.enabled && (
          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-ink-800/80 pt-5 lg:grid-cols-2">
            {/* Permissions */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-ink-300">Niveau d&apos;accès autorisé au Master</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      id: 'readonly',
                      label: 'Lecture seule (strict)',
                      desc: 'Métriques CPU/RAM/Disques/Réseau uniquement. Journaux, comptes, audit, fichiers, webhooks Discord et actions bloqués.',
                    },
                    {
                      id: 'full',
                      label: 'Contrôle complet',
                      desc: 'Accès complet : journaux, comptes, audit, dossiers, services, apt upgrade, modules et redémarrage.',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={savingAgent}
                    onClick={() => void handleToggleAgent(true, opt.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      agent.permission === opt.id
                        ? 'border-brand-500/60 bg-brand-500/10'
                        : 'border-ink-700/70 bg-ink-950/50 hover:border-ink-600'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                      <Shield size={13} className={agent.permission === opt.id ? 'text-brand-300' : 'text-ink-400'} />
                      {opt.label}
                    </div>
                    <p className="mt-1 text-[11px] text-ink-400">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* API Key management */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-ink-300">Clé API Node de cette machine</p>
                <button
                  type="button"
                  disabled={rotatingKey}
                  onClick={() => void handleRotateKey()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1 text-[11px] font-medium text-ink-200 hover:border-brand-500/50 hover:text-white"
                >
                  {rotatingKey ? <Loader2 size={12} className="animate-spin" /> : <KeyRound size={12} />}
                  {agent.hasKey ? 'Régénérer la clé' : 'Générer une clé'}
                </button>
              </div>

              {revealedKey ? (
                <div className="rounded-xl border border-warn-500/40 bg-warn-500/10 p-3">
                  <p className="text-[11px] font-semibold text-warn-200">
                    Copiez cette clé maintenant : elle ne sera plus réaffichée !
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-ink-950/80 px-3 py-2 font-mono text-xs text-brand-300">
                    <span className="truncate">{revealedKey}</span>
                    <button
                      type="button"
                      onClick={() => copyKey(revealedKey)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-brand-500/20 px-2 py-1 text-[11px] text-brand-200 hover:bg-brand-500/30"
                    >
                      {copiedKey ? <Check size={12} /> : <Copy size={12} />}
                      {copiedKey ? 'Copié' : 'Copier'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-ink-800 bg-ink-950/60 px-3.5 py-3 font-mono text-xs text-ink-400">
                  {agent.hasKey
                    ? `Clé active (hachée SHA-256) : ${agent.apiKeyPreview}`
                    : 'Aucune clé générée.'}
                </div>
              )}

              {/* Restriction IP Master (recommandée) */}
              <div className="pt-2">
                <label className="mb-1 block text-xs font-medium text-ink-300">
                  Restriction par IP du Master (recommandé)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={allowedIpsText}
                    onChange={(e) => setAllowedIpsText(e.target.value)}
                    placeholder="ex: 192.168.1.10, 100.64.0.5 (vide = toutes IPs)"
                    className="input font-mono text-xs"
                  />
                  <button
                    type="button"
                    disabled={savingAgent}
                    onClick={() =>
                      void handleToggleAgent(
                        true,
                        (agent.permission as 'readonly' | 'full') || 'readonly',
                        true
                      )
                    }
                    className="btn btn-ghost shrink-0 text-xs"
                  >
                    Enregistrer
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-ink-500">
                  Même si la clé API était volée, toute autre IP sera bloquée (403) et enregistrée dans l&apos;audit.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Node Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-md p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">
                {editingId ? 'Modifier le Node' : 'Ajouter un Node distant'}
              </h3>
              <button type="button" onClick={() => setShowForm(false)} className="text-ink-400 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveNode(e)} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs text-ink-300">Nom du serveur</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="ex: pve-web-01"
                  className="input"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-ink-300">Groupe / Tag</label>
                <input
                  type="text"
                  value={formGroup}
                  onChange={(e) => setFormGroup(e.target.value)}
                  placeholder="Production, Proxmox, VPS..."
                  className="input"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-ink-300">URL de l&apos;API du Node</label>
                <input
                  type="url"
                  required
                  value={formUrl}
                  onChange={(e) => setFormUrl(e.target.value)}
                  placeholder="http://192.168.1.51:5000"
                  className="input font-mono text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-ink-300">
                  Clé API Node {editingId ? '(laisser vide pour conserver l’actuelle)' : ''}
                </label>
                <input
                  type="password"
                  required={!editingId}
                  value={formApiKey}
                  onChange={(e) => setFormApiKey(e.target.value)}
                  placeholder="lmn_..."
                  className="input font-mono text-xs"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-ink-300">
                <input
                  type="checkbox"
                  checked={formInsecureTls}
                  onChange={(e) => setFormInsecureTls(e.target.checked)}
                  className="accent-brand-500"
                />
                Accepter les certificats HTTPS auto-signés (réseau local)
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="btn btn-ghost text-xs">
                  Annuler
                </button>
                <button type="submit" disabled={savingForm} className="btn btn-primary text-xs">
                  {savingForm && <Loader2 size={14} className="animate-spin" />}
                  {editingId ? 'Enregistrer' : 'Ajouter & Tester'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
