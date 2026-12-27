import { useMemo, useState } from 'react';
import { useMonitor } from '../lib/MonitorContext';
import { usageLevel } from '../lib/format';
import { historyLabel, liveLabels, RANGE_OPTIONS, useMetricsHistory, type HistoryRange } from '../lib/history';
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
    if (range === 'live') return { labels: liveLabels(memHistory.length), values: memHistory };
    const pts = historyData?.points ?? [];
    return { labels: pts.map((p) => historyLabel(p.timestamp, range)), values: pts.map((p) => p.mem) };
  }, [range, memHistory, historyData]);

  return (
    <>
      <div className="cells grid-cols-2 xl:grid-cols-4">
        <Figure
          ready={memory != null}
          label="RAM utilisée"
          value={gb(usedGb)}
          tone={usageLevel(usagePct)}
          sub={`${usagePct.toFixed(1)}% de ${gb(totalGb)}`}
        />
        <Figure
          ready={memory != null}
          label="RAM disponible"
          value={gb(freeGb)}
          sub={`Dont ${gb(memFreeRawGb)} vraiment libres, le reste est du cache libérable`}
        />
        <Figure
          ready={memory != null}
          label="Cache et buffers"
          value={gb(cachedGb)}
          sub={`Cache ${gb(pageCacheGb)} · buffers ${gb(buffersGb)}`}
        />
        <Figure
          ready={memory != null}
          label="Swap"
          value={swapTotalGb > 0 ? `${swapUsage.toFixed(1)}%` : 'Désactivé'}
          tone={usageLevel(swapUsage)}
          sub={`${swapTotalGb > 0 ? `${swapUsedGb.toFixed(2)} sur ${gb(swapTotalGb)}` : '0 GB configuré'}${
            memory?.swappiness != null ? ` · swappiness ${memory.swappiness}` : ''
          }`}
        />
      </div>

      <Band ready={memory != null} title="Répartition de la mémoire" hint={`${gb(totalGb)} de mémoire physique`}>
        <SplitMeter
          className="h-16"
          total={totalGb}
          parts={[
            { id: 'used', label: `Applications et système : ${gb(usedGb)}`, value: usedGb, className: 'bg-mem' },
            { id: 'cache', label: `Cache et buffers : ${gb(cachedGb)}`, value: cachedGb, className: 'bg-mem-2' },
          ]}
          label={`Applications et système ${gb(usedGb)}, cache et buffers ${gb(cachedGb)}, libre ${gb(memFreeRawGb)}`}
        />
        <dl className="mt-5 flex flex-wrap gap-x-12 gap-y-4">
          {[
            { swatch: 'bg-mem', label: 'Applications et système', value: gb(usedGb) },
            { swatch: 'bg-mem-2', label: 'Cache et buffers (libérable)', value: gb(cachedGb) },
            { swatch: 'bg-line-strong', label: 'Libre', value: gb(memFreeRawGb) },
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
          title="Historique"
          hint={
            range === 'live'
              ? 'En direct. Glissez pour zoomer.'
              : `${historyData?.stats.sampleCount ?? 0} relevés enregistrés`
          }
          flush
          actions={<Segmented label="Période" value={range} onChange={setRange} options={RANGE_OPTIONS} />}
        >
          <InteractiveChart
            key={range}
            labels={chart.labels}
            series={[{ id: 'mem', label: 'Mémoire RAM', color: hue('mem'), values: chart.values }]}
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
                { label: 'RAM moyenne', value: `${historyData.stats.avgMem.toFixed(1)}%` },
                {
                  label: 'Pic RAM',
                  value: `${historyData.stats.maxMem.toFixed(1)}%`,
                  tone: usageLevel(historyData.stats.maxMem),
                },
              ]}
            />
          )}
        </Band>

        <Band ready={memory != null} title="RAM et swap">
          <div className="space-y-6">
            <div>
              <p className="mb-2 flex items-baseline justify-between">
                <span className="text-fg-2">RAM</span>
                <span className="figure text-xl">{usagePct.toFixed(1)}%</span>
              </p>
              <TickMeter value={usagePct} hue="mem" className="h-8" label="RAM utilisée" />
            </div>
            <div>
              <p className="mb-2 flex items-baseline justify-between">
                <span className="text-fg-2">Swap</span>
                <span className="figure text-xl">{swapTotalGb > 0 ? `${swapUsage.toFixed(1)}%` : 'Désactivé'}</span>
              </p>
              <TickMeter value={swapUsage} hue="mem" className="h-8" label="Swap utilisé" />
            </div>
            <Facts
              rows={[
                { label: 'Swap utilisé', value: gb(swapUsedGb) },
                { label: 'Swap libre', value: gb(swapFreeGb) },
              ]}
            />
          </div>
        </Band>
      </div>

      <div className="cells lg:grid-cols-5">
        <TopProcesses
          className="lg:col-span-3"
          title="Processus les plus gourmands"
          processes={topMemProcesses}
          navigate={navigate}
          columns={[
            { label: 'Mémoire', render: (p) => <span className="font-semibold">{fmtMemMB(p.memMB)}</span> },
            {
              label: 'Part',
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
          title="Détails du noyau"
          hint={<code className="font-mono text-xs">/proc/meminfo</code>}
          className="lg:col-span-2"
        >
          <Facts
            rows={[
              { label: 'Page cache', value: gb(pageCacheGb) },
              { label: 'Buffers disque', value: gb(buffersGb) },
              { label: 'Slab noyau', value: gb(memory?.slabGb ?? 0) },
              { label: 'Mémoire partagée (shmem)', value: gb(memory?.shmemGb ?? 0) },
              { label: 'Écriture en attente (dirty)', value: `${((memory?.dirtyGb ?? 0) * 1024).toFixed(1)} MB` },
              {
                label: 'Active / inactive',
                value: `${(memory?.activeGb ?? 0).toFixed(2)} / ${gb(memory?.inactiveGb ?? 0)}`,
              },
              { label: 'vm.swappiness', value: memory?.swappiness != null ? String(memory.swappiness) : '—' },
              {
                label: 'HugePages (libres / total)',
                value: `${memory?.hugePagesFree ?? 0} / ${memory?.hugePagesTotal ?? 0}`,
              },
            ]}
          />
        </Band>
      </div>
    </>
  );
}
