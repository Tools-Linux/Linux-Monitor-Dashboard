import { useMemo, useState } from 'react';
import { useMonitor } from '../lib/MonitorContext';
import { count, type Level, usageLevel } from '../lib/format';
import { historyLabel, liveLabels, RANGE_OPTIONS, useMetricsHistory, type HistoryRange } from '../lib/history';
import { LEVEL_INK, hue } from '../lib/palette';
import type { Route } from '../lib/router';
import { InteractiveChart } from '../components/Charts';
import { SplitMeter, Swatch, TickMeter } from '../components/Meters';
import { TopProcesses } from '../components/TopProcesses';
import { Band, Facts, Figure, Notice, Segmented, Stats } from '../components/ui';

type ChartMode = 'usage' | 'load';

export function CpuPage({ navigate }: { navigate?: (r: Route) => void }) {
  const { cpu, cpuHistory, processes } = useMonitor();

  const [range, setRange] = useState<HistoryRange>('live');
  const [chartMode, setChartMode] = useState<ChartMode>('usage');
  const { data: historyData, loading: loadingHistory } = useMetricsHistory(range);

  const cpuPct = cpu?.usage ?? 0;
  const cores = cpu?.core ?? 0;
  const physicalCores = cpu?.physicalCores || cores;
  const load = cpu?.load ?? [0, 0, 0];
  const charge = useMemo(() => cpu?.charge ?? [], [cpu?.charge]);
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
      ? { label: 'Saturé', tone: 'crit' as const }
      : loadRatio >= 0.75
        ? { label: 'Chargé', tone: 'warn' as const }
        : { label: 'Fluide', tone: 'ok' as const };
  const tempLevel: Level = temp == null || temp < 65 ? 'ok' : temp >= 80 ? 'crit' : 'warn';

  const topCpuProcesses = useMemo(() => {
    const list = processes?.processes ?? [];
    return [...list].sort((a, b) => b.cpu - a.cpu).slice(0, 10);
  }, [processes]);

  const chart = useMemo(() => {
    const usage = { unit: '%', max: 100 as number | undefined };
    if (range === 'live') {
      return {
        ...usage,
        labels: liveLabels(cpuHistory.length),
        series: [{ id: 'cpu', label: 'Charge CPU', color: hue('cpu'), values: cpuHistory }],
      };
    }
    const pts = historyData?.points ?? [];
    const labels = pts.map((p) => historyLabel(p.timestamp, range));
    if (chartMode === 'load') {
      return {
        labels,
        unit: '',
        max: undefined,
        series: [
          { id: 'load1', label: 'Charge moyenne (1 min)', color: hue('cpu'), values: pts.map((p) => p.load1) },
        ],
      };
    }
    return {
      ...usage,
      labels,
      series: [{ id: 'cpu', label: 'Charge CPU', color: hue('cpu'), values: pts.map((p) => p.cpu) }],
    };
  }, [range, chartMode, cpuHistory, historyData]);

  const busiestCore = useMemo(() => {
    if (charge.length === 0) return null;
    return charge.reduce((best, cur) => (cur.usage > best.usage ? cur : best), charge[0]);
  }, [charge]);

  const parts = [
    { id: 'user', label: 'Applications', value: userPct, className: 'bg-cpu' },
    { id: 'system', label: 'Noyau', value: systemPct, className: 'bg-cpu-2' },
    { id: 'iowait', label: 'Attente disque (I/O wait)', value: iowaitPct, className: 'bg-cpu-3' },
    { id: 'steal', label: 'Pris par l’hôte (steal)', value: stealPct, className: stealPct >= 5 ? 'bg-crit' : 'bg-alt' },
  ];

  return (
    <>
      <div className="cells grid-cols-2 xl:grid-cols-4">
        <Figure
          ready={cpu != null}
          label="Charge globale"
          value={`${cpuPct.toFixed(1)}%`}
          tone={usageLevel(cpuPct)}
          sub={
            busiestCore
              ? `Pic : ${busiestCore.core.toUpperCase()} à ${busiestCore.usage.toFixed(0)}%`
              : count(cores, 'cœur logique', 'cœurs logiques')
          }
        />
        <Figure
          ready={cpu != null}
          label="Fréquence moyenne"
          value={avgFreq != null ? `${avgFreq.toFixed(2)} GHz` : '—'}
          sub={
            <>
              {maxFreq != null ? `Max ${maxFreq.toFixed(2)} GHz · ` : ''}
              {cpu?.governor ? `governor ${cpu.governor}` : `${physicalCores} physiques, ${cores} logiques`}
            </>
          }
        />
        <Figure
          ready={cpu != null}
          label="Charge moyenne"
          value={load[0].toFixed(2)}
          tone={loadStatus.tone}
          sub={`${loadStatus.label} · 5 min ${load[1].toFixed(2)} · 15 min ${load[2].toFixed(2)} · seuil ${cores}`}
        />
        <Figure
          ready={cpu != null}
          label="Température"
          value={temp != null ? `${temp.toFixed(1)}°C` : 'N/A'}
          tone={tempLevel}
          sub={`${watts != null ? `${watts.toFixed(1)} W · ` : ''}${cpu?.processes ?? 0} processus, ${cpu?.threads ?? 0} threads`}
        />
      </div>

      <div className="cells lg:grid-cols-3">
        <Band
          className="lg:col-span-2"
          title="Historique"
          hint={
            range === 'live'
              ? 'En direct. Glissez pour zoomer.'
              : `${historyData?.stats.sampleCount ?? 0} relevés enregistrés`
          }
          flush
          actions={
            <>
              {range !== 'live' && (
                <Segmented
                  label="Mesure affichée"
                  value={chartMode}
                  onChange={setChartMode}
                  options={[
                    { value: 'usage', label: 'CPU %' },
                    { value: 'load', label: 'Load 1 min' },
                  ]}
                />
              )}
              <Segmented label="Période" value={range} onChange={setRange} options={RANGE_OPTIONS} />
            </>
          }
        >
          <InteractiveChart
            key={`${range}-${chartMode}`}
            labels={chart.labels}
            series={chart.series}
            max={chart.max}
            unit={chart.unit}
            height={280}
            bleed
            loading={loadingHistory}
          />
          {range !== 'live' && historyData && historyData.stats.sampleCount > 0 && (
            <Stats
              className="gutter mt-5"
              items={[
                { label: 'CPU moyen', value: `${historyData.stats.avgCpu.toFixed(1)}%` },
                {
                  label: 'Pic CPU',
                  value: `${historyData.stats.maxCpu.toFixed(1)}%`,
                  tone: usageLevel(historyData.stats.maxCpu),
                },
                {
                  label: 'Pic de température',
                  value: historyData.stats.maxTemp != null ? `${historyData.stats.maxTemp.toFixed(1)}°C` : 'N/A',
                },
              ]}
            />
          )}
        </Band>

        <Band ready={cpu != null} title="À quoi sert le processeur" hint="Répartition du temps CPU">
          <SplitMeter
            className="h-14"
            total={100}
            parts={parts}
            label={parts.map((p) => `${p.label} ${p.value.toFixed(1)}%`).join(', ')}
          />
          <div className="mt-5">
            <Facts
              rows={[
                ...parts.map((p) => ({
                  label: <Swatch className={p.className}>{p.label}</Swatch>,
                  value: (
                    <span className={p.id === 'steal' && stealPct >= 5 ? 'text-crit-ink' : ''}>
                      {p.value.toFixed(1)}%
                    </span>
                  ),
                })),
                {
                  label: <Swatch className="bg-line-strong">Inactif</Swatch>,
                  value: `${idlePct.toFixed(1)}%`,
                },
              ]}
            />
          </div>
          {stealPct >= 5 && (
            <Notice tone="crit" title="Steal élevé" className="mt-5">
              D&apos;autres machines virtuelles prennent du temps CPU sur l&apos;hyperviseur.
            </Notice>
          )}
        </Band>
      </div>

      <Band
        ready={charge.length > 0}
        title="Charge par cœur"
        hint={`${count(charge.length, 'cœur logique', 'cœurs logiques')}${avgFreq != null ? `, ${avgFreq.toFixed(2)} GHz en moyenne` : ''}`}
      >
        <ol className="grid gap-x-10 gap-y-3 sm:grid-cols-2 2xl:grid-cols-4">
          {charge.map((c, i) => {
            const value = Number(c.usage ?? 0);
            return (
              <li key={c.core} className="flex items-center gap-3" title={c.core.toUpperCase()}>
                <span className="w-5 shrink-0 text-right text-sm text-fg-3">{i}</span>
                <TickMeter value={value} hue="cpu" className="h-3.5" />
                <span className={`w-12 shrink-0 text-right font-semibold ${LEVEL_INK[usageLevel(value)]}`}>
                  {value.toFixed(1)}%
                </span>
                <span className="w-16 shrink-0 text-right text-sm text-fg-2">
                  {c.freqGHz != null ? `${c.freqGHz.toFixed(2)} GHz` : 'actif'}
                </span>
              </li>
            );
          })}
        </ol>
      </Band>

      <div className="cells lg:grid-cols-5">
        <TopProcesses
          className="lg:col-span-3"
          title="Processus les plus gourmands"
          processes={topCpuProcesses}
          navigate={navigate}
          columns={[
            { label: 'CPU', render: (p) => <span className="font-semibold">{p.cpu.toFixed(1)}%</span> },
          ]}
        />
        <Band ready={cpu != null} title="Fiche matérielle" className="lg:col-span-2">
          <Facts
            rows={[
              { label: 'Modèle', value: cpu?.name || '—' },
              { label: 'Fabricant', value: cpu?.vendor || '—' },
              { label: 'Architecture', value: cpu?.arch || '—' },
              {
                label: 'Topologie',
                value: `${cpu?.sockets ?? 1} socket · ${physicalCores} physiques, ${cores} logiques`,
              },
              { label: 'Cache L2/L3', value: cpu?.cacheSize || '—' },
              {
                label: 'Fréquence moy. / max',
                value:
                  avgFreq != null
                    ? `${avgFreq.toFixed(2)} GHz${maxFreq != null ? ` / ${maxFreq.toFixed(2)} GHz` : ''}`
                    : '—',
              },
              { label: 'Governor', value: cpu?.governor || 'Non exposé (VM ou conteneur)' },
              { label: 'Virtualisation', value: cpu?.virtualization || '—' },
              { label: 'Noyau Linux', value: cpu?.kernel || '—' },
            ]}
          />
        </Band>
      </div>
    </>
  );
}
