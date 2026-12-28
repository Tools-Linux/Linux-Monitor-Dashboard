import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { BrickWall, Pencil, Plus, Power, RefreshCw, Trash2 } from 'lucide-react';
import {
  addFirewallRule,
  deleteFirewallRule,
  getFirewall,
  setFirewallActive,
  updateFirewallRule,
  type FirewallAction,
  type FirewallResult,
  type FirewallRule,
  type FirewallRulePayload,
  type FirewallSnapshot,
} from '../lib/apiService';
import {
  isEditable,
  lockoutRisks,
  normalizePort,
  portError,
  portLabel,
  rulesBeforeEnabling,
  sourceError,
  withoutRule,
  withRule,
} from '../lib/firewall';
import { count } from '../lib/format';
import {
  Band,
  Button,
  Empty,
  Field,
  Figure,
  IconButton,
  Loading,
  Modal,
  Notice,
  Segmented,
  Select,
  SettingRow,
  Switch,
  Tag,
} from '../components/ui';

const ACTIONS: Record<FirewallAction, { choice: string; state: string; hint: string }> = {
  allow: { choice: 'Autoriser', state: 'Autorisé', hint: 'Laisse passer les connexions.' },
  limit: {
    choice: 'Limiter',
    state: 'Limité',
    hint: 'Laisse passer, mais bloque une adresse qui se connecte 6 fois ou plus en 30 secondes. Utile pour SSH.',
  },
  deny: { choice: 'Bloquer', state: 'Bloqué', hint: "Ignore les connexions sans répondre à l'expéditeur." },
  reject: { choice: 'Rejeter', state: 'Rejeté', hint: "Refuse les connexions et prévient l'expéditeur." },
};

const FAMILY = { both: 'IPv4 + IPv6', v4: 'IPv4', v6: 'IPv6' };
const DIRECTION = { in: '', out: 'Sortant', forward: 'Routé' };

type Dialog =
  | { kind: 'form'; rule: FirewallRule | null }
  | { kind: 'delete'; rule: FirewallRule }
  | { kind: 'toggle' };

function sourceLabel(rule: FirewallRule) {
  return rule.source ?? 'Toutes les adresses';
}

function ruleLabel(rule: FirewallRule) {
  const protocol = rule.protocol === 'any' ? '' : `/${rule.protocol}`;
  return `${rule.port ? `port ${portLabel(rule)}` : 'tous les ports'}${protocol}`;
}

