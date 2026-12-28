import type { FirewallFamily, FirewallRule, FirewallRulePayload, FirewallSnapshot } from './apiService';
import { apiText } from './apiText';
import { t } from './i18n';

type Address = { family: FirewallFamily; bits: number; value: bigint };

function parseAddress(text: string): Address | null {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(text)) {
    const bytes = text.split('.').map(Number);
    if (bytes.some((b) => b > 255)) return null;
    return { family: 'v4', bits: 32, value: bytes.reduce((acc, b) => acc * 256n + BigInt(b), 0n) };
  }
  if (!text.includes(':') || !/^[\da-f:.]+$/i.test(text)) return null;
  let host: string;
  try {
    host = new URL(`http://[${text}]`).hostname.slice(1, -1);
  } catch {
    return null;
  }
  const [head, tail] = host.split('::').map((part) => (part ? part.split(':') : []));
  const groups = tail ? [...head, ...Array<string>(8 - head.length - tail.length).fill('0'), ...tail] : head;
  return { family: 'v6', bits: 128, value: groups.reduce((acc, g) => acc * 65536n + BigInt(`0x${g}`), 0n) };
}

function parseNetwork(text: string): (Address & { prefix: number }) | null {
  const [ip, prefixText, extra] = text.split('/');
  const address = parseAddress(ip);
  if (!address || extra !== undefined) return null;
  if (prefixText === undefined) return { ...address, prefix: address.bits };
  const prefix = Number(prefixText);
  return /^\d{1,3}$/.test(prefixText) && prefix <= address.bits ? { ...address, prefix } : null;
}

function networkContains(network: string, ip: string): boolean {
  const net = parseNetwork(network);
  const address = parseAddress(ip);
  if (!net || !address || net.family !== address.family) return false;
  const shift = BigInt(net.bits - net.prefix);
  return net.value >> shift === address.value >> shift;
}

export function normalizePort(text: string): string {
  return text.replace(/\s+/g, '').replace(/-/g, ':');
}

export function portError(text: string, protocol: string): string | null {
  const port = normalizePort(text);
  if (!port) return null;
  const parts = port.split(',').map((part) => part.split(':'));
  const valid = parts.every(
    (range) =>
      range.length <= 2 &&
      range.every((p) => /^\d{1,5}$/.test(p) && Number(p) >= 1 && Number(p) <= 65535) &&
      (range.length === 1 || Number(range[0]) < Number(range[1]))
  );
  if (!valid) return t('firewall.enterAPortFrom1');
  if (parts.flat().length > 15) return t('firewall.ufwAcceptsAtMost15');
  if (protocol === 'any' && parts.flat().length > 1) return t('firewall.forARangeOrA');
  return null;
}

export function sourceError(text: string): string | null {
  return parseNetwork(text.trim()) ? null : t('firewall.enterAnIpAddressOr');
}

export function isEditable(rule: FirewallRule): boolean {
  return rule.direction === 'in' && !rule.app && !rule.condition && ['any', 'tcp', 'udp'].includes(rule.protocol);
}

export function portLabel(rule: Pick<FirewallRule, 'port'>): string {
  return rule.port ? rule.port.replace(/:/g, '-').replace(/,/g, ', ') : t('firewall.allPorts');
}

function toRule(payload: FirewallRulePayload, id: string): FirewallRule {
  return {
    ...payload,
    id,
    direction: 'in',
    family: payload.source ? (parseNetwork(payload.source)?.family ?? 'both') : 'both',
    app: null,
    condition: null,
  };
}

export function withRule(fw: FirewallSnapshot, payload: FirewallRulePayload, editedId?: string): FirewallSnapshot {
  const rule = toRule(payload, editedId ?? 'new');
  // UFW change l'action sur place quand la nouvelle règle vise la même chose qu'une règle existante
  const same = fw.rules.findIndex(
    (r) => isEditable(r) && r.port === rule.port && r.protocol === rule.protocol && r.source === rule.source && r.family === rule.family
  );
  const index = editedId ? fw.rules.findIndex((r) => r.id === editedId) : same;
  if (index >= 0) return { ...fw, rules: fw.rules.map((r, i) => (i === index ? rule : r)) };
  return { ...fw, rules: payload.first ? [rule, ...fw.rules] : [...fw.rules, rule] };
}

export function withoutRule(fw: FirewallSnapshot, id: string): FirewallSnapshot {
  return { ...fw, rules: fw.rules.filter((r) => r.id !== id) };
}

type Access = { level: 'open' | 'limited' | 'blocked'; allowed: FirewallRule[]; denied: FirewallRule[] };

