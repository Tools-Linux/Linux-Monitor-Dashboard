import { useState } from 'react';
import { Play, RotateCw, Square } from 'lucide-react';
import { count } from '../lib/format';
import { useMonitor } from '../lib/MonitorContext';
import { controlService } from '../lib/apiService';
import { Band, FilterFigure, IconButton, Notice, SearchInput, Status, type Tone } from '../components/ui';

type Filter = 'all' | 'active' | 'inactive' | 'failed';
type Action = 'start' | 'restart' | 'stop';

const STATE: Record<string, { label: string; plural: string; tone: Tone }> = {
  active: { label: 'Actif', plural: 'Actifs', tone: 'ok' },
  inactive: { label: 'Inactif', plural: 'Inactifs', tone: 'off' },
  failed: { label: 'Échec', plural: 'En échec', tone: 'crit' },
};

const ACTIONS = [
  { action: 'start', label: 'Démarrer', icon: Play },
  { action: 'restart', label: 'Redémarrer', icon: RotateCw },
  { action: 'stop', label: 'Arrêter', icon: Square },
] as const;

export function ServicesPage() {
  const { services, refreshNow } = useMonitor();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [busyUnit, setBusyUnit] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const list = services?.list ?? [];
  const countState = (state: string) => list.filter((s) => s.state === state).length;
  const counts: Record<Filter, number> = {
    all: services?.total ?? list.length,
    active: services?.active ?? countState('active'),
    inactive: services?.inactive ?? countState('inactive'),
    failed: services?.failed ?? countState('failed'),
  };
  const canControl = Boolean(services?.canControl);

  const filtered = list.filter((service) => {
    if (filter !== 'all' && service.state !== filter) return false;
    if (
      query &&
      !`${service.name} ${service.description ?? ''}`.toLowerCase().includes(query.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  async function handleAction(name: string, action: Action) {
    setBusyUnit(`${name}:${action}`);
    setFeedback(null);
    try {
      const res = await controlService(name, action);
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) await refreshNow();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Erreur réseau' });
    } finally {
      setBusyUnit(null);
    }
  }

  return (
    <>
      <div className="cells grid-cols-2 lg:grid-cols-4" role="group" aria-label="Filtrer par état">
        {(['all', 'active', 'inactive', 'failed'] as Filter[]).map((f) => (
          <FilterFigure
            key={f}
            ready={services != null}
            active={filter === f}
            onClick={() => setFilter(f)}
            label={f === 'all' ? 'Tous les services' : <Status tone={STATE[f].tone}>{STATE[f].plural}</Status>}
            value={String(counts[f])}
            tone={f === 'failed' && counts.failed > 0 ? 'crit' : 'ok'}
          />
        ))}
      </div>

      {feedback && (
        <Notice band tone={feedback.ok ? 'ok' : 'crit'} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Notice>
      )}

      <Band
        title={services ? count(filtered.length, 'service') : 'Services'}
        hint={services?.source ? `Source : ${services.source}` : undefined}
        flush
        className="pb-0"
        actions={
          <SearchInput
            className="w-screen max-w-full sm:w-72"
            label="Filtrer un service"
            value={query}
            onChange={setQuery}
            placeholder="Filtrer un service…"
          />
        }
      >
        <div className="tbl-fit">
          <table className="tbl">
            <thead>
              <tr>
                <th>Service</th>
                <th>État</th>
                <th className="hidden wide:table-cell">Sous-état</th>
                <th className="hidden wide:table-cell">Description</th>
                {canControl && <th className="num">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((service, index) => {
                const state = STATE[service.state] ?? { label: service.state, tone: 'off' as Tone };
                return (
                  <tr key={`${service.name}-${index}`}>
                    <td>
                      <p className="break-all font-mono text-sm font-medium">{service.name}</p>
                      <p className="line-clamp-2 text-xs text-fg-2 wide:hidden">{service.description}</p>
                    </td>
                    <td className="whitespace-nowrap">
                      <Status tone={state.tone}>{state.label}</Status>
                      <p className="pl-4 text-xs text-fg-2 wide:hidden">{service.sub}</p>
                    </td>
                    <td className="hidden text-fg-2 wide:table-cell">{service.sub || '—'}</td>
                    <td className="hidden w-1/2 max-w-0 truncate text-fg-2 wide:table-cell" title={service.description}>
                      {service.description || '—'}
                    </td>
                    {canControl && (
                      <td className="whitespace-nowrap py-1 text-right">
                        {ACTIONS.map(({ action, label, icon }) => (
                          <IconButton
                            key={action}
                            small
                            icon={icon}
                            label={`${label} ${service.name}`}
                            loading={busyUnit === `${service.name}:${action}`}
                            disabled={busyUnit !== null}
                            onClick={() => void handleAction(service.name, action)}
                          />
                        ))}
                      </td>
                    )}
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-fg-2">
                    {list.length === 0 ? 'Chargement des services…' : 'Aucun service ne correspond.'}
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
