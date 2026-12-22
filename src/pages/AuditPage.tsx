import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileClock,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { getAuditLogs, type AuditLogEntry, type AuditStats24h } from '../lib/apiService';

const CATEGORIES: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'Tous' },
  { id: 'auth', label: 'Connexions' },
  { id: 'security', label: 'Commandes sensibles' },
  { id: 'services', label: 'Services' },
  { id: 'modules', label: 'Modules' },
  { id: 'system', label: 'Système' },
  { id: 'alerts', label: 'Alertes' },
];

const SEVERITY_STYLE: Record<string, { cls: string; label: string }> = {
  critical: { cls: 'bg-err-500/15 text-err-300 ring-err-500/30', label: 'Critique' },
  warn: { cls: 'bg-warn-500/15 text-warn-300 ring-warn-500/30', label: 'Attention' },
  info: { cls: 'bg-brand-500/10 text-brand-300 ring-brand-500/30', label: 'Info' },
};

const CATEGORY_LABEL: Record<string, string> = {
  auth: 'Auth',
  security: 'Sécurité',
  services: 'Services',
  modules: 'Modules',
  system: 'Système',
  alerts: 'Alertes',
};

export function AuditPage() {
  const [category, setCategory] = useState('all');
  const [severity, setSeverity] = useState('all');
  const [search, setSearch] = useState('');
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [stats, setStats] = useState<AuditStats24h>({
    total: 0,
    failedLogins: 0,
    sensitiveCommands: 0,
    serviceActions: 0,
    moduleActions: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAuditLogs({
        category,
        severity,
        search,
        limit: 250,
      });
      setLogs(res.logs);
      setStats(res.stats24h);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement du journal d’audit.');
    } finally {
      setLoading(false);
    }
  }, [category, severity, search]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      {/* KPI 24h */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card card-pad">
          <p className="text-xs uppercase text-ink-400">Événements (24h)</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-white">{stats.total}</p>
          <p className="mt-1 text-xs text-ink-500">Enregistrés dans SQLite</p>
        </div>

        <div className="card card-pad">
          <p className="text-xs uppercase text-ink-400">Échecs connexion (24h)</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold ${
              stats.failedLogins > 0 ? 'text-err-400' : 'text-brand-300'
            }`}
          >
            {stats.failedLogins}
          </p>
          <p className="mt-1 text-xs text-ink-500">IP + horodatage enregistrés</p>
        </div>

        <div className="card card-pad">
          <p className="text-xs uppercase text-ink-400">Commandes sensibles (24h)</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold ${
              stats.sensitiveCommands > 0 ? 'text-warn-400' : 'text-brand-300'
            }`}
          >
            {stats.sensitiveCommands}
          </p>
          <p className="mt-1 text-xs text-ink-500">Détectées sur les comptes Linux</p>
        </div>

        <div className="card card-pad">
          <p className="text-xs uppercase text-ink-400">Actions Services & Modules</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-accent-400">
            {stats.serviceActions + stats.moduleActions}
          </p>
          <p className="mt-1 text-xs text-ink-500">
            {stats.serviceActions} services · {stats.moduleActions} modules
          </p>
        </div>
      </div>

      {/* Security note */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-500/25 bg-brand-500/5 px-4 py-3 text-xs text-ink-300">
        <div className="flex items-center gap-2.5">
          <Lock size={15} className="shrink-0 text-brand-300" />
          <span>
            Journal en <strong className="text-white">lecture seule</strong> stocké localement dans SQLite (
            <code className="font-mono text-brand-300">chmod 600</code>). Aucune suppression n&apos;est exposée via
            l&apos;API et les mots de passe / tokens sont automatiquement masqués.
          </span>
        </div>
        <button
          onClick={() => void load()}
          disabled={loading}
          className="btn btn-ghost border border-ink-700 py-1 text-xs"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin text-brand-300' : ''} />
          Actualiser
        </button>
      </div>

      {/* Filters */}
      <div className="card card-pad space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                category === c.id
                  ? 'bg-brand-500 text-ink-950'
                  : 'border border-ink-700/60 bg-ink-850/40 text-ink-300 hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher une IP, un acteur, une action ou un détail…"
              className="input py-1.5 pl-9 text-xs"
            />
          </div>

          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="rounded-lg border border-ink-700 bg-ink-900 px-3 py-1.5 text-xs text-ink-100 focus:border-brand-500 focus:outline-none"
          >
            <option value="all">Toutes sévérités</option>
            <option value="critical">Critique uniquement</option>
            <option value="warn">Avertissements</option>
            <option value="info">Informations</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-err-500/30 bg-err-500/10 px-4 py-3 text-xs text-err-300">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-700/60 px-4 py-3">
          <div className="flex items-center gap-2">
            <FileClock size={16} className="text-brand-300" />
            <h2 className="text-sm font-semibold text-white">Historique d&apos;audit</h2>
          </div>
          <span className="font-mono text-xs text-ink-400">{logs.length} entrée(s)</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink-700/60 bg-ink-850/40 text-left text-xs uppercase text-ink-400">
                <th className="px-4 py-3">Date / Heure</th>
                <th className="px-4 py-3">Sévérité</th>
                <th className="px-4 py-3">Catégorie</th>
                <th className="px-4 py-3">Acteur & IP</th>
                <th className="px-4 py-3">Action & Détails</th>
                <th className="px-4 py-3 text-center">Statut</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((entry) => {
                const sev = SEVERITY_STYLE[entry.severity] ?? SEVERITY_STYLE.info;
                const dateStr = new Date(entry.timestamp).toLocaleString('fr-FR', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                });
                return (
                  <tr key={entry.id} className="table-row-hover border-b border-ink-800/60 align-top">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-300">{dateStr}</td>
                    <td className="px-4 py-3">
                      <span className={`chip py-0.5 text-[10px] ring-1 ring-inset ${sev.cls}`}>
                        {entry.severity === 'critical' && <ShieldAlert size={10} />}
                        {entry.severity === 'warn' && <AlertTriangle size={10} />}
                        {sev.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-ink-800 px-2 py-0.5 font-mono text-[11px] text-ink-200">
                        {CATEGORY_LABEL[entry.category] ?? entry.category}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-ink-100">{entry.actor}</p>
                      <p className="font-mono text-[11px] text-ink-400">{entry.ip}</p>
                    </td>
                    <td className="max-w-md px-4 py-3">
                      <p className="font-mono text-xs font-semibold text-white">{entry.action}</p>
                      <p className="mt-0.5 break-words text-xs text-ink-300">{entry.details}</p>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {entry.success ? (
                        <CheckCircle2 size={15} className="mx-auto text-brand-400" />
                      ) : (
                        <XCircle size={15} className="mx-auto text-err-400" />
                      )}
                    </td>
                  </tr>
                );
              })}

              {!loading && logs.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-ink-400">
                    Aucun événement d&apos;audit pour ces filtres.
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
