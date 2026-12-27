import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  KeyRound,
  Plus,
  RefreshCw,
  Server,
  Trash2,
  Wifi,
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
import { count } from '../lib/format';
import { useMonitor } from '../lib/MonitorContext';
import { nodeState } from '../lib/nodes';
import type { Route } from '../lib/router';
import { ServerGauges } from '../components/ServerGauges';
import {
  Band,
  Button,
  ChoiceCard,
  Confirm,
  Empty,
  Field,
  Figure,
  IconButton,
  Loading,
  Modal,
  Notice,
  Section,
  SettingRow,
  Status,
  Switch,
  Tag,
} from '../components/ui';

interface NodesPageProps {
  navigate: (r: Route) => void;
}

const ACCESS_LEVELS = [
  {
    id: 'readonly',
    label: 'Lecture seule',
    hint: 'Mesures du processeur, de la mémoire, des disques et du réseau. Journaux, comptes, audit, fichiers, webhooks Discord et actions sont bloqués.',
  },
  {
    id: 'full',
    label: 'Contrôle complet',
    hint: 'Tout le panel : journaux, comptes, audit, dossiers, services, apt upgrade, modules et redémarrage.',
  },
] as const;

export function NodesPage({ navigate }: NodesPageProps) {
  const { cpu, memory, disk, status, versionInfo, activeNodeId, selectNode, refreshNodes } = useMonitor();

  const [nodes, setNodes] = useState<NodeSummary[]>([]);
  const [masterUpdates, setMasterUpdates] = useState<SystemUpdatesSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [probingId, setProbingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [confirming, setConfirming] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formGroup, setFormGroup] = useState('Production');
  const [formUrl, setFormUrl] = useState('');
  const [formApiKey, setFormApiKey] = useState('');
  const [formInsecureTls, setFormInsecureTls] = useState(false);
  const [savingForm, setSavingForm] = useState(false);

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
    setFeedback(null);
    setShowForm(true);
  }

  function openEditModal(node: NodeSummary) {
    setEditingId(node.id);
    setFormName(node.name);
    setFormGroup(node.group || 'Production');
    setFormUrl(node.url);
    setFormApiKey('');
    setFormInsecureTls(Boolean(node.allowInsecureTls));
    setFeedback(null);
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
    setConfirming(null);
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
    setConfirming(null);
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

  const agentPermission = agent?.permission === 'full' ? 'full' : 'readonly';
  const askRotate = (from: string) => (agent?.hasKey ? setConfirming(from) : void handleRotateKey());
  const connections = agent?.enabled ? (agent.activeConnections ?? []) : [];

  return (
    <>
      {connections.length > 0 && (
        <Notice
          band
          icon={Wifi}
          title={connections.length > 1 ? 'Des Masters supervisent cette machine' : 'Un Master supervise cette machine'}
          actions={
            confirming === 'revoke' ? (
              <Confirm
                danger
                question="La clé actuelle cessera de fonctionner."
                confirmLabel="Couper l'accès"
                onConfirm={() => void handleRotateKey()}
                onCancel={() => setConfirming(null)}
              />
            ) : (
              <Button small variant="danger" loading={rotatingKey} onClick={() => askRotate('revoke')}>
                Couper l&apos;accès
              </Button>
            )
          }
        >
          <ul className="space-y-1">
            {connections.map((conn) => (
              <li key={`${conn.masterIp}-${conn.masterHost}`} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-medium text-fg">{conn.masterHost}</span>
                <span className="font-mono text-xs">{conn.masterIp}</span>
                <Tag tone={conn.permission === 'full' ? 'warn' : 'neutral'}>
                  {conn.permission === 'full' ? 'Contrôle complet' : 'Lecture seule'}
                </Tag>
                <span>
                  vu il y a {conn.secondsAgo < 5 ? 'quelques secondes' : `${conn.secondsAgo} s`}, {conn.requestCount}{' '}
                  requêtes
                </span>
              </li>
            ))}
          </ul>
        </Notice>
      )}

      {feedback && !showForm && (
        <Notice band tone={feedback.ok ? 'ok' : 'crit'} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Notice>
      )}

      <div className="cells grid-cols-2 xl:grid-cols-4">
        <Figure
          ready={!loading || nodes.length > 0}
          label="Serveurs en ligne"
          value={String(onlineCount + 1)}
          tone={onlineCount < nodes.length ? 'warn' : 'ok'}
          sub={`sur ${nodes.length + 1}, celui-ci compris`}
        />
        <Figure
          ready={!loading || nodes.length > 0}
          label="Paquets à mettre à jour"
          value={String(totalAptPending)}
          tone={totalAptPending > 0 ? 'warn' : 'ok'}
          sub={totalAptPending > 0 ? 'sur tout le parc' : 'Tout est à jour'}
        />
        <Figure
          ready={!loading || nodes.length > 0}
          label="Correctifs de sécurité"
          value={String(totalAptSecurity)}
          tone={totalAptSecurity > 0 ? 'crit' : 'ok'}
          sub={totalAptSecurity > 0 ? 'à installer en priorité' : 'Aucun en attente'}
        />
        <Figure
          ready={!loading || nodes.length > 0}
          label="Linux-Monitor à mettre à jour"
          value={String(serversWithLmUpdate)}
          tone={serversWithLmUpdate > 0 ? 'warn' : 'ok'}
          sub={serversWithLmUpdate > 0 ? (serversWithLmUpdate > 1 ? 'serveurs' : 'serveur') : 'Tous à jour'}
        />
      </div>

      <Band
        title="Vos serveurs"
        hint="Celui qui héberge le panel (le Master) et ceux qu'il supervise à distance (les nodes)."
        flush
        className="pb-0"
        actions={
          <>
            <Button icon={RefreshCw} loading={loading} onClick={() => void loadAll(true)}>
              Actualiser
            </Button>
            <Button variant="primary" icon={Plus} onClick={openAddModal}>
              Ajouter un node
            </Button>
          </>
        }
      >
        <ul className="border-t border-line">
          <ServerRow
            name="Serveur local"
            tags={<Tag>Master</Tag>}
            address={!activeNodeId ? cpu?.host || 'localhost' : 'Machine qui héberge ce panel'}
            state={
              <Status tone={activeNodeId || status === 'connected' ? 'ok' : 'warn'}>
                {activeNodeId || status === 'connected' ? 'En ligne' : 'Connexion…'}
              </Status>
            }
            shown={!activeNodeId}
            system={!activeNodeId ? cpu?.os : undefined}
            apiVersion={versionInfo?.api.current}
            updates={
              <UpdateTags
                pending={masterUpdates?.totalCount}
                security={masterUpdates?.securityCount}
                release={masterHasLmUpdate ? versionInfo?.api.latest || 'à mettre à jour' : null}
              />
            }
            actions={<PilotButton shown={!activeNodeId} onClick={() => pilotNode(null)} />}
          >
            {!activeNodeId ? (
              <ServerGauges cpu={cpu?.usage} memory={memory?.usage} disk={disk?.usage} />
            ) : (
              <p className="text-sm text-fg-2">Ses mesures reviennent quand vous l&apos;affichez.</p>
            )}
          </ServerRow>

          {nodes.map((node) => {
            const online = node.status === 'online';
            const { tone, label } = nodeState(node);
            return (
              <ServerRow
                key={node.id}
                name={node.name}
                tags={<Tag>{node.group}</Tag>}
                address={node.url}
                state={<Status tone={tone}>{label}</Status>}
                shown={activeNodeId === node.id}
                system={online ? node.os || 'Linux' : undefined}
                hostname={online ? node.hostname : undefined}
                apiVersion={online ? node.apiVersion : undefined}
                updates={
                  online && (
                    <UpdateTags
                      pending={node.aptPendingCount}
                      security={node.aptSecurityCount}
                      release={
                        node.apiUpdateAvailable || node.dashboardUpdateAvailable
                          ? node.apiLatestVersion || 'à mettre à jour'
                          : null
                      }
                    />
                  )
                }
                actions={
                  confirming === node.id ? (
                    <Confirm
                      danger
                      question={`Retirer ${node.name} de la liste ?`}
                      confirmLabel="Retirer"
                      onConfirm={() => void handleDeleteNode(node)}
                      onCancel={() => setConfirming(null)}
                    />
                  ) : (
                    <>
                      <IconButton
                        icon={Activity}
                        label={`Tester la connexion à ${node.name}`}
                        loading={probingId === node.id}
                        onClick={() => void handleTestNode(node)}
                      />
                      <IconButton icon={Edit3} label={`Modifier ${node.name}`} onClick={() => openEditModal(node)} />
                      <IconButton
                        icon={Trash2}
                        label={`Retirer ${node.name}`}
                        onClick={() => setConfirming(node.id)}
                      />
                      <PilotButton
                        shown={activeNodeId === node.id}
                        disabled={!online}
                        onClick={() => pilotNode(node.id)}
                      />
                    </>
                  )
                }
              >
                {online ? (
                  <ServerGauges cpu={node.cpuUsage} memory={node.memoryUsage} disk={node.diskUsage} />
                ) : (
                  <p className="flex gap-2.5 text-fg-2">
                    <AlertTriangle
                      size={16}
                      className={`mt-[3px] shrink-0 ${tone === 'warn' ? 'text-warn' : 'text-crit'}`}
                    />
                    {node.error || 'Serveur distant injoignable.'}
                  </p>
                )}
              </ServerRow>
            );
          })}
        </ul>

        {nodes.length === 0 &&
          (loading ? (
            <div className="border-t border-line">
              <Loading>Recherche des nodes…</Loading>
            </div>
          ) : (
            <div className="border-t border-line">
              <Empty icon={Server} title="Aucun node pour l'instant">
                Installez Linux-Monitor sur une autre machine, activez-y le mode Node Agent, puis ajoutez-la ici avec
                son adresse et sa clé.
              </Empty>
            </div>
          ))}
      </Band>

      <Section
        title="Mode Node Agent"
        hint={
          <>
            Autorise un autre serveur Linux-Monitor à superviser cette machine à distance, avec une clé dédiée (
            <code className="code">X-Node-Api-Key</code>). Désactivé par défaut.
          </>
        }
      >
        <SettingRow
          title="Superviser cette machine depuis un autre Master"
          hint={agent?.enabled ? 'Activé : un Master qui a la clé peut se connecter.' : 'Désactivé : aucun accès à distance.'}
        >
          <Switch
            checked={Boolean(agent?.enabled)}
            disabled={savingAgent}
            onChange={(enabled) => void handleToggleAgent(enabled, agentPermission)}
            label="Activer le mode Node Agent"
          />
        </SettingRow>

        {agent?.enabled && (
          <div className="mt-5 space-y-7 border-t border-line pt-6">
            <div role="group" aria-label="Accès accordé au Master">
              <p className="mb-2 text-sm font-medium">Accès accordé au Master</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {ACCESS_LEVELS.map((level) => (
                  <ChoiceCard
                    key={level.id}
                    active={agentPermission === level.id}
                    disabled={savingAgent}
                    onClick={() => void handleToggleAgent(true, level.id)}
                    title={level.label}
                    hint={level.hint}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">Clé de cette machine</p>
                  <p className="mt-0.5 text-sm text-fg-2">
                    {agent.hasKey ? (
                      <>
                        Active, conservée hachée (SHA-256) : <code className="code">{agent.apiKeyPreview}</code>
                      </>
                    ) : (
                      'Aucune clé générée.'
                    )}
                  </p>
                </div>
                {confirming === 'rotate' ? (
                  <Confirm
                    danger
                    question="L'ancienne clé cessera de fonctionner."
                    confirmLabel="Régénérer"
                    onConfirm={() => void handleRotateKey()}
                    onCancel={() => setConfirming(null)}
                  />
                ) : (
                  <Button icon={KeyRound} loading={rotatingKey} onClick={() => askRotate('rotate')}>
                    {agent.hasKey ? 'Régénérer la clé' : 'Générer une clé'}
                  </Button>
                )}
              </div>
              {revealedKey && (
                <Notice
                  tone="warn"
                  className="mt-3"
                  title="Copiez cette clé maintenant, elle ne sera plus affichée"
                  actions={
                    <Button small icon={copiedKey ? Check : Copy} onClick={() => copyKey(revealedKey)}>
                      {copiedKey ? 'Copiée' : 'Copier'}
                    </Button>
                  }
                >
                  <code className="select-all break-all font-mono text-fg">{revealedKey}</code>
                </Notice>
              )}
            </div>

            <Field
              label="Adresses IP autorisées (recommandé)"
              hint="Vide : toutes les adresses. Sinon, une clé volée ne sert à rien depuis une autre adresse, et chaque tentative est inscrite à l'audit."
            >
              <span className="flex gap-2">
                <input
                  type="text"
                  value={allowedIpsText}
                  onChange={(e) => setAllowedIpsText(e.target.value)}
                  placeholder="192.168.1.10, 100.64.0.5"
                  className="input min-w-0 font-mono text-sm"
                />
                <Button loading={savingAgent} onClick={() => void handleToggleAgent(true, agentPermission, true)}>
                  Enregistrer
                </Button>
              </span>
            </Field>
          </div>
        )}
      </Section>

      {showForm && (
        <Modal
          keepOpen
          title={editingId ? 'Modifier le node' : 'Ajouter un node'}
          description={
            editingId ? undefined : "Linux-Monitor doit déjà tourner sur la machine, avec le mode Node Agent activé."
          }
          onClose={() => setShowForm(false)}
        >
          <form onSubmit={(e) => void handleSaveNode(e)}>
            <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
              <Field label="Nom du serveur">
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="pve-web-01"
                  className="input"
                />
              </Field>
              <Field label="Groupe">
                <input
                  type="text"
                  value={formGroup}
                  onChange={(e) => setFormGroup(e.target.value)}
                  placeholder="Production, Proxmox, VPS…"
                  className="input"
                />
              </Field>
              <Field label="Adresse de l'API" className="sm:col-span-2">
                <input
                  type="url"
                  required
                  value={formUrl}
                  onChange={(e) => setFormUrl(e.target.value)}
                  placeholder="http://192.168.1.51:5000"
                  className="input font-mono text-sm"
                />
              </Field>
              <Field
                label="Clé du node"
                hint={editingId ? 'Laissez vide pour garder la clé actuelle.' : 'Affichée par le mode Node Agent de la machine.'}
                className="sm:col-span-2"
              >
                <input
                  type="password"
                  autoComplete="off"
                  required={!editingId}
                  value={formApiKey}
                  onChange={(e) => setFormApiKey(e.target.value)}
                  placeholder="lmn_…"
                  className="input font-mono text-sm"
                />
              </Field>
            </div>
            <div className="mt-5 border-t border-line pt-5">
              <SettingRow title="Accepter un certificat auto-signé" hint="Pour un node en HTTPS sur le réseau local.">
                <Switch
                  checked={formInsecureTls}
                  onChange={setFormInsecureTls}
                  label="Accepter un certificat HTTPS auto-signé"
                />
              </SettingRow>
            </div>
            {feedback && !feedback.ok && (
              <Notice tone="crit" className="mt-5">
                {feedback.text}
              </Notice>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowForm(false)}>
                Annuler
              </Button>
              <Button type="submit" variant="primary" loading={savingForm}>
                {editingId ? 'Enregistrer' : 'Ajouter et tester'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

interface ServerRowProps {
  name: string;
  tags?: ReactNode;
  address: string;
  state: ReactNode;
  shown: boolean;
  hostname?: string | null;
  system?: string | null;
  apiVersion?: string | null;
  updates?: ReactNode;
  actions: ReactNode;
  children: ReactNode;
}

function ServerRow({
  name,
  tags,
  address,
  state,
  shown,
  hostname,
  system,
  apiVersion,
  updates,
  actions,
  children,
}: ServerRowProps) {
  const sameName = hostname?.toLowerCase() === name.toLowerCase();
  const details = [!sameName && hostname, system, apiVersion && `API ${apiVersion}`].filter(Boolean).join(', ');
  return (
    <li className="gutter relative grid items-center gap-x-10 gap-y-4 border-t border-line py-5 first:border-t-0 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,1.1fr)_15rem]">
      {shown && <span className="absolute inset-y-0 left-0 w-0.5 bg-fg" />}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className="truncate text-lg font-semibold">{name}</h3>
          {tags}
        </div>
        <p className="truncate font-mono text-xs text-fg-2" title={address}>
          {address}
        </p>
        <p className="mt-1.5 text-sm">{state}</p>
      </div>
      {children}
      <div className="min-w-0 max-xl:empty:hidden">
        {details && <p className="text-sm text-fg-2">{details}</p>}
        {updates}
      </div>
      <div className="flex flex-wrap items-center gap-1 xl:justify-end">{actions}</div>
    </li>
  );
}

function PilotButton({ shown, disabled, onClick }: { shown: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <Button
      variant={shown ? 'ghost' : 'secondary'}
      icon={shown ? CheckCircle2 : undefined}
      disabled={disabled}
      onClick={onClick}
      className="ml-auto xl:ml-2"
    >
      {shown ? 'Affiché' : 'Piloter'}
      {!shown && <ArrowRight size={15} />}
    </Button>
  );
}

function UpdateTags({
  pending,
  security,
  release,
}: {
  pending?: number | null;
  security?: number | null;
  release?: string | null;
}) {
  if (pending == null && !release) return null;
  return (
    <p className="mt-1.5 flex flex-wrap gap-1.5">
      {pending === 0 && (
        <Tag>
          <CheckCircle2 size={12} className="text-ok" /> Paquets à jour
        </Tag>
      )}
      {pending != null && pending > 0 && (
        <Tag tone={security ? 'crit' : 'warn'}>
          {count(pending, 'paquet')}{security ? `, dont ${security} de sécurité` : ' à mettre à jour'}
        </Tag>
      )}
      {release && <Tag tone="warn">Linux-Monitor {release}</Tag>}
    </p>
  );
}
