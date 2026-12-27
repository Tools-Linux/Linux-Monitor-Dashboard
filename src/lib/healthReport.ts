import {
  getServerNote,
  getSystemUpdates,
  PANEL_VERSION,
  type CpuSnapshot,
  type DiskSnapshot,
  type GpuSnapshot,
  type InformationSnapshot,
  type MemorySnapshot,
  type NetworkInterface,
  type ServicesSnapshot,
  type SystemVersionInfo,
} from './apiService';
import type { SystemAlert } from './MonitorContext';

export interface HealthReportInput {
  serverLabel: string;
  cpu: CpuSnapshot | null;
  memory: MemorySnapshot | null;
  disk: DiskSnapshot | null;
  gpu: GpuSnapshot | null;
  info: InformationSnapshot | null;
  network: NetworkInterface[];
  services: ServicesSnapshot | null;
  alerts: SystemAlert[];
  versionInfo: SystemVersionInfo | null;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportHealthReport(
  input: HealthReportInput,
  format: 'md' | 'json'
): Promise<void> {
  const [updates, note] = await Promise.all([
    getSystemUpdates().catch(() => null),
    getServerNote().catch(() => null),
  ]);

  const now = new Date();
  const safeHost = (input.cpu?.host || input.serverLabel || 'linux-server')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .toLowerCase();
  const stamp = now.toISOString().slice(0, 16).replace(/[:T]/g, '-');

  const payload = {
    generatedAt: now.toISOString(),
    server: input.serverLabel,
    hostname: input.cpu?.host ?? null,
    os: input.cpu?.os ?? null,
    kernel: input.cpu?.kernel ?? null,
    uptime: input.info?.time ?? null,
    versions: {
      panel: PANEL_VERSION,
      api: input.versionInfo?.api.current ?? null,
      panelUpdateAvailable: input.versionInfo?.dashboard.updateAvailable ?? false,
      apiUpdateAvailable: input.versionInfo?.api.updateAvailable ?? false,
    },
    cpu: input.cpu
      ? {
          model: input.cpu.name,
          usagePct: Number(input.cpu.usage.toFixed(1)),
          cores: input.cpu.core,
          loadAverage: input.cpu.load,
          tempC: input.cpu.tempCpu,
        }
      : null,
    memory: input.memory
      ? {
          usagePct: Number(input.memory.usage.toFixed(1)),
          usedGb: Number(input.memory.usedGb.toFixed(2)),
          totalGb: Number(input.memory.totalGb.toFixed(2)),
          swapUsedGb: Number((input.memory.swapUsedGb ?? 0).toFixed(2)),
          swapTotalGb: Number((input.memory.swapTotalGb ?? 0).toFixed(2)),
        }
      : null,
    disk: input.disk
      ? {
          usagePct: Number(input.disk.usage.toFixed(1)),
          usedGb: Number(input.disk.usedGb.toFixed(2)),
          totalGb: Number(input.disk.totalGb.toFixed(2)),
          volumes: input.disk.disks.map((d) => ({
            device: d.device,
            mount: d.mount,
            usedGB: d.usedGB,
            sizeGB: d.sizeGB,
            healthPercent: d.healthPercent,
            healthReliable: d.healthReliable,
          })),
        }
      : null,
    gpu: input.gpu?.available ? input.gpu.gpus : [],
    network: input.network.map((n) => ({
      name: n.name,
      ip: n.ip,
      status: n.status,
      rxMbps: n.rxMbps,
      txMbps: n.txMbps,
    })),
    services: input.services
      ? {
          total: input.services.total,
          active: input.services.active,
          failed: input.services.failed,
          failedUnits: input.services.list.filter((s) => s.state === 'failed').map((s) => s.name),
        }
      : null,
    systemUpdates: updates
      ? {
          totalCount: updates.totalCount,
          securityCount: updates.securityCount,
          packageManager: updates.supported ? 'apt' : 'N/A',
        }
      : null,
    activeAlerts: input.alerts,
    serverNote: note?.content || null,
  };

  if (format === 'json') {
    triggerDownload(
      `linux-monitor-rapport-${safeHost}-${stamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    return;
  }

  const lines: string[] = [
    `# Rapport de santé Linux-Monitor — ${payload.hostname || payload.server}`,
    ``,
    `- **Date** : ${now.toLocaleString('fr-FR')}`,
    `- **Système** : ${payload.os || 'Linux'} (${payload.kernel || '—'})`,
    `- **Uptime** : ${payload.uptime || '—'}`,
    `- **Versions** : Panel \`${payload.versions.panel}\` · API \`${payload.versions.api || '—'}\``,
    ``,
    `## Ressources`,
    payload.cpu
      ? `- **CPU** : ${payload.cpu.usagePct}% (${payload.cpu.model}, ${payload.cpu.cores} cœurs, load ${payload.cpu.loadAverage.join(' / ')}${payload.cpu.tempC != null ? `, ${payload.cpu.tempC}°C` : ''})`
      : `- **CPU** : indisponible`,
    payload.memory
      ? `- **Mémoire RAM** : ${payload.memory.usagePct}% (${payload.memory.usedGb} / ${payload.memory.totalGb} Go) · Swap ${payload.memory.swapUsedGb} / ${payload.memory.swapTotalGb} Go`
      : `- **Mémoire RAM** : indisponible`,
    payload.disk
      ? `- **Stockage global** : ${payload.disk.usagePct}% (${payload.disk.usedGb} / ${payload.disk.totalGb} Go)`
      : `- **Stockage** : indisponible`,
    ``,
  ];

  if (payload.disk && payload.disk.volumes.length > 0) {
    lines.push(`### Volumes montés`);
    for (const v of payload.disk.volumes) {
      lines.push(
        `- \`${v.mount}\` (\`${v.device}\`) : ${v.usedGB.toFixed(1)} / ${v.sizeGB.toFixed(1)} Go — Santé ${v.healthPercent}% (${v.healthReliable ? 'S.M.A.R.T.' : 'Estimation'})`
      );
    }
    lines.push(``);
  }

  if (payload.services) {
    lines.push(`## Services & Mises à jour`);
    lines.push(
      `- **Services systemd** : ${payload.services.active} actifs / ${payload.services.total} total (${payload.services.failed} en échec)`
    );
    if (payload.services.failedUnits.length > 0) {
      lines.push(`  - En échec : ${payload.services.failedUnits.map((u) => `\`${u}\``).join(', ')}`);
    }
  }
  if (payload.systemUpdates) {
    lines.push(
      `- **Mises à jour Linux (${payload.systemUpdates.packageManager})** : ${payload.systemUpdates.totalCount} paquet(s) en attente (dont ${payload.systemUpdates.securityCount} sécurité)`
    );
  }
  lines.push(``);

  lines.push(`## Alertes actives (${payload.activeAlerts.length})`);
  if (payload.activeAlerts.length === 0) {
    lines.push(`- Aucune alerte active.`);
  } else {
    for (const a of payload.activeAlerts) {
      lines.push(`- **[${a.level.toUpperCase()}] ${a.title}** : ${a.detail}`);
    }
  }

  if (payload.serverNote) {
    lines.push(``, `## Bloc-notes du serveur`, ``, payload.serverNote);
  }

  triggerDownload(
    `linux-monitor-rapport-${safeHost}-${stamp}.md`,
    lines.join('\n') + '\n',
    'text/markdown;charset=utf-8'
  );
}
