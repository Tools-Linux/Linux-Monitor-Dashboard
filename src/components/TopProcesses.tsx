import type { ReactNode } from 'react';
import type { ProcessItem } from '../lib/apiService';
import { t } from '../lib/i18n';
import type { Route } from '../lib/router';
import { Band, Button } from './ui';

interface TopProcessesProps {
  title: string;
  processes: ProcessItem[];
  columns: Array<{ label: string; render: (p: ProcessItem) => ReactNode }>;
  navigate?: (r: Route) => void;
  className?: string;
}

export function TopProcesses({ title, processes, columns, navigate, className }: TopProcessesProps) {
  return (
    <Band
      className={className}
      title={title}
      flush
      actions={
        navigate && (
          <Button small onClick={() => navigate('processes')}>
            {t('processes.allProcesses')}
          </Button>
        )
      }
    >
      <div className="overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th>PID</th>
              <th>{t('common.process')}</th>
              <th>{t('common.user')}</th>
              {columns.map((c) => (
                <th key={c.label} className="num">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {processes.map((p) => (
              <tr key={p.pid}>
                <td className="text-fg-3">{p.pid}</td>
                <td className="w-full max-w-0 truncate font-mono text-sm" title={p.command}>
                  {p.command}
                </td>
                <td className="whitespace-nowrap text-fg-2">{p.user}</td>
                {columns.map((c) => (
                  <td key={c.label} className="num">
                    {c.render(p)}
                  </td>
                ))}
              </tr>
            ))}
            {processes.length === 0 && (
              <tr>
                <td colSpan={3 + columns.length} className="py-10 text-center text-fg-2">
                  {t('processes.waitingForProcesses')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Band>
  );
}
