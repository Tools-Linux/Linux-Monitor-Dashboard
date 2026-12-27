import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { count } from '../lib/format';
import { useMonitor } from '../lib/MonitorContext';
import { TickMeter } from '../components/Meters';
import { Band, Figure, SearchInput, Segmented, Status, type Tone } from '../components/ui';

type SortKey = 'cpu' | 'memMB' | 'pid';
type StateFilter = 'all' | 'R' | 'S' | 'D' | 'Z';

const STATE: Record<string, { label: string; tone: Tone }> = {
  R: { label: 'Actif (R)', tone: 'ok' },
  S: { label: 'Veille (S)', tone: 'off' },
  D: { label: 'I/O (D)', tone: 'warn' },
  Z: { label: 'Zombie (Z)', tone: 'crit' },
  T: { label: 'Stoppé (T)', tone: 'off' },
};

const NARROW_LAST = 'narrow:pr-[1.125rem] md:narrow:pr-7';

export function ProcessesPage() {
  const { processes, cpu, memory } = useMonitor();
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState<StateFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('cpu');
  const [sortDesc, setSortDesc] = useState(true);

  const list = useMemo(() => processes?.processes ?? [], [processes]);
  const total = processes?.total ?? cpu?.processes ?? list.length;
  const running = processes?.running ?? list.filter((p) => p.state === 'R').length;
  const totalThreads = cpu?.threads ?? 0;
  const totalMb = memory?.totalMb ?? 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list
      .filter((p) => {
        if (stateFilter !== 'all' && p.state !== stateFilter) return false;
        if (q && !`${p.pid} ${p.user} ${p.command}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const diff = a[sortKey] - b[sortKey];
        return sortDesc ? -diff : diff;
      });
  }, [list, query, stateFilter, sortKey, sortDesc]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDesc((d) => !d);
    } else {
      setSortKey(key);
      setSortDesc(true);
    }
  }

  const sortHeader = (key: SortKey, label: string, className = '') => {
    const active = sortKey === key;
    const Icon = active ? (sortDesc ? ArrowDown : ArrowUp) : ArrowUpDown;
    return (
      <th className={className} aria-sort={active ? (sortDesc ? 'descending' : 'ascending') : undefined}>
        <button
          type="button"
          onClick={() => toggleSort(key)}
          className={`inline-flex items-center gap-1 transition-colors hover:text-fg ${active ? 'text-fg' : ''}`}
        >
          {label} <Icon size={13} />
        </button>
      </th>
    );
  };

  const topCpu = list[0];

  return (
    <>
      <div className="cells grid-cols-2 xl:grid-cols-4">
        <Figure ready={processes != null} label="Processus" value={String(total)} />
        <Figure ready={processes != null} label="En exécution (R)" value={String(running)} />
        <Figure ready={cpu != null} label="Threads" value={String(totalThreads)} />
        <Figure
          label={
            <>
              <span className="shrink-0">Le plus gourmand</span>
              {topCpu && (
                <span className="hidden truncate text-fg-3 sm:inline" title={topCpu.command}>
                  {topCpu.user}, PID {topCpu.pid}
                </span>
              )}
            </>
          }
          value={topCpu ? `${topCpu.cpu.toFixed(1)}%` : '—'}
          sub={topCpu && <span className="block truncate sm:hidden">{topCpu.command}</span>}
        />
      </div>

      <Band
        title="Processus actifs"
        hint={processes && count(filtered.length, 'affiché')}
        flush
        className="pb-0"
        actions={
          <>
            <Segmented
              label="État"
              value={stateFilter}
              onChange={setStateFilter}
              options={[
                { value: 'all', label: 'Tous' },
                ...(['R', 'S', 'D', 'Z'] as const).map((s) => ({
                  value: s,
                  label: STATE[s].label,
                  tone: STATE[s].tone,
                })),
              ]}
            />
            <SearchInput
              className="w-screen max-w-full sm:w-72"
              label="Filtrer les processus"
              value={query}
              onChange={setQuery}
              placeholder="PID, utilisateur, commande…"
            />
          </>
        }
      >
        <div className="tbl-fit">
          <table className="tbl">
            <thead>
              <tr>
                {sortHeader('pid', 'PID')}
                <th>Commande</th>
                <th className="hidden wide:table-cell">Utilisateur</th>
                <th className="hidden wide:table-cell">État</th>
                {sortHeader('cpu', 'CPU', 'num')}
                {sortHeader('memMB', 'Mémoire', `num ${NARROW_LAST}`)}
                <th className="num hidden wide:table-cell">Démarré</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const state = STATE[p.state] ?? { label: p.state, tone: 'off' as Tone };
                return (
                  <tr key={p.pid}>
                    <td className="text-fg-3">{p.pid}</td>
                    <td className="w-full min-w-20 max-w-0 wide:min-w-44">
                      <p className="truncate font-mono text-sm" title={p.command}>
                        {p.command}
                      </p>
                      <p className="truncate text-xs text-fg-2 wide:hidden">
                        {p.user}, {state.label}
                        {p.started && `, démarré ${p.started}`}
                      </p>
                    </td>
                    <td className="hidden whitespace-nowrap text-fg-2 wide:table-cell">{p.user}</td>
                    <td className="hidden whitespace-nowrap wide:table-cell">
                      <Status tone={state.tone}>{state.label}</Status>
                    </td>
                    <td className="num">
                      <span className="flex items-center justify-end gap-3">
                        <span className="hidden w-16 xl:block">
                          <TickMeter value={p.cpu} hue="cpu" severity={false} className="h-2.5" />
                        </span>
                        <span className="w-12 font-semibold">{p.cpu.toFixed(1)}%</span>
                      </span>
                    </td>
                    <td className={`num ${NARROW_LAST}`}>
                      <span className="flex items-center justify-end gap-3">
                        {totalMb > 0 && (
                          <span className="hidden w-16 xl:block">
                            <TickMeter value={(p.memMB / totalMb) * 100} hue="mem" severity={false} className="h-2.5" />
                          </span>
                        )}
                        <span className="w-16 font-semibold">
                          {p.memMB >= 1024 ? `${(p.memMB / 1024).toFixed(2)} GB` : `${p.memMB.toFixed(1)} MB`}
                        </span>
                      </span>
                    </td>
                    <td className="num hidden text-fg-2 wide:table-cell">{p.started}</td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-fg-2">
                    {list.length === 0 ? 'Chargement des processus…' : 'Aucun processus ne correspond.'}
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
