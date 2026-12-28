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
import { apiText } from '../lib/apiText';
import { t } from '../lib/i18n';
import { Trans } from '../components/Trans';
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

const getActions = (): Record<FirewallAction, { choice: string; state: string; hint: string }> => ({
  allow: { choice: t('firewall.allow'), state: t('firewall.allowed'), hint: t('firewall.letsConnectionsThrough') },
  limit: {
    choice: t('firewall.limit'),
    state: t('firewall.limited'),
    hint: t('firewall.letsConnectionsThroughButBlocks'),
  },
  deny: {
    choice: t('firewall.block'),
    state: t('firewall.blocked'),
    hint: t('firewall.ignoresConnectionsWithoutReplyingTo'),
  },
  reject: {
    choice: t('firewall.reject'),
    state: t('firewall.rejected'),
    hint: t('firewall.refusesConnectionsAndTellsThe'),
  },
});

const FAMILY = { both: 'IPv4 + IPv6', v4: 'IPv4', v6: 'IPv6' };
const getDirection = () => ({ in: '', out: t('firewall.outgoing'), forward: t('firewall.routed') });

type Dialog =
  | { kind: 'form'; rule: FirewallRule | null }
  | { kind: 'delete'; rule: FirewallRule }
  | { kind: 'toggle' };

function sourceLabel(rule: FirewallRule) {
  return rule.source ?? t('firewall.allAddresses');
}