export function FirewallPage() {
  const [fw, setFw] = useState<FirewallSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setFw(await getFirewall());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de lire le pare-feu.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function open(next: Dialog) {
    setFeedback(null);
    setDialog(next);
  }

  async function handleDone(message: string) {
    setDialog(null);
    setFeedback(message);
    await load();
  }

  const refresh = <IconButton icon={RefreshCw} label="Actualiser" loading={loading} onClick={() => void load()} />;

  if (!fw || (error && !fw.installed)) {
    if (loading) return <Loading>Lecture du pare-feu…</Loading>;
    return (
      <Empty icon={BrickWall} title="Le pare-feu n'a pas pu être lu">
        <p>{error}</p>
        <Button icon={RefreshCw} className="mt-5" onClick={() => void load()}>
          Réessayer
        </Button>
      </Empty>
    );
  }

  if (!fw.installed) {
    return (
      <Empty icon={BrickWall} title="UFW n'est pas installé sur ce serveur">
        {fw.otherFirewall ? (
          <p>
            Ce serveur utilise {fw.otherFirewall}. Cette page ne gère que UFW : gardez
            votre pare-feu actuel, deux pare-feu en même temps se gênent.
          </p>
        ) : (
          <p>
            Sur Debian et Ubuntu, installez-le avec <code className="code">sudo apt install ufw</code>, puis actualisez
            cette page.
          </p>
        )}
        <Button icon={RefreshCw} loading={loading} className="mt-5" onClick={() => void load()}>
          Actualiser
        </Button>
      </Empty>
    );
  }

  const dialogProps = { fw, onClose: () => setDialog(null), onDone: handleDone, onFail: load };
  const policySub = fw.active ? 'Quand aucune règle ne correspond' : "S'appliquera une fois UFW activé";

  return (
    <>
      {error && (
        <Notice band tone="crit">
          {error} Les règles affichées ne sont peut-être plus à jour.
        </Notice>
      )}
      {feedback && (
        <Notice band tone="ok" onDismiss={() => setFeedback(null)}>
          {feedback}
        </Notice>
      )}

      <div className="cells sm:grid-cols-3">
        <Figure
          label="Pare-feu UFW"
          value={fw.active ? 'Actif' : 'Inactif'}
          tone={fw.active ? 'ok' : 'warn'}
          sub={fw.active ? fw.version && `Version ${fw.version}` : 'Aucune règle ne protège ce serveur'}
        />
        <Figure label="Entrant par défaut" value={ACTIONS[fw.defaultIncoming].state} sub={policySub} />
        <Figure label="Sortant par défaut" value={ACTIONS[fw.defaultOutgoing].state} sub={policySub} />
      </div>

      <Band
        title="Règles"
        hint={
          fw.rules.length > 0
            ? `${count(fw.rules.length, 'règle')}. UFW applique la première qui correspond, de haut en bas.`
            : undefined
        }
        flush
        className="pb-0"
        actions={
          <>
            {refresh}
            <Button icon={Power} disabled={loading} onClick={() => open({ kind: 'toggle' })}>
              {fw.active ? 'Désactiver UFW' : 'Activer UFW'}
            </Button>
            <Button variant="primary" icon={Plus} disabled={loading} onClick={() => open({ kind: 'form', rule: null })}>
              Ajouter une règle
            </Button>
          </>
        }
      >
        {fw.rules.length === 0 ? (
          <Empty icon={BrickWall} title="Aucune règle">
            La politique par défaut s&apos;applique à toutes les connexions.
          </Empty>
        ) : (
          <div className="tbl-fit">
            <table className="tbl tbl-stack">
              <thead>
                <tr>
                  <th>Port</th>
                  <th>Action</th>
                  <th>Source</th>
                  <th>Version IP</th>
                  <th>Commentaire</th>
                  <th>
                    <span className="sr-only">Modifier ou supprimer</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {fw.rules.map((rule) => (
                  <tr key={rule.id}>
                    <td className="cell-main">
                      <span className="font-semibold">{portLabel(rule)}</span>
                      {rule.protocol !== 'any' && <span className="ml-2 text-sm text-fg-2">{rule.protocol}</span>}
                      {rule.app && <span className="ml-2 text-sm text-fg-2">{rule.app}</span>}
                    </td>
                    <td className="whitespace-nowrap">
                      <Tag tone={rule.action === 'allow' ? 'ok' : 'neutral'}>{ACTIONS[rule.action].state}</Tag>
                      {DIRECTION[rule.direction] && (
                        <span className="ml-2 text-sm text-fg-2">{DIRECTION[rule.direction]}</span>
                      )}
                    </td>
                    <td className="narrow:text-sm">
                      <span className={rule.source ? 'break-all font-mono text-sm' : 'text-fg-2'}>
                        {sourceLabel(rule)}
                      </span>
                      {rule.condition && <p className="text-sm text-fg-2">{rule.condition}</p>}
                    </td>
                    <td className="whitespace-nowrap text-sm text-fg-2">{FAMILY[rule.family]}</td>
                    <td
                      className={`max-w-xs break-words text-fg-2 narrow:text-sm ${rule.comment ? '' : 'narrow:hidden'}`}
                    >
                      {rule.comment ?? '—'}
                    </td>
                    <td className="cell-end whitespace-nowrap text-right">
                      {isEditable(rule) && (
                        <IconButton
                          small
                          icon={Pencil}
                          label={`Modifier la règle ${ruleLabel(rule)}`}
                          disabled={loading}
                          onClick={() => open({ kind: 'form', rule })}
                        />
                      )}
                      <IconButton
                        small
                        icon={Trash2}
                        label={`Supprimer la règle ${ruleLabel(rule)}`}
                        disabled={loading}
                        onClick={() => open({ kind: 'delete', rule })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Band>

      {dialog?.kind === 'form' && (
        <RuleDialog rule={dialog.rule} {...dialogProps} />
      )}
      {dialog?.kind === 'delete' && (
        <DeleteDialog rule={dialog.rule} {...dialogProps} />
      )}
      {dialog?.kind === 'toggle' && <ToggleDialog {...dialogProps} />}
    </>
  );
}

interface DialogProps {
  fw: FirewallSnapshot;
  onClose: () => void;
  onDone: (message: string) => Promise<void>;
  onFail: () => Promise<void>;
}

/** L'accord vaut pour les risques affichés : s'ils changent, il faut le redonner. */
function useGuardedAction(risks: string[], { onDone, onFail }: Pick<DialogProps, 'onDone' | 'onFail'>) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [apiRisk, setApiRisk] = useState<string | null>(null);
  const [acceptedFor, setAcceptedFor] = useState<string | null>(null);

  const shown = apiRisk ? [...risks, apiRisk] : risks;
  const key = shown.join('\n');
  const accepted = shown.length > 0 && acceptedFor === key;

  async function run(action: (acceptLockout: boolean) => Promise<FirewallResult>) {
    setSaving(true);
    setError(null);
    const result = await action(accepted);
    setSaving(false);
    if (result.ok) {
      await onDone(result.message);
      return;
    }
    if (result.lockout && !accepted) setApiRisk(result.message);
    else setError(result.message);
    await onFail();
  }

  return {
    run,
    saving,
    risky: shown.length > 0,
    blocked: shown.length > 0 && !accepted,
    resetApiRisk: () => setApiRisk(null),
    risks: shown,
    accepted,
    setAccepted: (value: boolean) => setAcceptedFor(value ? key : null),
    error,
  };
}

function Guard({
  guard,
  clientIp,
  children,
}: {
  guard: ReturnType<typeof useGuardedAction>;
  clientIp: string | null;
  children?: ReactNode;
}) {
  return (
    <>
      {guard.risky && (
        <Notice tone="crit" className="mt-5" title="Vous risquez de perdre l'accès au serveur">
          <ul className="space-y-1">
            {guard.risks.map((risk) => (
              <li key={risk}>{risk}</li>
            ))}
          </ul>
          {clientIp && (
            <p className="mt-1">
              Vous êtes connecté depuis <span className="font-mono text-fg">{clientIp}</span>.
            </p>
          )}
          {children}
          <label className="mt-3 flex cursor-pointer items-start gap-2.5 font-medium text-fg">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 shrink-0 accent-crit"
              checked={guard.accepted}
              onChange={(e) => guard.setAccepted(e.target.checked)}
            />
            J&apos;ai un autre moyen d&apos;accéder à ce serveur
          </label>
        </Notice>
      )}
      {guard.error && (
        <Notice tone="crit" className="mt-5">
          {guard.error}
        </Notice>
      )}
    </>
  );
}

function RuleDialog({ fw, rule, onClose, ...results }: DialogProps & { rule: FirewallRule | null }) {
  const [action, setAction] = useState<FirewallAction>(rule?.action ?? 'allow');
  const [port, setPort] = useState(rule?.port ?? '');
  const [protocol, setProtocol] = useState((rule?.protocol ?? 'tcp') as FirewallRulePayload['protocol']);
  const [source, setSource] = useState(
    rule?.source ?? (rule?.family === 'v4' ? '0.0.0.0/0' : rule?.family === 'v6' ? '::/0' : '')
  );
  const [comment, setComment] = useState(rule?.comment ?? '');
  const [firstChoice, setFirstChoice] = useState<boolean | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const blocking = action === 'deny' || action === 'reject';
  const first = firstChoice ?? blocking;
  const portIssue =
    portError(port, protocol) ??
    (!port.trim() && !source.trim() ? 'Indiquez un port, une adresse source, ou les deux.' : null);
  const sourceIssue = source.trim() ? sourceError(source) : null;
  const valid = !portIssue && !sourceIssue;

  const payload: FirewallRulePayload = {
    action,
    port: normalizePort(port) || null,
    protocol,
    source: source.trim() || null,
    comment: comment.trim().replace(/'/g, '’') || null,
    first,
  };
  const guard = useGuardedAction(valid ? lockoutRisks(fw, withRule(fw, payload, rule?.id)) : [], results);

  function edit<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      guard.resetApiRisk();
    };
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (!valid || guard.blocked) return;
    void guard.run((accept) =>
      rule ? updateFirewallRule(rule.id, payload, accept) : addFirewallRule(payload, accept)
    );
  }

  const issue = (text: string | null, hint: string) =>
    submitted && text ? <span className="text-crit-ink">{text}</span> : hint;

  return (
    <Modal
      keepOpen
      title={rule ? 'Modifier la règle' : 'Ajouter une règle'}
      description={fw.active ? 'Pour les connexions entrantes.' : "Elle s'appliquera une fois UFW activé."}
      onClose={onClose}
    >
      <form noValidate onSubmit={handleSubmit}>
        <Segmented
          label="Action"
          value={action}
          onChange={edit(setAction)}
          options={(Object.keys(ACTIONS) as FirewallAction[]).map((value) => ({ value, label: ACTIONS[value].choice }))}
        />
        <p className="mt-2 text-sm text-fg-2">{ACTIONS[action].hint}</p>

        <div className="mt-5 grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <Field label="Port" hint={issue(portIssue, 'Vide pour tous. Liste : 80,443. Plage : 6000:6007.')}>
            <input
              value={port}
              onChange={(e) => edit(setPort)(e.target.value)}
              aria-invalid={submitted && Boolean(portIssue)}
              placeholder="443"
              autoComplete="off"
              className="input font-mono"
            />
          </Field>
          <Field label="Protocole">
            <Select
              value={protocol}
              onChange={(e) => edit(setProtocol)(e.target.value as FirewallRulePayload['protocol'])}
            >
              <option value="tcp">TCP</option>
              <option value="udp">UDP</option>
              <option value="any">TCP et UDP</option>
            </Select>
          </Field>
          <Field
            label="Adresse source"
            className="sm:col-span-2"
            hint={issue(sourceIssue, 'Vide pour toutes les adresses. IPv4, IPv6 ou réseau, comme 192.168.1.0/24.')}
          >
            <input
              value={source}
              onChange={(e) => edit(setSource)(e.target.value)}
              aria-invalid={submitted && Boolean(sourceIssue)}
              placeholder="Toutes les adresses"
              autoComplete="off"
              className="input font-mono"
            />
          </Field>
          <Field label="Commentaire" className="sm:col-span-2">
            <input
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={100}
              placeholder="Site web"
              className="input"
            />
          </Field>
        </div>

        {!rule && (
          <div className="mt-5 border-t border-line pt-5">
            <SettingRow
              title="Placer avant les autres règles"
              hint="Nécessaire pour bloquer une adresse sur un port déjà autorisé : la première règle qui correspond l'emporte."
            >
              <Switch checked={first} onChange={edit(setFirstChoice)} label="Placer avant les autres règles" />
            </SettingRow>
          </div>
        )}

        <Guard guard={guard} clientIp={fw.clientIp} />

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button
            type="submit"
            variant={guard.risky ? 'danger' : 'primary'}
            loading={guard.saving}
            disabled={guard.blocked}
          >
            {rule ? 'Enregistrer' : 'Ajouter la règle'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteDialog({ fw, rule, onClose, ...results }: DialogProps & { rule: FirewallRule }) {
  const guard = useGuardedAction(lockoutRisks(fw, withoutRule(fw, rule.id)), results);

  return (
    <Modal title="Supprimer cette règle ?" onClose={onClose} keepOpen={guard.saving}>
      <p>
        <Tag>{ACTIONS[rule.action].state}</Tag>
        <span className="ml-2.5 font-medium">{ruleLabel(rule)}</span>
      </p>
      <p className="mt-2 break-words text-sm text-fg-2">
        {[sourceLabel(rule), rule.condition, FAMILY[rule.family], rule.comment].filter(Boolean).join(' · ')}
      </p>
      <Guard guard={guard} clientIp={fw.clientIp} />
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        <Button
          variant="danger"
          loading={guard.saving}
          disabled={guard.blocked}
          onClick={() => void guard.run((accept) => deleteFirewallRule(rule.id, accept))}
        >
          Supprimer
        </Button>
      </div>
    </Modal>
  );
}

function ToggleDialog({ fw, onClose, ...results }: DialogProps) {
  const enabling = !fw.active;
  const guard = useGuardedAction(enabling ? lockoutRisks(fw, { ...fw, active: true }) : [], results);
  const missing = enabling ? rulesBeforeEnabling(fw) : [];
  const ports = [...new Set(missing.map((r) => r.port))].join(' et ');

  async function allowThenEnable(): Promise<FirewallResult> {
    for (const rule of missing) {
      const result = await addFirewallRule(rule, false);
      if (!result.ok) return { ...result, lockout: false };
    }
    return setFirewallActive(true, false);
  }

  return (
    <Modal title={enabling ? 'Activer UFW ?' : 'Désactiver UFW ?'} onClose={onClose} keepOpen={guard.saving}>
      <p>
        {enabling
          ? `Les règles s'appliqueront tout de suite. Le reste du trafic entrant sera : ${ACTIONS[
              fw.defaultIncoming
            ].state.toLowerCase()}.`
          : 'Plus aucune règle ne sera appliquée : tous les ports en écoute deviendront joignables. Vos règles sont gardées pour la prochaine activation.'}
      </p>
      <Guard guard={guard} clientIp={fw.clientIp}>
        {missing.length > 0 && (
          <Button
            small
            className="mt-3"
            loading={guard.saving}
            onClick={() => void guard.run(allowThenEnable)}
          >
            Autoriser {ports} puis activer
          </Button>
        )}
      </Guard>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        <Button
          variant={!enabling || guard.risky ? 'danger' : 'primary'}
          loading={guard.saving}
          disabled={guard.blocked}
          onClick={() => void guard.run((accept) => setFirewallActive(enabling, accept))}
        >
          {enabling ? 'Activer' : 'Désactiver'}
        </Button>
      </div>
    </Modal>
  );
}
