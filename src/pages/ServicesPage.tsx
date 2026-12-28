import { useState } from 'react';
import { Play, RotateCw, Square } from 'lucide-react';
import { t } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import { controlService } from '../lib/apiService';
import { Band, FilterFigure, IconButton, Notice, SearchInput, Status, type Tone } from '../components/ui';

type Filter = 'all' | 'active' | 'inactive' | 'failed';
type Action = 'start' | 'restart' | 'stop';

const getState = (): Record<string, { label: string; plural: string; tone: Tone }> => ({
  active: { label: t('common.active'), plural: t('services.activePlural'), tone: 'ok' },
  inactive: { label: t('common.inactive'), plural: t('services.inactivePlural'), tone: 'off' },
  failed: { label: t('common.pingFailed'), plural: t('common.failed'), tone: 'crit' },
});

const getActions = () =>
  [
    { action: 'start', label: t('common.start'), icon: Play },
    { action: 'restart', label: t('common.reboot'), icon: RotateCw },
    { action: 'stop', label: t('common.stop'), icon: Square },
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
      setFeedback({ ok: false, text: err instanceof Error ? err.message : t('services.networkError') });
    } finally {
      setBusyUnit(null);
    }
  }

  return (
    <>
      <div className="cells grid-cols-2 lg:grid-cols-4" role="group" aria-label={t('services.filterByState')}>
        {(['all', 'active', 'inactive', 'failed'] as Filter[]).map((f) => (
          <FilterFigure
            key={f}
            ready={services != null}
            active={filter === f}
            onClick={() => setFilter(f)}
            label={
              f === 'all' ? (
                t('services.allServices')
              ) : (
                <Status tone={getState()[f].tone}>{getState()[f].plural}</Status>
              )
            }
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
        title={services ? t('common.service2', { count: filtered.length }) : t('common.services')}
        hint={services?.source ? t('services.source', { source: services.source }) : undefined}
        flush
        className="pb-0"
        actions={
          <SearchInput
            className="w-screen max-w-full sm:w-72"
            label={t('services.filterAService')}
            value={query}
            onChange={setQuery}
            placeholder={t('services.filterAService2')}
          />
        }
      >
        <div className="tbl-fit">
          <table className="tbl">
            <thead>
              <tr>
                <th>{t('common.service')}</th>
                <th>{t('common.state')}</th>
                <th className="hidden wide:table-cell">{t('services.subState')}</th>
                <th className="hidden wide:table-cell">{t('services.description')}</th>
                {canControl && <th className="num">{t('common.actions')}</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((service, index) => {
                const state = getState()[service.state] ?? { label: service.state, tone: 'off' as Tone };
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
                        {getActions().map(({ action, label, icon }) => (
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
                    {list.length === 0 ? t('services.loadingServices') : t('services.noMatchingService')}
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
