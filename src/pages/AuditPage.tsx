import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { count } from '../lib/format';
import { getAuditLogs, type AuditLogEntry, type AuditStats24h } from '../lib/apiService';
import { Band, Button, Figure, Notice, SearchInput, Segmented, Select, Tag } from '../components/ui';

const CATEGORIES = [
  { value: 'all', label: 'Tous' },
  { value: 'auth', label: 'Connexions' },
  { value: 'security', label: 'Commandes sensibles' },
  { value: 'services', label: 'Services' },
  { value: 'firewall', label: 'Pare-feu' },
  { value: 'modules', label: 'Modules' },
  { value: 'system', label: 'Système' },
  { value: 'alerts', label: 'Alertes' },
];

const CATEGORY_LABEL: Record<string, string> = {
  auth: 'Connexion',
  security: 'Sécurité',
  services: 'Services',
  firewall: 'Pare-feu',
  modules: 'Modules',
  system: 'Système',
  alerts: 'Alertes',
};

function Severity({ value }: { value: string }) {
  if (value === 'critical') {
    return (
      <Tag tone="crit">
        <ShieldAlert size={12} /> Critique
      </Tag>
    );
  }
  if (value === 'warn') {
    return (
      <Tag tone="warn">
        <AlertTriangle size={12} /> Attention
      </Tag>
    );
  }
  return <span className="text-sm text-fg-2">Info</span>;
}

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

  const ready = !loading || logs.length > 0;

  return (
    <>
      <div className="cells grid-cols-2 xl:grid-cols-4">
        <Figure ready={ready} label="Événements" value={String(stats.total)} sub="Dernières 24 heures" />
        <Figure
          ready={ready}
          label="Connexions échouées"
          value={String(stats.failedLogins)}
          tone={stats.failedLogins > 0 ? 'crit' : 'ok'}
          sub="Adresse IP et heure enregistrées"
        />
        <Figure
          ready={ready}
          label="Commandes sensibles"
          value={String(stats.sensitiveCommands)}
          tone={stats.sensitiveCommands > 0 ? 'warn' : 'ok'}
          sub="Détectées sur les comptes Linux"
        />
        <Figure
          ready={ready}
          label="Actions sur les services et modules"
          value={String(stats.serviceActions + stats.moduleActions)}
          sub={`${count(stats.serviceActions, 'service')} · ${count(stats.moduleActions, 'module')}`}
        />
      </div>

      <Notice
        band
        icon={Lock}
        actions={
          <Button small icon={RefreshCw} loading={loading} onClick={() => void load()}>
            Actualiser
          </Button>
        }
      >
        <span className="text-sm text-fg-2">
          Ce journal est en <strong className="font-semibold text-fg">lecture seule</strong> et reste sur le serveur
          (SQLite, <code className="code">chmod 600</code>). Rien ne peut y être supprimé, et les mots de passe et
          jetons y sont masqués.
        </span>
      </Notice>

      <Band
        title="Historique"
        hint={ready && count(logs.length, 'entrée')}
        flush
        className="pb-0"
        actions={
          <>
            <SearchInput
              className="w-screen max-w-full sm:w-80"
              label="Rechercher dans le journal"
              value={search}
              onChange={setSearch}
              placeholder="IP, acteur, action, détail…"
            />
            <Select
              className="w-52"
              aria-label="Sévérité"
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
            >
              <option value="all">Toutes les sévérités</option>
              <option value="critical">Critique uniquement</option>
              <option value="warn">Avertissements</option>
              <option value="info">Informations</option>
            </Select>
          </>
        }
      >
        <div className="gutter pb-4">
          <Segmented label="Catégorie" value={category} onChange={setCategory} options={CATEGORIES} />
        </div>

        {error && (
          <div className="gutter pb-5">
            <Notice tone="crit">{error}</Notice>
          </div>
        )}

        <div className="tbl-fit">
          <table className="tbl tbl-stack">
            <thead>
              <tr>
                <th>Date</th>
                <th>Événement</th>
                <th>Acteur</th>
                <th>Catégorie</th>
                <th>Sévérité</th>
                <th className="text-right">Résultat</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((entry) => (
                <tr key={entry.id}>
                  <td className="whitespace-nowrap text-sm text-fg-2">
                    {new Date(entry.timestamp).toLocaleString('fr-FR', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </td>
                  <td className="cell-main w-1/2 wide:min-w-48">
                    <p className="font-mono text-sm font-medium">{entry.action}</p>
                    <p className="break-words text-sm text-fg-2">{entry.details}</p>
                  </td>
                  <td className="narrow:text-sm">
                    <p className="font-medium narrow:inline">{entry.actor}</p>
                    <p className="font-mono text-xs text-fg-2 narrow:ml-2 narrow:inline">{entry.ip}</p>
                  </td>
                  <td className="text-fg-2 narrow:text-sm">{CATEGORY_LABEL[entry.category] ?? entry.category}</td>
                  <td className="narrow:text-sm">
                    <Severity value={entry.severity} />
                  </td>
                  <td className="cell-end whitespace-nowrap text-right text-sm">
                    {entry.success ? (
                      <span className="inline-flex items-center gap-1.5 text-fg-2">
                        <CheckCircle2 size={15} className="text-ok" /> Réussi
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-crit-ink">
                        <XCircle size={15} /> Échoué
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && logs.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-fg-2">
                    Aucun événement pour ces filtres.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Band>
    </>
  );
}
