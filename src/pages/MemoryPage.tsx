import { useMemo, useState } from 'react';
import { useT } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import { usageLevel } from '../lib/format';
import { historyLabel, liveLabels, getRangeOptions, useMetricsHistory, type HistoryRange } from '../lib/history';
import { hue } from '../lib/palette';
import type { Route } from '../lib/router';
import { InteractiveChart } from '../components/Charts';
import { SplitMeter, Swatch, TickMeter } from '../components/Meters';
import { TopProcesses } from '../components/TopProcesses';
import { Band, Facts, Figure, Segmented, Stats } from '../components/ui';

function fmtMemMB(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(0)} MB`;
}

const gb = (value: number) => `${value.toFixed(2)} GB`;

export function MemoryPage({ navigate }: { navigate?: (r: Route) => void }) {
  const t = useT();
  const { memory, memHistory, processes } = useMonitor();

  const [range, setRange] = useState<HistoryRange>('live');
  const { data: historyData, loading: loadingHistory } = useMetricsHistory(range);

  const totalGb = memory?.totalGb ?? 0;
  const usedGb = memory?.usedGb ?? 0;
  const freeGb = memory?.freeGb ?? 0;
  const cachedGb = memory?.cachedGb ?? 0;
  const buffersGb = memory?.buffersGb ?? 0;
  const pageCacheGb = memory?.pageCacheGb ?? 0;
  const memFreeRawGb = memory?.memFreeRawGb ?? 0;
  const usagePct = memory?.usage ?? 0;

  const swapTotalGb = memory?.swapTotalGb ?? 0;
  const swapUsedGb = memory?.swapUsedGb ?? 0;
  const swapFreeGb = memory?.swapFreeGb ?? Math.max(0, swapTotalGb - swapUsedGb);
  const swapUsage = memory?.swapUsage ?? 0;

  const topMemProcesses = useMemo(() => {
    const list = processes?.processes ?? [];
    return [...list].sort((a, b) => b.memMB - a.memMB).slice(0, 10);
  }, [processes]);

  const chart = useMemo(() => {
    if (range === 'live') return { labels: liveLabels(t, memHistory.length), values: memHistory };
    const pts = historyData?.points ?? [];
    return { labels: pts.map((p) => historyLabel(p.timestamp, range)), values: pts.map((p) => p.mem) };
  }, [t, range, memHistory, historyData]);

  return (
    <>
      <div className="cells grid-cols-2 xl:grid-cols-4">
        <Figure
          ready={memory != null}
          label={t('memory.ramUsed')}
          value={gb(usedGb)}
          tone={usageLevel(usagePct)}
          sub={t('memory.of', { usagePct: usagePct.toFixed(1), gb: gb(totalGb) })}
        />
        <Figure
          ready={memory != null}
          label={t('memory.ramAvailable')}
          value={gb(freeGb)}
          sub={t('memory.includingTrulyFreeTheRest', { gb: gb(memFreeRawGb) })}
        />
        <Figure
          ready={memory != null}
          label={t('memory.cacheAndBuffers')}
          value={gb(cachedGb)}
          sub={t('memory.cacheBuffers', { gb: gb(pageCacheGb), gb2: gb(buffersGb) })}
        />
        <Figure
          ready={memory != null}
          label="Swap"
          value={swapTotalGb > 0 ? `${swapUsage.toFixed(1)}%` : t('common.disabled')}
          tone={usageLevel(swapUsage)}
          sub={`${swapTotalGb > 0 ? t('memory.of2', { swapUsedGb: swapUsedGb.toFixed(2), gb: gb(swapTotalGb) }) : t('memory.n0GbConfigured')}${
            memory?.swappiness != null ? ` · swappiness ${memory.swappiness}` : ''
          }`}
        />
      </div>

      <Band
        ready={memory != null}
        title={t('memory.memoryBreakdown')}
        hint={t('memory.ofPhysicalMemory', { gb: gb(totalGb) })}
      >
        <SplitMeter
          className="h-16"
          total={totalGb}
          parts={[
            {
              id: 'used',
              label: t('memory.applicationsAndSystem', { gb: gb(usedGb) }),
              value: usedGb,
              className: 'bg-mem',
            },
            {
              id: 'cache',
              label: t('memory.cacheAndBuffers2', { gb: gb(cachedGb) }),
              value: cachedGb,
              className: 'bg-mem-2',
            },
          ]}
          label={t('memory.applicationsAndSystemCacheAnd', {
            gb: gb(usedGb),
            gb2: gb(cachedGb),
            gb3: gb(memFreeRawGb),
          })}
        />
        <dl className="mt-5 flex flex-wrap gap-x-12 gap-y-4">
          {[
            { swatch: 'bg-mem', label: t('memory.applicationsAndSystem2'), value: gb(usedGb) },
            { swatch: 'bg-mem-2', label: t('memory.cacheAndBuffersReclaimable'), value: gb(cachedGb) },
            { swatch: 'bg-line-strong', label: t('memory.free'), value: gb(memFreeRawGb) },
          ].map((item) => (
            <div key={item.label}>
              <dt className="text-sm text-fg-2">
                <Swatch className={item.swatch}>{item.label}</Swatch>
              </dt>
              <dd className="figure mt-1 text-xl">{item.value}</dd>
            </div>
          ))}
        </dl>
      </Band>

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
            <Segmented label={t('common.period')} value={range} onChange={setRange} options={getRangeOptions()} />
          }
        >
          <InteractiveChart
            key={range}
            labels={chart.labels}
            series={[{ id: 'mem', label: t('common.ram'), color: hue('mem'), values: chart.values }]}
            max={100}
            unit="%"
            height={280}
            bleed
            loading={loadingHistory}
          />
          {range !== 'live' && historyData && historyData.stats.sampleCount > 0 && (
            <Stats
              className="gutter mt-5"
              items={[
                { label: t('common.averageRam'), value: `${historyData.stats.avgMem.toFixed(1)}%` },
                {
                  label: t('common.peakRam'),
                  value: `${historyData.stats.maxMem.toFixed(1)}%`,
                  tone: usageLevel(historyData.stats.maxMem),
                },
              ]}
            />
          )}
        </Band>

        <Band ready={memory != null} title={t('memory.ramAndSwap')}>
          <div className="space-y-6">
            <div>
              <p className="mb-2 flex items-baseline justify-between">
                <span className="text-fg-2">RAM</span>
                <span className="figure text-xl">{usagePct.toFixed(1)}%</span>
              </p>
              <TickMeter value={usagePct} hue="mem" className="h-8" label={t('memory.ramUsed')} />
            </div>
            <div>
              <p className="mb-2 flex items-baseline justify-between">
                <span className="text-fg-2">Swap</span>
                <span className="figure text-xl">
                  {swapTotalGb > 0 ? `${swapUsage.toFixed(1)}%` : t('common.disabled')}
                </span>
              </p>
              <TickMeter value={swapUsage} hue="mem" className="h-8" label={t('memory.swapUsed')} />
            </div>
            <Facts
              rows={[
                { label: t('memory.swapUsed'), value: gb(swapUsedGb) },
                { label: t('memory.swapFree'), value: gb(swapFreeGb) },
              ]}
            />
          </div>
        </Band>
      </div>

      <div className="cells lg:grid-cols-5">
        <TopProcesses
          className="lg:col-span-3"
          title={t('common.topProcesses')}
          processes={topMemProcesses}
          navigate={navigate}
          columns={[
            { label: t('common.memory'), render: (p) => <span className="font-semibold">{fmtMemMB(p.memMB)}</span> },
            {
              label: t('memory.share'),
              render: (p) => (
                <span className="text-fg-2">
                  {(memory?.totalMb ? (p.memMB / memory.totalMb) * 100 : 0).toFixed(1)}%
                </span>
              ),
            },
          ]}
        />
        <Band
          ready={memory != null}
          title={t('memory.kernelDetails')}
          hint={<code className="font-mono text-xs">/proc/meminfo</code>}
          className="lg:col-span-2"
        >
          <Facts
            rows={[
              { label: t('memory.pageCache'), value: gb(pageCacheGb) },
              { label: t('memory.diskBuffers'), value: gb(buffersGb) },
              { label: t('memory.kernelSlab'), value: gb(memory?.slabGb ?? 0) },
              { label: t('memory.sharedMemoryShmem'), value: gb(memory?.shmemGb ?? 0) },
              { label: t('memory.pendingWritesDirty'), value: `${((memory?.dirtyGb ?? 0) * 1024).toFixed(1)} MB` },
              {
                label: t('memory.activeInactive'),
                value: `${(memory?.activeGb ?? 0).toFixed(2)} / ${gb(memory?.inactiveGb ?? 0)}`,
              },
              { label: 'vm.swappiness', value: memory?.swappiness != null ? String(memory.swappiness) : '—' },
              {
                label: t('memory.hugepagesFreeTotal'),
                value: `${memory?.hugePagesFree ?? 0} / ${memory?.hugePagesTotal ?? 0}`,
              },
            ]}
          />
        </Band>
      </div>
    </>
  );
}
