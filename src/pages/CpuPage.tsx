import { useMemo, useState } from 'react';
import { useT } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import { type Level, usageLevel } from '../lib/format';
import { historyLabel, liveLabels, getRangeOptions, useMetricsHistory, type HistoryRange } from '../lib/history';
import { LEVEL_INK, hue } from '../lib/palette';
import type { Route } from '../lib/router';
import { InteractiveChart } from '../components/Charts';
import { SplitMeter, Swatch, TickMeter } from '../components/Meters';
import { TopProcesses } from '../components/TopProcesses';
import { Band, Facts, Figure, Notice, Segmented, Stats } from '../components/ui';

type ChartMode = 'usage' | 'load';

export function CpuPage({ navigate }: { navigate?: (r: Route) => void }) {
  const t = useT();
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
      ? { label: t('cpu.saturated'), tone: 'crit' as const, useT }
      : loadRatio >= 0.75
        ? { label: t('cpu.busy'), tone: 'warn' as const, useT }
        : { label: t('cpu.smooth'), tone: 'ok' as const, useT };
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
        labels: liveLabels(t, cpuHistory.length),
        series: [{ id: 'cpu', label: t('cpu.cpuLoad'), color: hue('cpu'), values: cpuHistory }],
      };
    }
    const pts = historyData?.points ?? [];
    const labels = pts.map((p) => historyLabel(p.timestamp, range));
    if (chartMode === 'load') {
      return {
        labels,
        unit: '',
        max: undefined,
        series: [{ id: 'load1', label: t('cpu.loadAverage1Min'), color: hue('cpu'), values: pts.map((p) => p.load1) }],
      };
    }
    return {
      ...usage,
      labels,
      series: [{ id: 'cpu', label: t('cpu.cpuLoad'), color: hue('cpu'), values: pts.map((p) => p.cpu) }],
    };
  }, [t, range, chartMode, cpuHistory, historyData]);

  const busiestCore = useMemo(() => {
    if (charge.length === 0) return null;
    return charge.reduce((best, cur) => (cur.usage > best.usage ? cur : best), charge[0]);
  }, [charge]);

  const parts = [
    { id: 'user', label: t('cpu.applications'), value: userPct, className: 'bg-cpu' },
    { id: 'system', label: t('common.kernel'), value: systemPct, className: 'bg-cpu-2' },
    { id: 'iowait', label: t('cpu.diskWaitIOWait'), value: iowaitPct, className: 'bg-cpu-3' },
    {
      id: 'steal',
      label: t('cpu.takenByTheHostSteal'),
      value: stealPct,
      className: stealPct >= 5 ? 'bg-crit' : 'bg-alt',
    },
  ];

  return (
    <>
      <div className="cells grid-cols-2 xl:grid-cols-4">
        <Figure
          ready={cpu != null}
          label={t('cpu.overallLoad')}
          value={`${cpuPct.toFixed(1)}%`}
          tone={usageLevel(cpuPct)}
          sub={
            busiestCore
              ? t('cpu.peakAt', { core: busiestCore.core.toUpperCase(), usage: busiestCore.usage.toFixed(0) })
              : t('common.logicalCore', { count: cores })
          }
        />
        <Figure
          ready={cpu != null}
          label={t('cpu.averageFrequency')}
          value={avgFreq != null ? `${avgFreq.toFixed(2)} GHz` : '—'}
          sub={
            <>
              {maxFreq != null ? `${t('cpu.maxGhz', { maxFreq: maxFreq.toFixed(2) })} ` : ''}
              {cpu?.governor ? `governor ${cpu.governor}` : t('cpu.physicalLogical', { physicalCores, cores })}
            </>
          }
        />
        <Figure
          ready={cpu != null}
          label={t('cpu.loadAverage')}
          value={load[0].toFixed(2)}
          tone={loadStatus.tone}
          sub={t('cpu.n5Min15MinThreshold', {
            label: loadStatus.label,
            load: load[1].toFixed(2),
            load2: load[2].toFixed(2),
            cores,
          })}
        />
        <Figure
          ready={cpu != null}
          label={t('common.temperature')}
          value={temp != null ? `${temp.toFixed(1)}°C` : 'N/A'}
          tone={tempLevel}
          sub={t('cpu.processesThreads', {
            watts: watts != null ? `${watts.toFixed(1)} W · ` : '',
            processes: cpu?.processes ?? 0,
            threads: cpu?.threads ?? 0,
          })}
        />
      </div>

      <div className="cells lg:grid-cols-3">
        <Band
          className="lg:col-span-2"
          title={t('common.history')}
          hint={
            range === 'live'
              ? t('common.liveDragToZoom')
              : t('common.readingsRecorded', { sampleCount: historyData?.stats.sampleCount ?? 0 })
          }
          flush
          actions={
            <>
              {range !== 'live' && (
                <Segmented
                  label={t('common.displayedMetric')}
                  value={chartMode}
                  onChange={setChartMode}
                  options={[
                    { value: 'usage', label: 'CPU %' },
                    { value: 'load', label: 'Load 1 min' },
                  ]}
                />
              )}
              <Segmented label={t('common.period')} value={range} onChange={setRange} options={getRangeOptions()} />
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
                { label: t('common.averageCpu'), value: `${historyData.stats.avgCpu.toFixed(1)}%` },
                {
                  label: t('common.peakCpu'),
                  value: `${historyData.stats.maxCpu.toFixed(1)}%`,
                  tone: usageLevel(historyData.stats.maxCpu),
                },
                {
                  label: t('cpu.peakTemperature'),
                  value: historyData.stats.maxTemp != null ? `${historyData.stats.maxTemp.toFixed(1)}°C` : 'N/A',
                },
              ]}
            />
          )}
        </Band>

        <Band ready={cpu != null} title={t('cpu.whatTheProcessorIsUsed')} hint={t('cpu.breakdownOfCpuTime')}>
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
                  label: <Swatch className="bg-line-strong">{t('cpu.idle')}</Swatch>,
                  value: `${idlePct.toFixed(1)}%`,
                },
              ]}
            />
          </div>
          {stealPct >= 5 && (
            <Notice tone="crit" title={t('cpu.highSteal')} className="mt-5">
              {t('cpu.otherVirtualMachinesAreTaking')}
            </Notice>
          )}
        </Band>
      </div>

      <Band
        ready={charge.length > 0}
        title={t('common.loadPerCore')}
        hint={`${t('common.logicalCore', { count: charge.length })}${avgFreq != null ? t('cpu.ghzOnAverage', { avgFreq: avgFreq.toFixed(2) }) : ''}`}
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
          title={t('common.topProcesses')}
          processes={topCpuProcesses}
          navigate={navigate}
          columns={[
            { label: 'CPU', render: (p) => <span className="font-semibold">{p.cpu.toFixed(1)}%</span> },
          ]}
        />
        <Band ready={cpu != null} title={t('cpu.hardwareDetails')} className="lg:col-span-2">
          <Facts
            rows={[
              { label: t('cpu.model'), value: cpu?.name || '—' },
              { label: t('cpu.vendor'), value: cpu?.vendor || '—' },
              { label: t('common.architecture'), value: cpu?.arch || '—' },
              {
                label: t('cpu.topology'),
                value: t('cpu.topologyValue', { sockets: cpu?.sockets ?? 1, physicalCores, cores }),
              },
              { label: t('cpu.l2L3Cache'), value: cpu?.cacheSize || '—' },
              {
                label: t('cpu.avgMaxFrequency'),
                value:
                  avgFreq != null
                    ? `${avgFreq.toFixed(2)} GHz${maxFreq != null ? ` / ${maxFreq.toFixed(2)} GHz` : ''}`
                    : '—',
              },
              { label: 'Governor', value: cpu?.governor || t('cpu.notExposedVmOrContainer') },
              { label: t('cpu.virtualization'), value: cpu?.virtualization || '—' },
              { label: t('cpu.linuxKernel'), value: cpu?.kernel || '—' },
            ]}
          />
        </Band>
      </div>
    </>
  );
}
