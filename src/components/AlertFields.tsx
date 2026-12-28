import { t } from '../lib/i18n';
import { formatCurrentTimeInTz, getTimeZoneOptions } from '../lib/timezones';
import { Field, Segmented, Select, Slider } from './ui';

interface Thresholds {
  cpu: number;
  memory: number;
  disk: number;
  temp: number;
}

const getThresholds = (): Array<{ key: keyof Thresholds; label: string; unit: string }> => [
  { key: 'cpu', label: t('common.processor'), unit: '%' },
  { key: 'memory', label: t('common.memory'), unit: '%' },
  { key: 'disk', label: t('common.disk'), unit: '%' },
  { key: 'temp', label: t('alerts.processorTemperature'), unit: '°C' },
];

export function ThresholdSliders({
  values,
  onChange,
}: {
  values: Thresholds;
  onChange: (change: Partial<Thresholds>) => void;
}) {
  return (
    <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
      {getThresholds().map(({ key, label, unit }) => (
        <Slider
          key={key}
          label={label}
          min={50}
          max={100}
          value={values[key]}
          display={`${values[key]}${unit}`}
          onChange={(value) => onChange({ [key]: value })}
        />
      ))}
    </div>
  );
}

export function CooldownSelect({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  return (
    <Select
      className="w-32"
      aria-label={t('common.delayBetweenTwoAlerts')}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    >
      {[1, 5, 15, 30, 60].map((minutes) => (
        <option key={minutes} value={minutes}>
          {minutes} min
        </option>
      ))}
    </Select>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');

export function DigestSchedule({
  timeZone,
  hour,
  minute,
  onTimeZone,
  onTime,
}: {
  timeZone: string;
  hour: number;
  minute: number;
  onTimeZone: (timeZone: string) => void;
  onTime: (hour: number, minute: number) => void;
}) {
  return (
    <div className="grid gap-x-6 gap-y-5 sm:grid-cols-[minmax(0,1fr)_12rem]">
      <Field label={t('alerts.timeZone')} hint={t('alerts.currentTime', { timeZone: formatCurrentTimeInTz(timeZone) })}>
        <Select value={timeZone} onChange={(e) => onTimeZone(e.target.value)}>
          {getTimeZoneOptions(timeZone).map((tz) => (
            <option key={tz.id} value={tz.id}>
              {tz.label}
            </option>
          ))}
        </Select>
      </Field>
      <div>
        <p className="mb-1.5 text-sm font-medium">{t('alerts.sendTime')}</p>
        <div className="mb-2 grid grid-cols-2 gap-2">
          <Select aria-label={t('alerts.hour')} value={hour} onChange={(e) => onTime(Number(e.target.value), minute)}>
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {t('alerts.hourOption', { pad: pad(h) })}
              </option>
            ))}
          </Select>
          <Select
            aria-label={t('alerts.minutes')}
            value={minute}
            onChange={(e) => onTime(hour, Number(e.target.value))}
          >
            {[0, 15, 30, 45].map((m) => (
              <option key={m} value={m}>
                {pad(m)}
              </option>
            ))}
          </Select>
        </div>
        <Segmented
          label={t('alerts.commonTimes')}
          value={minute === 0 ? String(hour) : ''}
          onChange={(h) => onTime(Number(h), 0)}
          options={[7, 8, 9].map((h) => ({ value: String(h), label: `${pad(h)}:00` }))}
        />
      </div>
    </div>
  );
}
