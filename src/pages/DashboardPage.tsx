import {
  Activity,
  ArrowUpCircle,
  Cpu,
  HardDrive,
  Network,
  Power,
  Server,
  Shield,
  Thermometer,
  Zap,
} from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import { fmtBytes, fmtMbps, pct, usageTone } from '../lib/format';
import { Ring, Sparkline } from '../components/Charts';
import { StatTile } from '../components/StatTile';
import type { Route } from '../lib/router';

const diskHealthMeta: Record<string, { cls: string; text: string }> = {
  ok: { cls: 'bg-brand-500/10 text-brand-300 ring-brand-500/30', text: 'Sain' },
  warn: { cls: 'bg-warn-500/10 text-warn-300 ring-warn-500/30', text: 'Attention' },
  critical: { cls: 'bg-err-500/10 text-err-300 ring-err-500/30', text: 'Critique' },
};

export function DashboardPage({ navigate }: { navigate?: (r: Route) => void }) {
  const {
    cpu,
    memory,
    disk,
    info,
    network,
    services,
    sshMonitor,
    cpuHistory,
    memHistory,
    totalRxMbps,
    totalTxMbps,
    status,
  } = useMonitor();

  const cpuPct = cpu?.usage ?? 0;
  const cpuName = cpu?.name ?? 'Chargement…';
  const cpuCore = cpu?.core ?? 0;
  const cpuArch = cpu?.arch ?? '—';
  const cpuProcesses = cpu?.processes ?? 0;
  const cpuThreads = cpu?.threads ?? 0;
  const hostname = cpu?.host || info?.hostname || '—';
  const osname = cpu?.os || info?.os || '—';
  const kernel = cpu?.kernel || info?.kernel || '—';
  const cpuTemp = cpu?.tempCpu ?? null;
  const powerWatts = cpu?.powerWatts ?? null;
  const cpuCharge = cpu?.charge ?? [];
  const uptime = info?.time ?? '—';

  const memPct = memory?.usage ?? 0;
  const memTotal = memory?.totalGb ?? 0;
  const memUsed = memory?.usedGb ?? 0;
  const memFree = memory?.freeGb ?? 0;
  const swapPct = memory?.swapUsage ?? 0;

  const diskTotal = disk?.totalGb ?? 0;
  const diskUsed = disk?.usedGb ?? 0;
  const diskFree = disk?.freeGb ?? 0;
  const diskList = disk?.disks ?? [];

  const primaryNet = network.find((n) => n.name !== 'lo' && n.status === 'up') ?? network[0];
  const healthyDisks = diskList.filter((d) => d.health === 'ok').length;

  const svcTotal = services?.total ?? 0;
  const svcActive = services?.active ?? 0;
  const svcFailed = services?.failed ?? 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Charge CPU"
          value={`${cpuPct.toFixed(1)}%`}
          sub={`${cpuName} · ${cpuCore} cœurs`}
          icon={<Cpu size={18} />}
          accent="bg-brand-500"
        />

        <StatTile
          label="Mémoire RAM"
          value={`${memPct.toFixed(1)}%`}
          sub={`${memFree.toFixed(1)} GB libres`}
          used={memUsed}
          total={memTotal}
          icon={<Server size={18} />}
          accent="bg-accent-500"
        />

        <StatTile
          label="Stockage"
          value={fmtBytes(diskUsed)}
          sub={`${fmtBytes(diskFree)} libres`}
          used={diskUsed}
          total={diskTotal}
          icon={<HardDrive size={18} />}
          accent="bg-warn-500"
        />

        <StatTile
          label="Réseau"
          value={fmtMbps(totalRxMbps)}
          sub={
            primaryNet
              ? `↑ ${fmtMbps(totalTxMbps)} · ↓ ${primaryNet.rxTotalGB.toFixed(2)} GB (${primaryNet.name})`
              : status === 'connected'
                ? 'Aucune interface active'
                : 'WebSocket en attente…'
          }
          icon={<Network size={18} />}
          accent="bg-accent-500"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Activité CPU & Mémoire</h2>
              <p className="text-xs text-ink-400">Flux WebSocket temps réel · historique glissant</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 text-brand-300">
                <span className="dot bg-brand-500" /> CPU
              </span>
              <span className="flex items-center gap-1.5 text-accent-400">
                <span className="dot bg-accent-500" /> RAM
              </span>
            </div>
          </div>
          <div className="mt-4 space-y-4">
            <div>
              <div className="mb-1 flex justify-between text-xs text-ink-300">
                <span>CPU</span>
                <span className="font-mono text-brand-300">{cpuPct.toFixed(2)}%</span>
              </div>
              <Sparkline data={cpuHistory} color="#10b981" height={56} max={100} />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs text-ink-300">
                <span>RAM</span>
                <span className="font-mono text-accent-400">{memPct.toFixed(2)}%</span>
              </div>
              <Sparkline data={memHistory} color="#0ea5e9" height={56} max={100} />
            </div>
          </div>
        </div>

        <div className="card card-pad">
          <h2 className="text-sm font-semibold text-white">Synthèse système</h2>
          <div className="mt-4 flex flex-col items-center gap-4">
            <Ring value={cpuPct} color="#10b981" sublabel="CPU" />
            <div className="grid w-full grid-cols-2 gap-3">
              <Ring value={memPct} size={92} stroke={8} color="#0ea5e9" sublabel="RAM" />
              <Ring value={swapPct} size={92} stroke={8} color="#f59e0b" sublabel="SWAP" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2">
          <h2 className="text-sm font-semibold text-white">Informations système</h2>
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
            <Info label="Hôte" value={hostname} />
            <Info label="OS" value={osname} />
            <Info label="Noyau" value={kernel} mono />
            <Info label="Architecture" value={cpuArch} mono />
            <Info label="Uptime" value={uptime} mono />
            <Info label="Processus" value={`${cpuProcesses} (${cpuThreads} threads)`} />
            <Info label="CPU" value={cpuName} span={2} />
            <Info label="Cœurs logiques" value={String(cpuCore)} mono />
          </div>
        </div>

        <div className="card card-pad">
          <h2 className="text-sm font-semibold text-white">Capteurs & État</h2>
          <div className="mt-4 space-y-3">
            <Sensor
              icon={<Thermometer size={16} />}
              label="Temp. CPU"
              value={cpuTemp == null ? 'N/A' : `${cpuTemp.toFixed(1)}°C`}
              tone={
                cpuTemp == null
                  ? 'text-ink-400'
                  : cpuTemp > 75
                    ? 'text-err-400'
                    : cpuTemp > 65
                      ? 'text-warn-400'
                      : 'text-brand-300'
              }
            />
            <Sensor
              icon={<Zap size={16} />}
              label="Consommation"
              value={powerWatts == null ? 'N/A' : `${powerWatts.toFixed(1)} W`}
              tone={powerWatts == null ? 'text-ink-400' : 'text-warn-400'}
            />
            <Sensor
              icon={<Power size={16} />}
              label="Disques sains"
              value={`${healthyDisks}/${diskList.length}`}
              tone={healthyDisks === diskList.length ? 'text-brand-300' : 'text-warn-400'}
            />
            <Sensor
              icon={<Activity size={16} />}
              label="Services actifs"
              value={`${svcActive}/${svcTotal}`}
              tone={svcFailed > 0 ? 'text-err-400' : 'text-brand-300'}
            />
          </div>
        </div>
      </div>

      <div className="card card-pad">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Charge par cœur</h2>
          <span className="text-xs text-ink-400">{cpuCore} cœurs logiques</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {cpuCharge.map((c) => {
            const val = Number(c.usage ?? 0);
            const tone = usageTone(val);
            return (
              <div key={c.core} className="rounded-xl border border-ink-700/70 bg-ink-850/60 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-ink-400">{c.core.toUpperCase()}</span>
                  <span className="font-mono text-ink-100">{val.toFixed(0)}%</span>
                </div>

                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
                  <div
                    className={`h-full rounded-full ${tone.bar} transition-all duration-500`}
                    style={{ width: `${Math.min(val, 100)}%` }}
                  />
                </div>

                <div className="mt-2 text-[10px] font-mono text-ink-400">
                  {c.freqGHz != null ? `${c.freqGHz.toFixed(2)} GHz` : 'Cœur actif'}
                </div>
              </div>
            );
          })}
          {cpuCharge.length === 0 && (
            <p className="col-span-full py-4 text-center text-xs text-ink-400">
              En attente des métriques CPU…
            </p>
          )}
        </div>
      </div>

      {/* Installed Modules Summary Card (SSH Monitor) */}
      {sshMonitor?.summary.installed && (
        <div className="card card-pad">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500/10 text-brand-300 ring-1 ring-inset ring-brand-500/30">
                <Shield size={18} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">Module : SSH Monitor</h2>
                  <span
                    className={`chip py-0.5 text-[10px] ring-1 ring-inset ${
                      sshMonitor.summary.running
                        ? 'bg-brand-500/10 text-brand-300 ring-brand-500/30'
                        : 'bg-ink-700/60 text-ink-300 ring-ink-600'
                    }`}
                  >
                    <span
                      className={`dot ${
                        sshMonitor.summary.running ? 'bg-brand-500' : 'bg-ink-400'
                      }`}
                    />
                    {sshMonitor.summary.running ? 'Actif' : 'Arrêté'}
                  </span>
                  {sshMonitor.summary.installedVersion && (
                    <span className="font-mono text-[11px] text-ink-400">
                      {sshMonitor.summary.installedVersion}
                    </span>
                  )}
                  {sshMonitor.summary.updateAvailable && (
                    <span className="chip bg-warn-500/15 py-0.5 text-[10px] text-warn-300 ring-1 ring-inset ring-warn-500/30">
                      <ArrowUpCircle size={11} /> MAJ {sshMonitor.summary.latestVersion}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-ink-400">
                  Surveillance temps réel des connexions SSH & alertes Discord
                </p>
              </div>
            </div>

            {navigate && (
              <button
                onClick={() => navigate('ssh-monitor')}
                className="btn btn-ghost border border-ink-700 py-1.5 text-xs"
              >
                Ouvrir SSH Monitor
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-ink-500">Sessions SSH</p>
              <p className="mt-0.5 font-mono text-lg font-semibold text-accent-400">
                {sshMonitor.stats.activeSessionsCount}
              </p>
            </div>
            <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-ink-500">IPs Whitelist</p>
              <p className="mt-0.5 font-mono text-lg font-semibold text-brand-300">
                {sshMonitor.stats.whitelistCount}
              </p>
            </div>
            <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-ink-500">Alertes récentes</p>
              <p
                className={`mt-0.5 font-mono text-lg font-semibold ${
                  sshMonitor.stats.recentAlertsCount > 0 ? 'text-warn-400' : 'text-ink-200'
                }`}
              >
                {sshMonitor.stats.recentAlertsCount}
              </p>
            </div>
            <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wider text-ink-500">Webhook Discord</p>
              <p
                className={`mt-0.5 text-sm font-semibold ${
                  sshMonitor.stats.webhookConfigured ? 'text-brand-300' : 'text-warn-400'
                }`}
              >
                {sshMonitor.stats.webhookConfigured ? 'Configuré' : 'Non configuré'}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4">
        <div className="card card-pad">
          <h2 className="text-sm font-semibold text-white">Occupation & Performance des disques</h2>
          <div className="mt-4 space-y-4">
            {diskList.map((d) => {
              const p = d.usage ?? pct(d.usedGB, d.sizeGB);
              const tone = usageTone(p);
              const health = diskHealthMeta[d.health] ?? {
                cls: 'bg-ink-700 text-ink-300 ring-ink-600',
                text: d.health,
              };

              return (
                <div
                  key={`${d.device}-${d.mount}`}
                  className="space-y-2 rounded-xl border border-ink-700/40 bg-ink-850/20 p-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-ink-100">{d.model}</span>
                      <span className={`chip px-1.5 py-0.5 text-[10px] ring-1 ring-inset ${health.cls}`}>
                        {health.text} · {d.healthPercent ?? 100}%{!d.healthReliable ? ' (est.)' : ''}
                      </span>
                      <span className="font-mono text-[11px] text-ink-400">{d.mount}</span>
                    </div>
                    <span className="font-mono text-ink-400">
                      {d.usedGB.toFixed(1)} / {d.sizeGB.toFixed(1)} GB
                    </span>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-ink-700">
                    <div
                      className={`h-full rounded-full ${tone.bar} transition-all duration-500`}
                      style={{ width: `${Math.min(100, p)}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-700/30 pt-1 text-[11px] text-ink-400">
                    <div>
                      <span className="font-medium text-ink-300">{d.device}</span> ·{' '}
                      <span className="font-mono text-[10px] uppercase">{d.fstype ?? d.fsType ?? '-'}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono">
                      {d.tempC != null && <span>{d.tempC}°C</span>}
                      <span className="text-brand-400">↓ {d.readMBps.toFixed(2)} MB/s</span>
                      <span className="text-accent-400">↑ {d.writeMBps.toFixed(2)} MB/s</span>
                      <span className={`font-semibold ${tone.text}`}>{p.toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
            {diskList.length === 0 && (
              <p className="py-4 text-center text-xs text-ink-400">En attente des données de stockage…</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value, mono, span }: { label: string; value: string; mono?: boolean; span?: number }) {
  return (
    <div className={span === 3 ? 'col-span-2 sm:col-span-3' : span === 2 ? 'col-span-2' : ''}>
      <p className="text-[11px] uppercase tracking-wider text-ink-500">{label}</p>
      <p className={`mt-0.5 truncate text-sm text-ink-100 ${mono ? 'font-mono' : ''}`} title={value}>
        {value}
      </p>
    </div>
  );
}

function Sensor({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5">
      <span className="flex items-center gap-2 text-sm text-ink-300">
        <span className="text-ink-400">{icon}</span>
        {label}
      </span>
      <span className={`font-mono text-sm font-semibold ${tone}`}>{value}</span>
    </div>
  );
}