function ruleLabel(rule: FirewallRule) {
  const protocol = rule.protocol === 'any' ? '' : `/${rule.protocol}`;
  return `${rule.port ? `port ${portLabel(rule)}` : t('firewall.allPortsLower')}${protocol}`;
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
      setError(err instanceof Error ? err.message : t('firewall.couldNotReadTheFirewall'));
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

  const refresh = (
    <IconButton icon={RefreshCw} label={t('common.refresh')} loading={loading} onClick={() => void load()} />
  );

  if (!fw || (error && !fw.installed)) {
    if (loading) return <Loading>{t('firewall.readingTheFirewall')}</Loading>;
    return (
      <Empty icon={BrickWall} title={t('firewall.theFirewallCouldNotBe')}>
        <p>{error}</p>
        <Button icon={RefreshCw} className="mt-5" onClick={() => void load()}>
          {t('firewall.tryAgain')}
        </Button>
      </Empty>
    );
  }

  if (!fw.installed) {
    return (
      <Empty icon={BrickWall} title={t('firewall.ufwIsNotInstalledOn')}>
        {fw.otherFirewall ? (
          <p>{t('firewall.thisServerUsesThisPage', { otherFirewall: fw.otherFirewall })}</p>
        ) : (
          <p>
            <Trans
              id="firewall.onDebianAndUbuntuInstall"
              tags={{ code: (text) => <code className="code">{text}</code> }}
            />
          </p>
        )}
        <Button icon={RefreshCw} loading={loading} className="mt-5" onClick={() => void load()}>
          {t('common.refresh')}
        </Button>
      </Empty>
    );
  }

  const dialogProps = { fw, onClose: () => setDialog(null), onDone: handleDone, onFail: load };
  const policySub = fw.active ? t('firewall.whenNoRuleMatches') : t('firewall.willApplyOnceUfwIs');

  return (
    <>
      {error && (
        <Notice band tone="crit">
          {t('firewall.theRulesShownMayBe', { error })}
        </Notice>
      )}
      {feedback && (
        <Notice band tone="ok" onDismiss={() => setFeedback(null)}>
          {feedback}
        </Notice>
      )}

      <div className="cells sm:grid-cols-3">
        <Figure
          label={t('firewall.ufwFirewall')}
          value={fw.active ? t('common.active') : t('common.inactive')}
          tone={fw.active ? 'ok' : 'warn'}
          sub={
            fw.active
              ? fw.version && t('firewall.version', { version: fw.version })
              : t('firewall.noRuleProtectsThisServer')
          }
        />
        <Figure
          label={t('firewall.incomingByDefault')}
          value={getActions()[fw.defaultIncoming].state}
          sub={policySub}
        />
        <Figure
          label={t('firewall.outgoingByDefault')}
          value={getActions()[fw.defaultOutgoing].state}
          sub={policySub}
        />
      </div>

      <Band
        title={t('common.rules')}
        hint={
          fw.rules.length > 0
            ? t('firewall.ufwAppliesTheFirstOne', { rules: t('firewall.rule', { count: fw.rules.length }) })
            : undefined
        }
        flush
        className="pb-0"
        actions={
          <>
            {refresh}
            <Button icon={Power} disabled={loading} onClick={() => open({ kind: 'toggle' })}>
              {fw.active ? t('firewall.disableUfw') : t('firewall.enableUfw')}
            </Button>
            <Button variant="primary" icon={Plus} disabled={loading} onClick={() => open({ kind: 'form', rule: null })}>
              {t('common.addARule')}
            </Button>
          </>
        }
      >
        {fw.rules.length === 0 ? (
          <Empty icon={BrickWall} title={t('firewall.noRules')}>
            {t('firewall.theDefaultPolicyAppliesTo')}
          </Empty>
        ) : (
          <div className="tbl-fit">
            <table className="tbl tbl-stack">
              <thead>
                <tr>
                  <th>{t('common.port')}</th>
                  <th>{t('firewall.action')}</th>
                  <th>{t('firewall.source')}</th>
                  <th>{t('firewall.ipVersion')}</th>
                  <th>{t('firewall.comment')}</th>
                  <th>
                    <span className="sr-only">{t('firewall.editOrDelete')}</span>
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
                      <Tag tone={rule.action === 'allow' ? 'ok' : 'neutral'}>{getActions()[rule.action].state}</Tag>
                      {getDirection()[rule.direction] && (
                        <span className="ml-2 text-sm text-fg-2">{getDirection()[rule.direction]}</span>
                      )}
                    </td>
                    <td className="narrow:text-sm">
                      <span className={rule.source ? 'break-all font-mono text-sm' : 'text-fg-2'}>
                        {sourceLabel(rule)}
                      </span>
                      {rule.condition && <p className="text-sm text-fg-2">{apiText(rule, 'condition')}</p>}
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
                          label={t('firewall.editTheRule', { ruleLabel: ruleLabel(rule) })}
                          disabled={loading}
                          onClick={() => open({ kind: 'form', rule })}
                        />
                      )}
                      <IconButton
                        small
                        icon={Trash2}
                        label={t('firewall.deleteTheRule', { ruleLabel: ruleLabel(rule) })}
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
        <Notice tone="crit" className="mt-5" title={t('firewall.youMayLoseAccessTo')}>
          <ul className="space-y-1">
            {guard.risks.map((risk) => (
              <li key={risk}>{risk}</li>
            ))}
          </ul>
          {clientIp && (
            <p className="mt-1">
              <Trans
                id="firewall.youAreConnectedFrom"
                params={{ clientIp }}
                tags={{ span: (text) => <span className="font-mono text-fg">{text}</span> }}
              />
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
            {t('firewall.iHaveAnotherWayTo')}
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
    portError(port, protocol) ?? (!port.trim() && !source.trim() ? t('firewall.enterAPortASource') : null);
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
      title={rule ? t('firewall.editTheRule2') : t('common.addARule')}
      description={fw.active ? t('firewall.forIncomingConnections') : t('firewall.itWillApplyOnceUfw')}
      onClose={onClose}
    >
      <form noValidate onSubmit={handleSubmit}>
        <Segmented
          label={t('firewall.action')}
          value={action}
          onChange={edit(setAction)}
          options={(Object.keys(getActions()) as FirewallAction[]).map((value) => ({
            value,
            label: getActions()[value].choice,
          }))}
        />
        <p className="mt-2 text-sm text-fg-2">{getActions()[action].hint}</p>

        <div className="mt-5 grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <Field label={t('common.port')} hint={issue(portIssue, t('firewall.emptyForAllList80'))}>
            <input
              value={port}
              onChange={(e) => edit(setPort)(e.target.value)}
              aria-invalid={submitted && Boolean(portIssue)}
              placeholder="443"
              autoComplete="off"
              className="input font-mono"
            />
          </Field>
          <Field label={t('common.protocol')}>
            <Select
              value={protocol}
              onChange={(e) => edit(setProtocol)(e.target.value as FirewallRulePayload['protocol'])}
            >
              <option value="tcp">TCP</option>
              <option value="udp">UDP</option>
              <option value="any">{t('firewall.tcpAndUdp')}</option>
            </Select>
          </Field>
          <Field
            label={t('firewall.sourceAddress')}
            className="sm:col-span-2"
            hint={issue(sourceIssue, t('firewall.emptyForAllAddressesIpv4'))}
          >
            <input
              value={source}
              onChange={(e) => edit(setSource)(e.target.value)}
              aria-invalid={submitted && Boolean(sourceIssue)}
              placeholder={t('firewall.allAddresses')}
              autoComplete="off"
              className="input font-mono"
            />
          </Field>
          <Field label={t('firewall.comment')} className="sm:col-span-2">
            <input
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={100}
              placeholder={t('firewall.website')}
              className="input"
            />
          </Field>
        </div>

        {!rule && (
          <div className="mt-5 border-t border-line pt-5">
            <SettingRow title={t('firewall.placeBeforeTheOtherRules')} hint={t('firewall.neededToBlockAnAddress')}>
              <Switch checked={first} onChange={edit(setFirstChoice)} label={t('firewall.placeBeforeTheOtherRules')} />
            </SettingRow>
          </div>
        )}

        <Guard guard={guard} clientIp={fw.clientIp} />

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            variant={guard.risky ? 'danger' : 'primary'}
            loading={guard.saving}
            disabled={guard.blocked}
          >
            {rule ? t('common.save') : t('common.addTheRule')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteDialog({ fw, rule, onClose, ...results }: DialogProps & { rule: FirewallRule }) {
  const guard = useGuardedAction(lockoutRisks(fw, withoutRule(fw, rule.id)), results);

  return (
    <Modal title={t('firewall.deleteThisRule')} onClose={onClose} keepOpen={guard.saving}>
      <p>
        <Tag>{getActions()[rule.action].state}</Tag>
        <span className="ml-2.5 font-medium">{ruleLabel(rule)}</span>
      </p>
      <p className="mt-2 break-words text-sm text-fg-2">
        {[sourceLabel(rule), apiText(rule, 'condition'), FAMILY[rule.family], rule.comment].filter(Boolean).join(' · ')}
      </p>
      <Guard guard={guard} clientIp={fw.clientIp} />
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button
          variant="danger"
          loading={guard.saving}
          disabled={guard.blocked}
          onClick={() => void guard.run((accept) => deleteFirewallRule(rule.id, accept))}
        >
          {t('common.delete')}
        </Button>
      </div>
    </Modal>
  );
}

function ToggleDialog({ fw, onClose, ...results }: DialogProps) {
  const enabling = !fw.active;
  const guard = useGuardedAction(enabling ? lockoutRisks(fw, { ...fw, active: true }) : [], results);
  const missing = enabling ? rulesBeforeEnabling(fw) : [];
  const ports = [...new Set(missing.map((r) => r.port))].join(` ${t('firewall.and')} `);

  async function allowThenEnable(): Promise<FirewallResult> {
    for (const rule of missing) {
      const result = await addFirewallRule(rule, false);
      if (!result.ok) return { ...result, lockout: false };
    }
    return setFirewallActive(true, false);
  }

  return (
    <Modal
      title={enabling ? t('firewall.enableUfw2') : t('firewall.disableUfw2')}
      onClose={onClose}
      keepOpen={guard.saving}
    >
      <p>
        {enabling
          ? t('firewall.theRulesWillApplyImmediately', {
              toLowerCase: getActions()[fw.defaultIncoming].state.toLowerCase(),
            })
          : t('firewall.noRuleWillBeApplied')}
      </p>
      <Guard guard={guard} clientIp={fw.clientIp}>
        {missing.length > 0 && (
          <Button
            small
            className="mt-3"
            loading={guard.saving}
            onClick={() => void guard.run(allowThenEnable)}
          >
            {t('firewall.allowThenEnable', { ports })}
          </Button>
        )}
      </Guard>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button
          variant={!enabling || guard.risky ? 'danger' : 'primary'}
          loading={guard.saving}
          disabled={guard.blocked}
          onClick={() => void guard.run((accept) => setFirewallActive(enabling, accept))}
        >
          {enabling ? t('firewall.enable') : t('firewall.disable')}
        </Button>
      </div>
    </Modal>
  );
}