function passes(action: string) {
  return action === 'allow' || action === 'limit';
}

function coversPort(rule: FirewallRule, port: number): boolean {
  if (rule.protocol !== 'any' && rule.protocol !== 'tcp') return false;
  if (!rule.port) return true;
  return rule.port.split(',').some((part) => {
    const [from, to = from] = part.split(':').map(Number);
    return port >= from && port <= to;
  });
}

function whoLabel(rule: FirewallRule): string {
  return [rule.source, apiText(rule, 'condition')].filter(Boolean).join(' ');
}

// La première règle qui correspond l'emporte, puis la politique par défaut.
function portAccess(fw: FirewallSnapshot, port: number, family: FirewallFamily): Access {
  const allowed: FirewallRule[] = [];
  const denied: FirewallRule[] = [];
  const end = (open: boolean): Access => ({
    level: open ? 'open' : allowed.length > 0 ? 'limited' : 'blocked',
    allowed,
    denied,
  });
  if (!fw.active) return end(true);
  for (const rule of fw.rules) {
    if (rule.direction !== 'in' || (rule.family !== 'both' && rule.family !== family) || !coversPort(rule, port)) continue;
    const everyone = !rule.condition && (!rule.source || rule.source.endsWith('/0'));
    if (everyone) return end(passes(rule.action));
    (passes(rule.action) ? allowed : denied).push(rule);
  }
  return end(passes(fw.defaultIncoming));
}

function protectedPorts(fw: FirewallSnapshot) {
  return [
    ...fw.sshPorts.map((port) => ({ port, name: `SSH (port ${port})`, comment: 'SSH' })),
    ...(fw.panelPort
      ? [
          {
            port: fw.panelPort,
            name: t('firewall.thePanelPort', { panelPort: fw.panelPort }),
            comment: 'Linux-Monitor',
          },
        ]
      : []),
  ];
}

function families(fw: FirewallSnapshot): FirewallFamily[] {
  return fw.ipv6 ? ['v4', 'v6'] : ['v4'];
}

function describeLoss(before: Access, after: Access, clientIp: string | null): string | null {
  if (after.level === 'blocked') return before.level === 'blocked' ? null : t('firewall.willNoLongerBeReachable');
  if (after.level === 'limited' && before.level === 'open') {
    return t('firewall.willOnlyBeReachableFrom', { allowed: after.allowed.map(whoLabel).join(', ') });
  }
  const kept = new Set(after.allowed.map(whoLabel));
  const lost = before.allowed.map(whoLabel).filter((who) => !kept.has(who));
  if (after.level === 'limited' && lost.length > 0)
    return t('firewall.willNoLongerBeReachable2', { lost: lost.join(', ') });

  const alreadyDenied = new Set(before.denied.map(whoLabel));
  const mayBeClient = after.denied.some(
    (rule) =>
      !alreadyDenied.has(whoLabel(rule)) &&
      (!clientIp || (rule.source ? networkContains(rule.source, clientIp) : Boolean(rule.condition)))
  );
  return mayBeClient ? t('firewall.mayNoLongerBeReachable') : null;
}

export function lockoutRisks(before: FirewallSnapshot, after: FirewallSnapshot): string[] {
  return protectedPorts(before).flatMap(({ port, name }) => {
    const losses = families(before).map((family) => ({
      family,
      text: describeLoss(portAccess(before, port, family), portAccess(after, port, family), before.clientIp),
    }));
    if (losses.every((l) => l.text && l.text === losses[0].text)) return [`${name} ${losses[0].text}.`];
    return losses
      .filter((l) => l.text)
      .map((l) => `${name} ${l.text}${familySuffix(l.family, losses.length)}.`);
  });
}

function familySuffix(family: FirewallFamily, total: number) {
  return total > 1 ? ` (${family === 'v4' ? 'IPv4' : 'IPv6'})` : '';
}

/** Les règles à ajouter pour garder SSH et le panel joignables une fois UFW activé ; vide si elles ne suffisent pas. */
export function rulesBeforeEnabling(fw: FirewallSnapshot): FirewallRulePayload[] {
  const active = { ...fw, active: true };
  const missing = protectedPorts(fw)
    .filter(({ port }) => families(fw).some((family) => portAccess(active, port, family).level === 'blocked'))
    .map(({ port, comment }): FirewallRulePayload => ({
      action: 'allow',
      port: String(port),
      protocol: 'tcp',
      source: null,
      comment,
      first: false,
    }));
  const result = missing.reduce((acc, rule) => withRule(acc, rule), active);
  return lockoutRisks(fw, result).length === 0 ? missing : [];
}
