import { Network as NetworkIcon, Wifi, WifiOff } from 'lucide-react';
import { Sparkline } from '../components/Charts';
import { useMonitor } from '../lib/MonitorContext';
import { fmtMbps } from '../lib/format';

function fmtGB(bytes: number) {
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function NetworkPage() {
  const { network, netRxHistory, netTxHistory, totalRxMbps, totalTxMbps, lastUpdated } = useMonitor();

  const nonLo = network.filter((n) => n.name !== 'lo');
  const activeSet = nonLo.length > 0 ? nonLo : network;

  const upIfaces = network.filter((n) => n.status === 'up');
  const totalSpeed = activeSet.filter((n) => n.status === 'up').reduce((a, n) => a + n.speedMbps, 0);
  const totalRxBytes = activeSet.reduce((a, n) => a + n.rxBytes, 0);
  const totalTxBytes = activeSet.reduce((a, n) => a + n.txBytes, 0);

  const rxMax = Math.max(10, ...netRxHistory);
  const txMax = Math.max(10, ...netTxHistory);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Téléchargement"
          value={fmtMbps(totalRxMbps)}
          sub={`Total ${fmtGB(totalRxBytes)}`}
          tone="text-brand-300"
        />

        <Stat
          label="Envoi"
          value={fmtMbps(totalTxMbps)}
          sub={`Total ${fmtGB(totalTxBytes)}`}
          tone="text-accent-400"
        />

        <Stat
          label="Interfaces actives"
          value={`${upIfaces.length}/${network.length}`}
          sub="Interfaces UP"
          tone="text-ink-100"
        />

        <Stat
          label="Vitesse cumulée"
          value={`${totalSpeed} Mbps`}
          sub={lastUpdated ? `MAJ ${lastUpdated.toLocaleTimeString()}` : 'En attente…'}
          tone="text-ink-100"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Trafic réseau global</h2>
              <p className="text-xs text-ink-400">Débit instantané mesuré en temps réel</p>
            </div>

            <div className="flex gap-4 text-xs">
              <span className="text-brand-300">● Reçu</span>
              <span className="text-accent-400">● Émis</span>
            </div>
          </div>

          <div className="mt-4 space-y-5">
            <div>
              <div className="mb-1 flex justify-between text-xs text-ink-300">
                <span>↓ Téléchargement</span>
                <span className="font-mono text-brand-300">{fmtMbps(totalRxMbps)}</span>
              </div>

              <Sparkline data={netRxHistory} color="#10b981" height={60} max={rxMax} />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs text-ink-300">
                <span>↑ Envoi</span>
                <span className="font-mono text-accent-400">{fmtMbps(totalTxMbps)}</span>
              </div>

              <Sparkline data={netTxHistory} color="#0ea5e9" height={60} max={txMax} />
            </div>
          </div>
        </div>

        <div className="card card-pad">
          <div className="flex items-center gap-2">
            <NetworkIcon size={18} className="text-brand-300" />
            <h2 className="text-sm font-semibold text-white">Totaux transférés</h2>
          </div>

          <div className="mt-4 space-y-3">
            <Total label="Reçu" value={fmtGB(totalRxBytes)} tone="text-brand-300" />
            <Total label="Émis" value={fmtGB(totalTxBytes)} tone="text-accent-400" />
            <Total label="Vitesse lien" value={`${totalSpeed} Mbps`} tone="text-ink-100" />
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-ink-700/60 px-4 py-3">
          <h2 className="text-sm font-semibold text-white">Interfaces réseau</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink-700/60 bg-ink-850/40 text-left text-xs uppercase text-ink-400">
                <th className="px-4 py-3">Interface</th>
                <th className="px-4 py-3">IP</th>
                <th className="px-4 py-3">MAC</th>
                <th className="px-4 py-3">État</th>
                <th className="px-4 py-3 text-right">Débit</th>
                <th className="px-4 py-3 text-right">Reçu</th>
                <th className="px-4 py-3 text-right">Émis</th>
              </tr>
            </thead>

            <tbody>
              {network.map((n) => (
                <tr key={n.name} className="table-row-hover border-b border-ink-800/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {n.status === 'up' ? (
                        <Wifi size={15} className="text-brand-300" />
                      ) : (
                        <WifiOff size={15} className="text-err-400" />
                      )}
                      <span className="font-mono text-ink-100">{n.name}</span>
                    </div>
                  </td>

                  <td className="px-4 py-3 font-mono text-xs text-ink-200">{n.ip}</td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-400">{n.mac}</td>

                  <td className="px-4 py-3">
                    <span
                      className={`chip text-[10px] ring-1 ring-inset ${
                        n.status === 'up'
                          ? 'bg-brand-500/10 text-brand-300 ring-brand-500/30'
                          : 'bg-err-500/10 text-err-400 ring-err-500/30'
                      }`}
                    >
                      {n.status.toUpperCase()}
                    </span>
                  </td>

                  <td className="px-4 py-3 text-right font-mono text-xs">
                    <span className="text-brand-300">↓ {fmtMbps(n.rxMbps)}</span>
                    <span className="mx-1 text-ink-600">/</span>
                    <span className="text-accent-400">↑ {fmtMbps(n.txMbps)}</span>
                  </td>

                  <td className="px-4 py-3 text-right font-mono text-xs text-brand-300">
                    {fmtGB(n.rxBytes)}
                  </td>

                  <td className="px-4 py-3 text-right font-mono text-xs text-accent-400">
                    {fmtGB(n.txBytes)}
                  </td>
                </tr>
              ))}

              {network.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-ink-400">
                    En attente des données du WebSocket…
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

function Stat({ label, value, sub, tone }: { label: string; value: string; sub: string; tone: string }) {
  return (
    <div className="card card-pad">
      <p className="text-xs uppercase text-ink-400">{label}</p>
      <p className={`mt-2 font-mono text-xl font-semibold ${tone}`}>{value}</p>
      <p className="mt-1 text-xs text-ink-500">{sub}</p>
    </div>
  );
}

function Total({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="flex justify-between rounded-lg border border-ink-700/50 bg-ink-850/40 px-3 py-2.5 text-sm">
      <span className="text-ink-300">{label}</span>
      <span className={`font-mono font-semibold ${tone}`}>{value}</span>
    </div>
  );
}
