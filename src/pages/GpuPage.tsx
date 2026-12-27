import { useCallback, useEffect, useState } from 'react';
import { Activity, CircuitBoard, Cpu, Gauge, RefreshCw, Thermometer, Zap } from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import { getGpuSnapshot, type GpuSnapshot } from '../lib/apiService';

function formatMetric(value: number | null | undefined, suffix: string, digits = 1) {
  return value == null ? 'Non disponible' : `${value.toFixed(digits)} ${suffix}`;
}

export function GpuPage() {
  const { gpu: initialGpu } = useMonitor();
  const [liveGpu, setLiveGpu] = useState<GpuSnapshot | null>(initialGpu);
  const [refreshing, setRefreshing] = useState(false);

  const refreshGpu = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const snap = await getGpuSnapshot();
      setLiveGpu(snap);
    } catch {
      // ignore transient error
    } finally {
      if (manual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refreshGpu(false);
    const id = window.setInterval(() => void refreshGpu(false), 3000);
    return () => window.clearInterval(id);
  }, [refreshGpu]);

  const gpu = liveGpu ?? initialGpu;

  if (!gpu?.available || gpu.gpus.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-3 px-6 py-16 text-center">
        <CircuitBoard size={28} className="text-ink-500" />
        <p className="text-sm font-medium text-ink-200">Aucune carte graphique matérielle détectée</p>
        <p className="max-w-md text-xs text-ink-400">
          Les adaptateurs d&apos;affichage virtuels (QEMU, VirtIO, VMware, BMC) sont automatiquement ignorés.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-400">
          {gpu.gpus.length} carte(s) graphique(s) matérielle(s) détectée(s) · actualisation auto toutes les 3 s
        </p>
        <button
          type="button"
          onClick={() => void refreshGpu(true)}
          disabled={refreshing}
          className="btn btn-ghost border border-ink-700 py-1.5 text-xs"
        >
          <RefreshCw size={13} className={refreshing ? 'animate-spin text-brand-300' : ''} />
          Actualiser
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {gpu.gpus.map((device, index) => {
          const memoryPercent =
            device.memoryUsedMb != null && device.memoryTotalMb != null && device.memoryTotalMb > 0
              ? Math.min(100, (device.memoryUsedMb / device.memoryTotalMb) * 100)
              : null;

          const hasTelemetry =
            device.usage != null ||
            device.tempC != null ||
            device.memoryTotalMb != null ||
            device.powerWatts != null;

          return (
            <section className="card card-pad space-y-5" key={device.pciAddress ?? device.deviceId ?? `${device.name}-${index}`}>
              <header className="flex items-start gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-500/10 text-accent-400 ring-1 ring-inset ring-accent-500/30">
                  <CircuitBoard size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="break-words text-sm font-semibold text-white">{device.name}</h2>
                  <p className="mt-1 font-mono text-xs text-ink-400">
                    {device.vendor ?? 'GPU'}
                    {device.driver ? ` · ${device.driver}` : ''}
                    {device.pciAddress ? ` · PCI ${device.pciAddress}` : ''}
                  </p>
                </div>
                <span className="chip shrink-0 bg-brand-500/10 text-brand-300 ring-1 ring-inset ring-brand-500/30">
                  Détectée
                </span>
              </header>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-ink-700/60 bg-ink-850/60 p-3">
                  <div className="flex items-center gap-2 text-xs text-ink-400">
                    <Gauge size={14} /> Charge
                  </div>
                  <p className="mt-2 font-mono text-lg font-semibold text-white">
                    {formatMetric(device.usage, '%')}
                  </p>
                </div>
                <div className="rounded-xl border border-ink-700/60 bg-ink-850/60 p-3">
                  <div className="flex items-center gap-2 text-xs text-ink-400">
                    <Thermometer size={14} /> Température
                  </div>
                  <p
                    className={`mt-2 font-mono text-lg font-semibold ${
                      device.tempC == null
                        ? 'text-white'
                        : device.tempC >= 85
                          ? 'text-err-400'
                          : device.tempC >= 70
                            ? 'text-warn-400'
                            : 'text-brand-300'
                    }`}
                  >
                    {formatMetric(device.tempC, '°C')}
                  </p>
                </div>

                {device.powerWatts != null && (
                  <div className="col-span-2 flex items-center justify-between rounded-xl border border-ink-700/60 bg-ink-850/60 px-3 py-2.5 text-xs">
                    <span className="flex items-center gap-2 text-ink-400">
                      <Zap size={14} className="text-warn-400" /> Consommation
                    </span>
                    <span className="font-mono font-semibold text-warn-300">
                      {device.powerWatts.toFixed(1)} W
                    </span>
                  </div>
                )}

                <div className="col-span-2 rounded-xl border border-ink-700/60 bg-ink-850/60 p-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-400">
                    <span className="flex items-center gap-2">
                      <Cpu size={14} /> Mémoire vidéo
                    </span>
                    <span className="font-mono text-ink-200">
                      {device.memoryUsedMb == null || device.memoryTotalMb == null
                        ? 'Télémétrie indisponible'
                        : `${(device.memoryUsedMb / 1024).toFixed(1)} / ${(device.memoryTotalMb / 1024).toFixed(1)} GB`}
                    </span>
                  </div>
                  {memoryPercent != null && (
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink-700">
                      <div
                        className="h-full rounded-full bg-accent-500 transition-all"
                        style={{ width: `${memoryPercent}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>

              <p className="flex items-center gap-2 text-[11px] text-ink-500">
                <Activity size={12} />
                {hasTelemetry
                  ? 'Métriques actualisées automatiquement toutes les 3 s.'
                  : 'Carte détectée ; télémétrie détaillée non exposée par ce pilote.'}
              </p>
            </section>
          );
        })}
      </div>
    </div>
  );
}
