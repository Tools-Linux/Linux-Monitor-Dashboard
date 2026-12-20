import { AlertTriangle, CheckCircle2, HardDrive, ShieldAlert } from 'lucide-react';
import { useMonitor } from '../lib/MonitorContext';
import { fmtBytes, pct, usageTone } from '../lib/format';

const healthMeta: Record<string, { cls: string; text: string }> = {
  ok: { cls: 'bg-brand-500/10 text-brand-300 ring-brand-500/30', text: 'Sain' },
  warn: { cls: 'bg-warn-500/10 text-warn-300 ring-warn-500/30', text: 'Attention' },
  critical: { cls: 'bg-err-500/10 text-err-300 ring-err-500/30', text: 'Critique' },
};

function healthPercentTone(p: number): { bar: string; text: string } {
  if (p < 50) return { bar: 'bg-err-500', text: 'text-err-400' };
  if (p < 80) return { bar: 'bg-warn-500', text: 'text-warn-400' };
  return { bar: 'bg-brand-500', text: 'text-brand-300' };
}

export function DisksPage() {
  const { disk, status } = useMonitor();

  const totalGb = disk?.totalGb ?? 0;
  const usedGb = disk?.usedGb ?? 0;
  const freeGb = disk?.freeGb ?? 0;
  const usage = disk?.usage ?? pct(usedGb, totalGb);
  const disks = disk?.disks ?? [];

  const avgHealth =
    disks.length > 0
      ? Math.round(disks.reduce((acc, d) => acc + (d.healthPercent ?? 0), 0) / disks.length)
      : 0;
  const hasUnreliableHealth = disks.some((d) => !d.healthReliable);
  const avgHealthTone = healthPercentTone(avgHealth);
  const tone = usageTone(usage);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card card-pad">
          <p className="text-xs uppercase tracking-wider text-ink-400">Capacité totale</p>
          <p className="mt-1 text-2xl font-semibold text-white">{fmtBytes(totalGb)}</p>
        </div>

        <div className="card card-pad">
          <p className="text-xs uppercase tracking-wider text-ink-400">Espace utilisé</p>
          <p className="mt-1 text-2xl font-semibold text-white">{fmtBytes(usedGb)}</p>
        </div>

        <div className="card card-pad">
          <p className="text-xs uppercase tracking-wider text-ink-400">Espace libre</p>
          <p className="mt-1 text-2xl font-semibold text-brand-300">{fmtBytes(freeGb)}</p>
        </div>

        <div className="card card-pad">
          <p className="text-xs uppercase tracking-wider text-ink-400">Santé globale</p>
          <div className="mt-1 flex items-baseline gap-2">
            <p className={`font-mono text-2xl font-semibold ${avgHealthTone.text}`}>
              {disks.length > 0 ? `${avgHealth}%` : '—'}
            </p>
            {disks.length > 0 && (
              <span
                className={`text-[11px] ${
                  hasUnreliableHealth ? 'text-warn-300' : 'text-brand-300'
                }`}
              >
                {hasUnreliableHealth ? 'Estimation' : 'S.M.A.R.T.'}
              </span>
            )}
          </div>
        </div>
      </div>

      {hasUnreliableHealth && (
        <div className="flex items-start gap-3 rounded-xl border border-warn-500/35 bg-warn-500/10 px-4 py-3 text-xs text-warn-200">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warn-400" />
          <div>
            <p className="font-semibold text-white">
              Fiabilité de la santé disque non garantie à 100 %
            </p>
            <p className="mt-0.5 text-ink-200">
              Les capteurs matériels S.M.A.R.T. ne sont pas accessibles pour au moins un disque (volume virtuel,
              conteneur ou outil <code className="rounded bg-ink-900/70 px-1 py-0.5 font-mono">smartctl</code>{' '}
              absent). Le pourcentage de santé affiché est donc une estimation indicative et{' '}
              <span className="font-medium text-warn-300">ne peut pas être fiable à 100 %</span>.
            </p>
          </div>
        </div>
      )}

      <div className="card card-pad">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-ink-800 text-ink-200 ring-1 ring-inset ring-ink-700">
              <HardDrive size={18} />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Stockage global du serveur</p>
              <p className="text-xs text-ink-400">
                {disks.length} volume(s) monté(s) ·{' '}
                {status === 'connected' ? 'Flux temps réel actif' : 'Connexion en cours…'}
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs uppercase tracking-wider text-ink-400">Occupation</p>
            <p className={`mt-1 font-mono text-2xl font-semibold ${tone.text}`}>{usage.toFixed(1)}%</p>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex justify-between text-xs">
            <span className="text-ink-300">Utilisation cumulée</span>
            <span className={`font-mono ${tone.text}`}>{usage.toFixed(1)}%</span>
          </div>

          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-ink-700">
            <div
              className={`h-full rounded-full ${tone.bar} transition-all duration-500`}
              style={{ width: `${Math.min(100, usage)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-ink-700/60 px-4 py-3">
          <h2 className="text-sm font-semibold text-white">Volumes & partitions</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink-700/60 bg-ink-850/40 text-left text-xs uppercase text-ink-400">
                <th className="px-4 py-3">Périphérique / Modèle</th>
                <th className="px-4 py-3">Montage</th>
                <th className="px-4 py-3">Système</th>
                <th className="px-4 py-3">Occupation</th>
                <th className="px-4 py-3 text-right">Lecture / Écriture</th>
                <th className="px-4 py-3">Santé (%)</th>
              </tr>
            </thead>
            <tbody>
              {disks.map((d) => {
                const p = d.usage ?? pct(d.usedGB, d.sizeGB);
                const dTone = usageTone(p);
                const hPct = Math.min(100, Math.max(0, d.healthPercent ?? 0));
                const hTone = healthPercentTone(hPct);
                const health = healthMeta[d.health] ?? {
                  cls: 'bg-ink-700 text-ink-300 ring-ink-600',
                  text: d.health,
                };
                return (
                  <tr
                    key={`${d.device}-${d.mount}`}
                    className="table-row-hover border-b border-ink-800/60"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink-100">{d.model}</p>
                      <p className="font-mono text-xs text-ink-400">{d.device}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-200">{d.mount}</td>
                    <td className="px-4 py-3 font-mono text-xs uppercase text-ink-300">
                      {d.fstype ?? d.fsType ?? '-'}
                    </td>
                    <td className="min-w-[170px] px-4 py-3">
                      <div className="mb-1 flex justify-between font-mono text-xs">
                        <span className="text-ink-300">
                          {d.usedGB.toFixed(1)} / {d.sizeGB.toFixed(1)} GB
                        </span>
                        <span className={dTone.text}>{p.toFixed(1)}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
                        <div
                          className={`h-full rounded-full ${dTone.bar} transition-all duration-500`}
                          style={{ width: `${Math.min(100, p)}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs">
                      <span className="text-brand-400">↓ {d.readMBps.toFixed(2)} MB/s</span>
                      <span className="mx-1.5 text-ink-600">/</span>
                      <span className="text-accent-400">↑ {d.writeMBps.toFixed(2)} MB/s</span>
                    </td>
                    <td className="min-w-[200px] px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-mono text-sm font-semibold ${hTone.text}`}>
                          {hPct}%
                        </span>
                        <span className={`chip py-0.5 text-[10px] ring-1 ring-inset ${health.cls}`}>
                          {health.text}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
                        <div
                          className={`h-full rounded-full ${hTone.bar} transition-all duration-500`}
                          style={{ width: `${hPct}%` }}
                        />
                      </div>
                      <div
                        className={`mt-1 flex items-center gap-1 text-[10px] ${
                          d.healthReliable ? 'text-brand-300' : 'text-warn-300'
                        }`}
                        title={
                          d.healthNote ??
                          (d.healthReliable
                            ? 'Valeur issue des capteurs S.M.A.R.T. matériels'
                            : 'Estimation sans S.M.A.R.T. — valeur non fiable à 100 %')
                        }
                      >
                        {d.healthReliable ? (
                          <>
                            <CheckCircle2 size={11} className="shrink-0" />
                            <span>S.M.A.R.T. vérifié</span>
                          </>
                        ) : (
                          <>
                            <ShieldAlert size={11} className="shrink-0" />
                            <span>Non fiable à 100 % (estimation)</span>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {disks.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-ink-400">
                    En attente des métriques de stockage…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
