import { Fragment, useCallback, useEffect, useState } from 'react';
import { CircuitBoard, RefreshCw } from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import { getGpuSnapshot, type GpuSnapshot } from '../lib/apiService';
import { usageLevel } from '../lib/format';
import { TickMeter } from '../components/Meters';
import { Band, Button, Empty, Figure, Tag } from '../components/ui';

function formatMetric(value: number | null | undefined, suffix: string, digits = 1) {
  return value == null ? 'N/A' : `${value.toFixed(digits)} ${suffix}`;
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
      <Empty icon={CircuitBoard} title="Aucune carte graphique matérielle détectée">
        Les adaptateurs d&apos;affichage virtuels (QEMU, VirtIO, VMware, BMC) sont ignorés automatiquement.
      </Empty>
    );
  }

  return (
    <>
      {gpu.gpus.map((device, index) => {
        const hasVram =
          device.memoryUsedMb != null && device.memoryTotalMb != null && device.memoryTotalMb > 0;
        const memoryPercent = hasVram ? Math.min(100, (device.memoryUsedMb! / device.memoryTotalMb!) * 100) : null;
        const hasTelemetry =
          device.usage != null ||
          device.tempC != null ||
          device.memoryTotalMb != null ||
          device.powerWatts != null;

        return (
          <Fragment key={device.pciAddress ?? device.deviceId ?? `${device.name}-${index}`}>
            <Band
              title={
                <>
                  {device.name}
                  <Tag tone="ok">Détectée</Tag>
                </>
              }
              hint={
                <>
                  {device.vendor ?? 'GPU'}
                  {device.driver ? ` · ${device.driver}` : ''}
                  {device.pciAddress ? ` · PCI ${device.pciAddress}` : ''}
                  <br />
                  {hasTelemetry
                    ? 'Mesures actualisées toutes les 3 secondes.'
                    : 'Carte détectée, mais son pilote ne donne pas de mesures détaillées.'}
                </>
              }
              actions={
                index === 0 && (
                  <Button small icon={RefreshCw} loading={refreshing} onClick={() => void refreshGpu(true)}>
                    Actualiser
                  </Button>
                )
              }
            />
            {hasTelemetry && (
              <div className="cells sm:grid-cols-2 xl:grid-cols-4">
                <Figure label="Charge" value={formatMetric(device.usage, '%')} tone={usageLevel(device.usage ?? 0)}>
                  {device.usage != null && (
                    <div className="gutter pb-6">
                      <TickMeter value={device.usage} hue="cpu" className="h-6" label="Charge de la carte" />
                    </div>
                  )}
                </Figure>
                <Figure
                  label="Mémoire vidéo"
                  value={hasVram ? `${(device.memoryUsedMb! / 1024).toFixed(1)} GB` : 'N/A'}
                  tone={usageLevel(memoryPercent ?? 0)}
                  sub={hasVram ? `sur ${(device.memoryTotalMb! / 1024).toFixed(1)} GB` : undefined}
                >
                  {memoryPercent != null && (
                    <div className="gutter pb-6">
                      <TickMeter value={memoryPercent} hue="mem" className="h-6" label="Mémoire vidéo utilisée" />
                    </div>
                  )}
                </Figure>
                <Figure
                  label="Température"
                  value={formatMetric(device.tempC, '°C')}
                  tone={device.tempC == null || device.tempC < 70 ? 'ok' : device.tempC >= 85 ? 'crit' : 'warn'}
                />
                <Figure label="Consommation" value={formatMetric(device.powerWatts, 'W')} />
              </div>
            )}
          </Fragment>
        );
      })}
    </>
  );
}
