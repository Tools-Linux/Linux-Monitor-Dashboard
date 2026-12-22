import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Database,
  Layers,
  ListTree,
  Loader2,
  MemoryStick,
  Server,
  Sliders,
} from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import { getMetricsHistory, type MetricHistoryResponse } from '../lib/apiService';
import { InteractiveChart, Ring } from '../components/Charts';
import { usageTone } from '../lib/format';
import type { Route } from '../lib/router';

type HistoryRange = 'live' | '1h' | '24h' | '7d' | '30d';

function formatTick(iso: string, range: HistoryRange): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (range === '7d' || range === '30d') {
    return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function fmtMemMB(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(0)} MB`;
}

export function MemoryPage({ navigate }: { navigate?: (r: Route) => void }) {
  const { memory, memHistory, processes } = useMonitor();

  const [range, setRange] = useState<HistoryRange>('live');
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

  const totalGb = memory?.totalGb ?? 0;
  const usedGb = memory?.usedGb ?? 0;
  const freeGb = memory?.freeGb ?? 0;
  const cachedGb = memory?.cachedGb ?? 0;
  const buffersGb = memory?.buffersGb ?? 0;
  const pageCacheGb = memory?.pageCacheGb ?? 0;
  const slabGb = memory?.slabGb ?? 0;
  const shmemGb = memory?.shmemGb ?? 0;
  const dirtyGb = memory?.dirtyGb ?? 0;
  const activeGb = memory?.activeGb ?? 0;
  const inactiveGb = memory?.inactiveGb ?? 0;
  const memFreeRawGb = memory?.memFreeRawGb ?? 0;
  const usagePct = memory?.usage ?? 0;

  const swapTotalGb = memory?.swapTotalGb ?? 0;
  const swapUsedGb = memory?.swapUsedGb ?? 0;
  const swapFreeGb = memory?.swapFreeGb ?? Math.max(0, swapTotalGb - swapUsedGb);
  const swapUsage = memory?.swapUsage ?? 0;

  // Proportions for multi-segment stacked bar
  const usedBarPct = totalGb > 0 ? Math.min(100, (usedGb / totalGb) * 100) : 0;
  const cacheBarPct = totalGb > 0 ? Math.min(Math.max(0, 100 - usedBarPct), (cachedGb / totalGb) * 100) : 0;
  const freeRawBarPct = Math.max(0, 100 - usedBarPct - cacheBarPct);

  const topMemProcesses = useMemo(() => {
    const list = processes?.processes ?? [];
    return [...list].sort((a, b) => b.memMB - a.memMB).slice(0, 10);
  }, [processes]);

  const chartConfig = useMemo(() => {
    if (range === 'live') {
      const labels = memHistory.map((_, i) => {
        const secsAgo = (memHistory.length - 1 - i) * 2;
        return secsAgo === 0 ? 'Maintenant' : `-${secsAgo}s`;
      });
      return {
        labels,
        values: memHistory,
      };
    }

    const pts = historyData?.points ?? [];
    return {
      labels: pts.map((p) => formatTick(p.timestamp, range)),
      values: pts.map((p) => p.mem),
    };
  }, [range, memHistory, historyData]);

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card card-pad">
          <div className="flex items-center justify-between text-xs uppercase text-ink-400">
            <span>RAM utilisée</span>
            <MemoryStick size={16} className="text-accent-400" />
          </div>
          <p className={`mt-2 font-mono text-2xl font-semibold ${usageTone(usagePct).text}`}>
            {usedGb.toFixed(2)} GB
          </p>
          <p className="mt-1 text-xs text-ink-400">
            {usagePct.toFixed(1)}% de {totalGb.toFixed(2)} GB
          </p>
        </div>

        <div className="card card-pad">
          <div className="flex items-center justify-between text-xs uppercase text-ink-400">
            <span>RAM disponible</span>
            <Server size={16} className="text-brand-300" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-brand-300">{freeGb.toFixed(2)} GB</p>
          <p className="mt-1 text-xs text-ink-400">
            Libre brut : {memFreeRawGb.toFixed(2)} GB (+ cache libérable)
          </p>
        </div>

        <div className="card card-pad">
          <div className="flex items-center justify-between text-xs uppercase text-ink-400">
            <span>Cache & Buffers</span>
            <Database size={16} className="text-accent-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-white">{cachedGb.toFixed(2)} GB</p>
          <p className="mt-1 text-xs text-ink-400">
            Cache {pageCacheGb.toFixed(2)} GB · Buffers {buffersGb.toFixed(2)} GB
          </p>
        </div>

        <div className="card card-pad">
          <div className="flex items-center justify-between text-xs uppercase text-ink-400">
            <span>Mémoire Swap</span>
            <Layers size={16} className="text-warn-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-warn-300">
            {swapTotalGb > 0 ? `${swapUsage.toFixed(1)}%` : 'Désactivé'}
          </p>
          <p className="mt-1 text-xs text-ink-400">
            {swapTotalGb > 0
              ? `${swapUsedGb.toFixed(2)} / ${swapTotalGb.toFixed(2)} GB`
              : '0 GB configuré'}
            {memory?.swappiness != null ? ` · swappiness=${memory.swappiness}` : ''}
          </p>
        </div>
      </div>

      {/* Stacked visual RAM allocation bar */}
      <div className="card card-pad space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Répartition visuelle de la mémoire physique</h2>
          <span className="font-mono text-xs text-ink-400">Total : {totalGb.toFixed(2)} GB</span>
        </div>

        <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-ink-800">
          <div
            className="bg-accent-500 transition-all duration-500"
            style={{ width: `${usedBarPct}%` }}
            title={`Utilisée : ${usedGb.toFixed(2)} GB`}
          />
          <div
            className="bg-brand-500/70 transition-all duration-500"
            style={{ width: `${cacheBarPct}%` }}
            title={`Cache & Buffers : ${cachedGb.toFixed(2)} GB`}
          />
          <div
            className="bg-ink-700/70 transition-all duration-500"
            style={{ width: `${freeRawBarPct}%` }}
            title={`Libre brut : ${memFreeRawGb.toFixed(2)} GB`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-ink-300">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-accent-500" />
            Applications & Système : <strong className="font-mono text-white">{usedGb.toFixed(2)} GB</strong>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-brand-500/70" />
            Cache & Buffers (libérable) : <strong className="font-mono text-white">{cachedGb.toFixed(2)} GB</strong>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-ink-600" />
            Libre brut : <strong className="font-mono text-white">{memFreeRawGb.toFixed(2)} GB</strong>
          </span>
        </div>
      </div>

      {/* Interactive Chart + Rings */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Historique Mémoire RAM</h2>
              <p className="text-xs text-ink-400">
                {range === 'live'
                  ? 'Flux WebSocket temps réel · survolez ou glissez pour zoomer'
                  : `Historique SQLite (${historyData?.stats.sampleCount ?? 0} relevés)`}
              </p>
            </div>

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

          {loadingHistory && range !== 'live' ? (
            <div className="flex h-[184px] items-center justify-center gap-2 text-xs text-ink-400">
              <Loader2 size={15} className="animate-spin text-accent-400" /> Chargement de l&apos;historique…
            </div>
          ) : (
            <InteractiveChart
              key={range}
              labels={chartConfig.labels}
              series={[{ id: 'mem', label: 'Mémoire RAM', color: '#0ea5e9', values: chartConfig.values }]}
              max={100}
              unit="%"
              height={184}
            />
          )}

          {range !== 'live' && historyData && historyData.stats.sampleCount > 0 && (
            <div className="grid grid-cols-2 gap-2 border-t border-ink-800 pt-3">
              <MiniStat label="Moyenne RAM" value={`${historyData.stats.avgMem.toFixed(1)}%`} tone="text-accent-400" />
              <MiniStat label="Pic RAM" value={`${historyData.stats.maxMem.toFixed(1)}%`} tone="text-warn-300" />
            </div>
          )}
        </div>

        <div className="card card-pad flex flex-col items-center justify-between gap-4">
          <h2 className="w-full text-sm font-semibold text-white">Jauges RAM & Swap</h2>
          <Ring
            value={usagePct}
            size={130}
            stroke={11}
            color={usagePct >= 90 ? '#ef4444' : usagePct >= 75 ? '#f59e0b' : '#0ea5e9'}
            sublabel="RAM"
          />
          <div className="grid w-full grid-cols-2 gap-2 text-center text-xs">
            <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 p-2.5">
              <p className="text-[10px] uppercase text-ink-500">Swap utilisé</p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-warn-300">
                {swapTotalGb > 0 ? `${swapUsedGb.toFixed(2)} GB` : '0 GB'}
              </p>
            </div>
            <div className="rounded-xl border border-ink-700/50 bg-ink-850/40 p-2.5">
              <p className="text-[10px] uppercase text-ink-500">Swap libre</p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-brand-300">
                {swapFreeGb.toFixed(2)} GB
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Split: Top RAM Processes + Kernel /proc/meminfo Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="card overflow-hidden lg:col-span-3">
          <div className="flex items-center justify-between border-b border-ink-700/60 px-4 py-3">
            <div className="flex items-center gap-2">
              <ListTree size={15} className="text-accent-400" />
              <h2 className="text-sm font-semibold text-white">Top processus consommateurs RAM</h2>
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
                  <th className="px-4 py-2.5 text-right">Mémoire</th>
                  <th className="px-4 py-2.5 text-right">Part</th>
                </tr>
              </thead>
              <tbody>
                {topMemProcesses.map((p) => {
                  const share = memory?.totalMb ? (p.memMB / memory.totalMb) * 100 : 0;
                  return (
                    <tr key={p.pid} className="table-row-hover border-b border-ink-800/60">
                      <td className="px-4 py-2 font-mono text-ink-400">{p.pid}</td>
                      <td className="max-w-[200px] truncate px-4 py-2 font-mono text-ink-100" title={p.command}>
                        {p.command}
                      </td>
                      <td className="px-4 py-2 text-ink-300">{p.user}</td>
                      <td className="px-4 py-2 text-right font-mono font-semibold text-accent-400">
                        {fmtMemMB(p.memMB)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-ink-400">{share.toFixed(1)}%</td>
                    </tr>
                  );
                })}
                {topMemProcesses.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-ink-400">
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
            <Sliders size={15} className="text-accent-400" />
            <h2 className="text-sm font-semibold text-white">Détails noyau (/proc/meminfo)</h2>
          </div>

          <DetailRow label="Page Cache" value={`${pageCacheGb.toFixed(2)} GB`} />
          <DetailRow label="Buffers disque" value={`${buffersGb.toFixed(2)} GB`} />
          <DetailRow label="Slab noyau" value={`${slabGb.toFixed(2)} GB`} />
          <DetailRow label="Mémoire partagée (Shmem)" value={`${shmemGb.toFixed(2)} GB`} />
          <DetailRow label="Pages Dirty (écriture en attente)" value={`${(dirtyGb * 1024).toFixed(1)} MB`} />
          <DetailRow label="Active / Inactive" value={`${activeGb.toFixed(2)} / ${inactiveGb.toFixed(2)} GB`} />
          <DetailRow
            label="vm.swappiness"
            value={memory?.swappiness != null ? String(memory.swappiness) : '—'}
          />
          <DetailRow
            label="HugePages (libres / total)"
            value={`${memory?.hugePagesFree ?? 0} / ${memory?.hugePagesTotal ?? 0}`}
          />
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

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2 text-xs">
      <span className="text-ink-400">{label}</span>
      <span className="font-mono text-ink-100">{value}</span>
    </div>
  );
}
