import { Activity, CircuitBoard, Cpu, Gauge, Thermometer } from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';

function formatMetric(value: number | null | undefined, suffix: string, digits = 1) {
  return value == null ? 'Non disponible' : `${value.toFixed(digits)} ${suffix}`;
}

export function GpuPage() {
  const { gpu } = useMonitor();

  if (!gpu?.available || gpu.gpus.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-3 px-6 py-16 text-center">
        <CircuitBoard size={28} className="text-ink-500" />
        <p className="text-sm font-medium text-ink-200">Aucune carte graphique détectée</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {gpu.gpus.map((device, index) => {
          const memoryPercent =
            device.memoryUsedMb != null && device.memoryTotalMb != null && device.memoryTotalMb > 0
              ? Math.min(100, (device.memoryUsedMb / device.memoryTotalMb) * 100)
              : null;

          return (
            <section className="card card-pad space-y-5" key={device.deviceId ?? `${device.name}-${index}`}>
              <header className="flex items-start gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-500/10 text-accent-400 ring-1 ring-inset ring-accent-500/30">
                  <CircuitBoard size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="break-words text-sm font-semibold text-white">{device.name}</h2>
                  <p className="mt-1 font-mono text-xs text-ink-400">
                    {device.vendor ?? 'GPU'} · {device.driver ?? device.deviceId ?? 'Pilote détecté'}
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
                  <p className="mt-2 font-mono text-lg font-semibold text-white">
                    {formatMetric(device.tempC, '°C')}
                  </p>
                </div>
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
                {device.usage == null
                  ? 'Carte détectée ; télémétrie détaillée non exposée par ce pilote.'
                  : 'Métriques actualisées automatiquement.'}
              </p>
            </section>
          );
        })}
      </div>
    </div>
  );
}
