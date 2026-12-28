import { Fragment, useCallback, useEffect, useState } from 'react';
import { CircuitBoard, RefreshCw } from 'lucide-react';
import { t } from '../lib/i18n';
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
      <Empty icon={CircuitBoard} title={t('gpu.noHardwareGraphicsCardDetected')}>
        {t('gpu.virtualDisplayAdaptersQemuVirtio')}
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
                  <Tag tone="ok">{t('gpu.detected')}</Tag>
                </>
              }
              hint={
                <>
                  {device.vendor ?? 'GPU'}
                  {device.driver ? ` · ${device.driver}` : ''}
                  {device.pciAddress ? ` · PCI ${device.pciAddress}` : ''}
                  <br />
                  {hasTelemetry ? t('gpu.readingsRefreshedEvery3Seconds') : t('gpu.cardDetectedButItsDriver')}
                </>
              }
              actions={
                index === 0 && (
                  <Button small icon={RefreshCw} loading={refreshing} onClick={() => void refreshGpu(true)}>
                    {t('common.refresh')}
                  </Button>
                )
              }
            />
            {hasTelemetry && (
              <div className="cells sm:grid-cols-2 xl:grid-cols-4">
                <Figure
                  label={t('common.load')}
                  value={formatMetric(device.usage, '%')}
                  tone={usageLevel(device.usage ?? 0)}
                >
                  {device.usage != null && (
                    <div className="gutter pb-6">
                      <TickMeter value={device.usage} hue="cpu" className="h-6" label={t('gpu.cardLoad')} />
                    </div>
                  )}
                </Figure>
                <Figure
                  label={t('gpu.videoMemory')}
                  value={hasVram ? `${(device.memoryUsedMb! / 1024).toFixed(1)} GB` : 'N/A'}
                  tone={usageLevel(memoryPercent ?? 0)}
                  sub={
                    hasVram ? t('gpu.ofGb', { memoryTotalMb: (device.memoryTotalMb! / 1024).toFixed(1) }) : undefined
                  }
                >
                  {memoryPercent != null && (
                    <div className="gutter pb-6">
                      <TickMeter value={memoryPercent} hue="mem" className="h-6" label={t('gpu.videoMemoryUsed')} />
                    </div>
                  )}
                </Figure>
                <Figure
                  label={t('common.temperature')}
                  value={formatMetric(device.tempC, '°C')}
                  tone={device.tempC == null || device.tempC < 70 ? 'ok' : device.tempC >= 85 ? 'crit' : 'warn'}
                />
                <Figure label={t('common.powerDraw')} value={formatMetric(device.powerWatts, 'W')} />
              </div>
            )}
          </Fragment>
        );
      })}
    </>
  );
}
