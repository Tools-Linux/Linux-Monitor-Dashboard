import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Cpu,
  Gauge,
  Layers,
  ListTree,
  Loader2,
  Thermometer,
  Zap,
} from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import { getMetricsHistory, type MetricHistoryResponse } from '../lib/apiService';
import { InteractiveChart, Ring } from '../components/Charts';
import { usageTone } from '../lib/format';
import type { Route } from '../lib/router';

type HistoryRange = 'live' | '1h' | '24h' | '7d' | '30d';
type ChartMode = 'usage' | 'load';

function formatTick(iso: string, range: HistoryRange): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (range === '7d' || range === '30d') {
    return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export function CpuPage({ navigate }: { navigate?: (r: Route) => void }) {
  const { cpu, cpuHistory, processes } = useMonitor();

  const [range, setRange] = useState<HistoryRange>('live');
  const [chartMode, setChartMode] = useState<ChartMode>('usage');
  const [historyData, setHistoryData] = useState<MetricHistoryResponse | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadHistory = useCallback(async (r: HistoryRange) => {
    if (r === 'live') return;
    setLoadingHistory(true);
    try {
      const res = await getMetricsHistory(r);
      setHistoryData(res);
    } catch {
      // ignore
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (range === 'live') return;
    void loadHistory(range);
    const id = window.setInterval(() => void loadHistory(range), 30000);
    return () => window.clearInterval(id);
  }, [range, loadHistory]);

  const cpuPct = cpu?.usage ?? 0;
  const cores = cpu?.core ?? 0;
  const physicalCores = cpu?.physicalCores || cores;
  const load = cpu?.load ?? [0, 0, 0];
  const charge = cpu?.charge ?? [];
  const temp = cpu?.tempCpu ?? null;
  const watts = cpu?.powerWatts ?? null;
  const avgFreq = cpu?.avgFreqGHz ?? null;
  const maxFreq = cpu?.maxFreqGHz ?? null;

  const userPct = cpu?.userPct ?? 0;
  const systemPct = cpu?.systemPct ?? 0;
  const iowaitPct = cpu?.iowaitPct ?? 0;
  const stealPct = cpu?.stealPct ?? 0;
  const idlePct = Math.max(0, 100 - userPct - systemPct - iowaitPct - stealPct);

  const loadRatio = cores > 0 ? load[0] / cores : 0;
  const loadStatus =
    loadRatio >= 1.2
      ? { label: 'Saturé', cls: 'bg-err-500/15 text-err-300 ring-err-500/30' }
      : loadRatio >= 0.75
        ? { label: 'Chargé', cls: 'bg-warn-500/15 text-warn-300 ring-warn-500/30' }
        : { label: 'Fluide', cls: 'bg-brand-500/10 text-brand-300 ring-brand-500/30' };

  const topCpuProcesses = useMemo(() => {
    const list = processes?.processes ?? [];
    return [...list].sort((a, b) => b.cpu - a.cpu).slice(0, 10);
  }, [processes]);

  const chartConfig = useMemo(() => {
    if (range === 'live') {
      const labels = cpuHistory.map((_, i) => {
        const secsAgo = (cpuHistory.length - 1 - i) * 2;
        return secsAgo === 0 ? 'Maintenant' : `-${secsAgo}s`;
      });
      return {
        labels,
        unit: '%',
        max: 100 as number | undefined,
        series: [{ id: 'cpu', label: 'Charge CPU', color: '#10b981', values: cpuHistory }],
      };
    }

    const pts = historyData?.points ?? [];
    const labels = pts.map((p) => formatTick(p.timestamp, range));

    if (chartMode === 'load') {
      return {
        labels,
        unit: '',
        max: undefined as number | undefined,
        series: [{ id: 'load1', label: 'Load Avg (1m)', color: '#f59e0b', values: pts.map((p) => p.load1) }],
      };
    }

    return {
      labels,
      unit: '%',
      max: 100 as number | undefined,
      series: [{ id: 'cpu', label: 'Charge CPU', color: '#10b981', values: pts.map((p) => p.cpu) }],
    };
  }, [range, chartMode, cpuHistory, historyData]);

  const busiestCore = useMemo(() => {
    if (charge.length === 0) return null;
    return charge.reduce((best, cur) => (cur.usage > best.usage ? cur : best), charge[0]);
  }, [charge]);

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card card-pad">
          <div className="flex items-center justify-between text-xs uppercase text-ink-400">
            <span>Charge globale</span>
            <Cpu size={16} className="text-brand-300" />
          </div>
          <p className={`mt-2 font-mono text-2xl font-semibold ${usageTone(cpuPct).text}`}>
            {cpuPct.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-ink-400">
            {busiestCore
              ? `Pic : ${busiestCore.core.toUpperCase()} à ${busiestCore.usage.toFixed(0)}%`
              : `${cores} cœurs logiques`}
          </p>
        </div>

        <div className="card card-pad">
          <div className="flex items-center justify-between text-xs uppercase text-ink-400">
            <span>Fréquence & Profil</span>
            <Gauge size={16} className="text-accent-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-white">
            {avgFreq != null ? `${avgFreq.toFixed(2)} GHz` : '—'}
          </p>
          <p className="mt-1 text-xs text-ink-400">
            {maxFreq != null ? `Max ${maxFreq.toFixed(2)} GHz · ` : ''}
            {cpu?.governor ? `Governor : ${cpu.governor}` : `${physicalCores} phys. / ${cores} log.`}
          </p>
        </div>

        <div className="card card-pad">
          <div className="flex items-center justify-between text-xs uppercase text-ink-400">
            <span>Load Average</span>
            <span className={`chip py-0.5 text-[10px] ring-1 ring-inset ${loadStatus.cls}`}>
              {loadStatus.label}
            </span>
          </div>
          <p className="mt-2 font-mono text-xl font-semibold text-white">
            {load[0].toFixed(2)}{' '}
            <span className="text-sm font-normal text-ink-400">
              / {load[1].toFixed(2)} / {load[2].toFixed(2)}
            </span>
          </p>
          <p className="mt-1 text-xs text-ink-400">1 min · 5 min · 15 min (seuil {cores}.00)</p>
        </div>

        <div className="card card-pad">
          <div className="flex items-center justify-between text-xs uppercase text-ink-400">
            <span>Capteurs thermiques</span>
            <Thermometer size={16} className="text-warn-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <span
              className={`font-mono text-2xl font-semibold ${
                temp == null
                  ? 'text-ink-400'
                  : temp >= 80
                    ? 'text-err-400'
                    : temp >= 65
                      ? 'text-warn-400'
                      : 'text-brand-300'
              }`}
            >
              {temp != null ? `${temp.toFixed(1)}°C` : 'N/A'}
            </span>
            {watts != null && (
              <span className="inline-flex items-center gap-1 font-mono text-xs text-warn-300">
                <Zap size={12} /> {watts.toFixed(1)} W
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-ink-400">
            {cpu?.processes ?? 0} processus · {cpu?.threads ?? 0} threads actifs
          </p>
        </div>
      </div>

      {/* Interactive Chart + CPU Time Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Historique Processeur</h2>
              <p className="text-xs text-ink-400">
                {range === 'live'
                  ? 'Flux WebSocket temps réel · survolez ou glissez pour zoomer'
                  : `Historique SQLite (${historyData?.stats.sampleCount ?? 0} relevés)`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {range !== 'live' && (
                <div className="flex rounded-lg border border-ink-700/70 bg-ink-900/70 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setChartMode('usage')}
                    className={`rounded-md px-2 py-1 font-medium transition ${
                      chartMode === 'usage' ? 'bg-ink-700 text-white' : 'text-ink-400 hover:text-white'
                    }`}
                  >
                    CPU %
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('load')}
                    className={`rounded-md px-2 py-1 font-medium transition ${
                      chartMode === 'load' ? 'bg-ink-700 text-white' : 'text-ink-400 hover:text-white'
                    }`}
                  >
                    Load 1m
                  </button>
                </div>
              )}

              <div className="flex rounded-lg border border-ink-700/70 bg-ink-900/70 p-0.5 text-[11px]">
                {(
                  [
                    { id: 'live', label: 'Direct' },
                    { id: '1h', label: '1h' },
                    { id: '24h', label: '24h' },
                    { id: '7d', label: '7j' },
                    { id: '30d', label: '30j' },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRange(r.id)}
                    className={`rounded-md px-2 py-1 font-mono font-medium transition ${
                      range === r.id ? 'bg-brand-500 text-ink-950' : 'text-ink-400 hover:text-white'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loadingHistory && range !== 'live' ? (
            <div className="flex h-[184px] items-center justify-center gap-2 text-xs text-ink-400">
              <Loader2 size={15} className="animate-spin text-brand-300" /> Chargement de l&apos;historique…
            </div>
          ) : (
            <InteractiveChart
              key={`${range}-${chartMode}`}
              labels={chartConfig.labels}
              series={chartConfig.series}
              max={chartConfig.max}
              unit={chartConfig.unit}
              height={184}
            />
          )}

          {range !== 'live' && historyData && historyData.stats.sampleCount > 0 && (
            <div className="grid grid-cols-3 gap-2 border-t border-ink-800 pt-3">
              <MiniStat label="Moyenne CPU" value={`${historyData.stats.avgCpu.toFixed(1)}%`} tone="text-brand-300" />
              <MiniStat label="Pic CPU" value={`${historyData.stats.maxCpu.toFixed(1)}%`} tone="text-warn-300" />
              <MiniStat
                label="Pic Temp."
                value={historyData.stats.maxTemp != null ? `${historyData.stats.maxTemp.toFixed(1)}°C` : 'N/A'}
                tone="text-err-300"
              />
            </div>
          )}
        </div>

        {/* CPU Time Breakdown (User / System / IOWait / Steal) */}
        <div className="card card-pad flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Répartition temps CPU</h2>
            <Activity size={16} className="text-brand-300" />
          </div>

          <div className="flex justify-center">
            <Ring
              value={cpuPct}
              size={128}
              stroke={11}
              color={cpuPct >= 85 ? '#ef4444' : cpuPct >= 65 ? '#f59e0b' : '#10b981'}
              sublabel="UTILISÉ"
            />
          </div>

          {/* Multi-segment breakdown bar */}
          <div className="space-y-2.5">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-ink-800">
              <div className="bg-brand-500 transition-all duration-500" style={{ width: `${userPct}%` }} title="Utilisateur" />
              <div className="bg-accent-500 transition-all duration-500" style={{ width: `${systemPct}%` }} title="Système" />
              <div className="bg-warn-500 transition-all duration-500" style={{ width: `${iowaitPct}%` }} title="I/O Wait" />
              <div className="bg-err-500 transition-all duration-500" style={{ width: `${stealPct}%` }} title="Steal (VM)" />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <BreakdownItem dot="bg-brand-500" label="Utilisateur" value={`${userPct.toFixed(1)}%`} />
              <BreakdownItem dot="bg-accent-500" label="Noyau / Sys" value={`${systemPct.toFixed(1)}%`} />
              <BreakdownItem dot="bg-warn-500" label="I/O Wait" value={`${iowaitPct.toFixed(1)}%`} />
              <BreakdownItem
                dot="bg-err-500"
                label="Steal (Hôte)"
                value={`${stealPct.toFixed(1)}%`}
                highlight={stealPct >= 5}
              />
            </div>

            <p className="text-[11px] text-ink-500">
              Inactif : <span className="font-mono text-ink-300">{idlePct.toFixed(1)}%</span>
              {stealPct >= 5 && ' · Steal élevé : contention CPU sur l’hyperviseur !'}
            </p>
          </div>
        </div>
      </div>

      {/* Per-Core Detailed Grid */}
      <div className="card card-pad">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers size={16} className="text-brand-300" />
            <h2 className="text-sm font-semibold text-white">Charge détaillée par cœur logique</h2>
          </div>
          <span className="font-mono text-xs text-ink-400">
            {charge.length} cœur(s) · {avgFreq != null ? `Moy. ${avgFreq.toFixed(2)} GHz` : 'Fréquence auto'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {charge.map((c) => {
            const val = Number(c.usage ?? 0);
            const tone = usageTone(val);
            return (
              <div key={c.core} className="rounded-xl border border-ink-700/70 bg-ink-850/60 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-ink-300">{c.core.toUpperCase()}</span>
                  <span className={`font-mono font-semibold ${tone.text}`}>{val.toFixed(1)}%</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-ink-700">
                  <div
                    className={`h-full rounded-full ${tone.bar} transition-all duration-500`}
                    style={{ width: `${Math.min(100, val)}%` }}
                  />
                </div>
                <p className="mt-2 font-mono text-[10px] text-ink-400">
                  {c.freqGHz != null ? `${c.freqGHz.toFixed(2)} GHz` : 'Actif'}
                </p>
              </div>
            );
          })}
          {charge.length === 0 && (
            <p className="col-span-full py-6 text-center text-xs text-ink-400">En attente des métriques CPU…</p>
          )}
        </div>
      </div>

      {/* Bottom Split: Top CPU Processes + Hardware Specifications */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="card overflow-hidden lg:col-span-3">
          <div className="flex items-center justify-between border-b border-ink-700/60 px-4 py-3">
            <div className="flex items-center gap-2">
              <ListTree size={15} className="text-brand-300" />
              <h2 className="text-sm font-semibold text-white">Top processus consommateurs CPU</h2>
            </div>
            {navigate && (
              <button
                type="button"
                onClick={() => navigate('processes')}
                className="text-xs text-brand-300 hover:underline"
              >
                Voir tous les processus →
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-ink-700/60 bg-ink-850/40 text-left uppercase text-ink-400">
                  <th className="px-4 py-2.5">PID</th>
                  <th className="px-4 py-2.5">Processus</th>
                  <th className="px-4 py-2.5">Utilisateur</th>
                  <th className="px-4 py-2.5 text-right">CPU %</th>
                </tr>
              </thead>
              <tbody>
                {topCpuProcesses.map((p) => (
                  <tr key={p.pid} className="table-row-hover border-b border-ink-800/60">
                    <td className="px-4 py-2 font-mono text-ink-400">{p.pid}</td>
                    <td className="max-w-[220px] truncate px-4 py-2 font-mono text-ink-100" title={p.command}>
                      {p.command}
                    </td>
                    <td className="px-4 py-2 text-ink-300">{p.user}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold text-brand-300">
                      {p.cpu.toFixed(1)}%
                    </td>
                  </tr>
                ))}
                {topCpuProcesses.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-ink-400">
                      En attente des processus…
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card card-pad lg:col-span-2 space-y-2.5">
          <div className="flex items-center gap-2 pb-1">
            <Cpu size={16} className="text-brand-300" />
            <h2 className="text-sm font-semibold text-white">Fiche matérielle processeur</h2>
          </div>

          <SpecRow label="Modèle" value={cpu?.name || '—'} />
          <SpecRow label="Fabricant" value={cpu?.vendor || '—'} mono />
          <SpecRow label="Architecture" value={cpu?.arch || '—'} mono />
          <SpecRow
            label="Topologie"
            value={`${cpu?.sockets ?? 1} socket(s) · ${physicalCores} phys. / ${cores} log.`}
          />
          <SpecRow label="Cache L2/L3" value={cpu?.cacheSize || '—'} mono />
          <SpecRow
            label="Fréquence moy. / max"
            value={
              avgFreq != null
                ? `${avgFreq.toFixed(2)} GHz${maxFreq != null ? ` / ${maxFreq.toFixed(2)} GHz` : ''}`
                : '—'
            }
            mono
          />
          <SpecRow label="Governor" value={cpu?.governor || 'Non exposé (VM/conteneur)'} mono />
          <SpecRow label="Virtualisation" value={cpu?.virtualization || '—'} />
          <SpecRow label="Noyau Linux" value={cpu?.kernel || '—'} mono />
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-1.5">
      <p className="text-[10px] uppercase text-ink-500">{label}</p>
      <p className={`font-mono text-xs font-semibold ${tone}`}>{value}</p>
    </div>
  );
}

function BreakdownItem({
  dot,
  label,
  value,
  highlight,
}: {
  dot: string;
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${
        highlight ? 'border-err-500/40 bg-err-500/10' : 'border-ink-700/50 bg-ink-850/40'
      }`}
    >
      <span className="flex items-center gap-1.5 text-ink-300">
        <span className={`h-2 w-2 rounded-full ${dot}`} />
        {label}
      </span>
      <span className={`font-mono font-semibold ${highlight ? 'text-err-300' : 'text-white'}`}>{value}</span>
    </div>
  );
}

function SpecRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2 text-xs">
      <span className="shrink-0 text-ink-400">{label}</span>
      <span className={`truncate text-right text-ink-100 ${mono ? 'font-mono' : ''}`} title={value}>
        {value}
      </span>
    </div>
  );
}
