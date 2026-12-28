import { usageLevel } from '../lib/format';
import { t } from '../lib/i18n';
import { LEVEL_INK } from '../lib/palette';
import { TickMeter } from './Meters';

const getGauges = () =>
  [
    { key: 'cpu', label: 'CPU', hue: 'cpu' },
    { key: 'memory', label: 'RAM', hue: 'mem' },
    { key: 'disk', label: t('common.disk'), hue: 'disk' },
  ] as const;

interface ServerGaugesProps {
  cpu?: number | null;
  memory?: number | null;
  disk?: number | null;
  large?: boolean;
}

export function ServerGauges({ large, ...values }: ServerGaugesProps) {
  return (
    <div className={`grid grid-cols-3 ${large ? 'gap-6' : 'gap-5'}`}>
      {getGauges().map(({ key, label, hue }) => {
        const value = values[key];
        return (
          <div key={key} className="min-w-0">
            <div className={large ? '' : 'flex items-baseline justify-between gap-2'}>
              <p className="truncate text-sm text-fg-2">{label}</p>
              <p
                className={`figure ${large ? 'text-[max(1.75rem,2.8vw)] leading-[1.15]' : 'text-lg'} ${LEVEL_INK[usageLevel(value ?? 0)]}`}
              >
                {value != null ? `${Math.round(value)}%` : '—'}
              </p>
            </div>
            <TickMeter value={value ?? 0} hue={hue} className={large ? 'mt-2 h-[max(1rem,1.2vw)]' : 'mt-1.5 h-2.5'} />
          </div>
        );
      })}
    </div>
  );
}
