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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function triggerPrintPdf(html: string) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const runPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  };

  window.setTimeout(runPrint, 300);
}

export async function exportHealthReport(
  input: HealthReportInput,
  format: 'pdf' | 'md' | 'json'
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

  if (format === 'pdf') {
    const logoUrl = `${window.location.origin}/logo-icon.png`;
    const hostTitle = escapeHtml(payload.hostname || payload.server);
    const volumesRows =
      payload.disk && payload.disk.volumes.length > 0
        ? payload.disk.volumes
            .map(
              (v) => `
              <tr>
                <td class="mono">${escapeHtml(v.mount)}</td>
                <td class="mono">${escapeHtml(v.device)}</td>
                <td>${v.usedGB.toFixed(1)} / ${v.sizeGB.toFixed(1)} Go</td>
                <td>${v.healthPercent}% (${v.healthReliable ? 'S.M.A.R.T.' : 'Estimation'})</td>
              </tr>`
            )
            .join('')
        : '<tr><td colspan="4" class="muted">Aucun volume monté détecté.</td></tr>';

    const alertsRows =
      payload.activeAlerts.length > 0
        ? payload.activeAlerts
            .map(
              (a) => `
              <div class="alert ${a.level === 'critical' ? 'crit' : 'warn'}">
                <strong>[${escapeHtml(a.level.toUpperCase())}] ${escapeHtml(a.title)}</strong>
                <span>${escapeHtml(a.detail)}</span>
              </div>`
            )
            .join('')
        : '<p class="ok-pill">✓ Aucune alerte active — tous les indicateurs sont dans les seuils normaux.</p>';

    const pdfHtml = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <title>Rapport de santé Linux-Monitor — ${hostTitle}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; font-size: 11.5px; line-height: 1.5; }
    .header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #f97316; padding-bottom: 12px; margin-bottom: 18px; }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand img { width: 42px; height: 42px; border-radius: 10px; border: 1px solid #e2e8f0; padding: 4px; background: #fff; object-fit: contain; }
    .brand h1 { margin: 0; font-size: 18px; color: #0f172a; }
    .brand p { margin: 2px 0 0; font-size: 11px; color: #64748b; }
    .meta { text-align: right; font-size: 10.5px; color: #475569; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; background: #f8fafc; }
    .kpi .label { font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; }
    .kpi .val { font-size: 18px; font-weight: 700; color: #0f172a; margin-top: 3px; }
    .kpi .sub { font-size: 10px; color: #64748b; margin-top: 2px; }
    h2 { font-size: 13px; margin: 16px 0 8px; padding-bottom: 4px; border-bottom: 1px solid #e2e8f0; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { text-align: left; padding: 7px 8px; border-bottom: 1px solid #e2e8f0; }
    th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; color: #475569; }
    .muted { color: #64748b; }
    .ok-pill { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; padding: 8px 12px; border-radius: 8px; font-weight: 500; }
    .alert { padding: 8px 10px; border-radius: 8px; margin-bottom: 6px; display: flex; justify-content: space-between; gap: 12px; }
    .alert.crit { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; }
    .alert.warn { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; }
    .note-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; white-space: pre-wrap; color: #1e293b; }
    .footer { margin-top: 22px; padding-top: 10px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 9.5px; color: #64748b; }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">
      <img src="${logoUrl}" alt="Tools-Linux" />
      <div>
        <h1>Rapport de santé — ${hostTitle}</h1>
        <p>${escapeHtml(payload.os || 'Linux')} · Noyau ${escapeHtml(payload.kernel || '—')} · Uptime ${escapeHtml(payload.uptime || '—')}</p>
      </div>
    </div>
    <div class="meta">
      <div>Généré le ${escapeHtml(now.toLocaleString('fr-FR'))}</div>
      <div class="mono">Panel ${escapeHtml(payload.versions.panel)} · API ${escapeHtml(payload.versions.api || '—')}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi">
      <div class="label">Processeur</div>
      <div class="val">${payload.cpu ? `${payload.cpu.usagePct}%` : '—'}</div>
      <div class="sub">${payload.cpu ? `${payload.cpu.cores} cœurs · Load ${payload.cpu.loadAverage[0].toFixed(2)}` : 'Indisponible'}</div>
    </div>
    <div class="kpi">
      <div class="label">Mémoire RAM</div>
      <div class="val">${payload.memory ? `${payload.memory.usagePct}%` : '—'}</div>
      <div class="sub">${payload.memory ? `${payload.memory.usedGb} / ${payload.memory.totalGb} Go` : 'Indisponible'}</div>
    </div>
    <div class="kpi">
      <div class="label">Stockage global</div>
      <div class="val">${payload.disk ? `${payload.disk.usagePct}%` : '—'}</div>
      <div class="sub">${payload.disk ? `${payload.disk.usedGb} / ${payload.disk.totalGb} Go` : 'Indisponible'}</div>
    </div>
    <div class="kpi">
      <div class="label">Services &amp; MAJ</div>
      <div class="val">${payload.services ? `${payload.services.active}/${payload.services.total}` : '—'}</div>
      <div class="sub">${payload.services ? `${payload.services.failed} en échec` : ''}${payload.systemUpdates ? ` · ${payload.systemUpdates.totalCount} MAJ (${payload.systemUpdates.securityCount} sécu)` : ''}</div>
    </div>
  </div>

  <h2>Volumes &amp; Santé Disques</h2>
  <table>
    <thead>
      <tr><th>Point de montage</th><th>Périphérique</th><th>Occupation</th><th>Santé</th></tr>
    </thead>
    <tbody>${volumesRows}</tbody>
  </table>

  <h2>Alertes actives (${payload.activeAlerts.length})</h2>
  ${alertsRows}

  ${
    payload.serverNote
      ? `<h2>Bloc-notes du serveur</h2><div class="note-box">${escapeHtml(payload.serverNote)}</div>`
      : ''
  }

  <div class="footer">
    <span>Linux-Monitor · Tools-Linux (100 % auto-hébergé)</span>
    <span class="mono">${escapeHtml(safeHost)} · ${escapeHtml(now.toISOString())}</span>
  </div>
</body>
</html>`;

    triggerPrintPdf(pdfHtml);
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
