import { t } from '../lib/i18n';
import { ChoiceCard } from './ui';

type Theme = 'dark' | 'midnight';

const getThemes = (): Array<{ id: Theme; name: string; hint: string }> => [
  { id: 'dark', name: t('common.dark'), hint: t('theme.neutralGrey') },
  { id: 'midnight', name: t('common.midnight'), hint: t('theme.midnightBlue') },
];

export function ThemePicker({ value, onChange }: { value: Theme; onChange: (theme: Theme) => void }) {
  return (
    <div role="group" aria-label={t('theme.theme')} className="grid max-w-md grid-cols-2 gap-3">
      {getThemes().map((theme) => (
        <ChoiceCard
          key={theme.id}
          active={theme.id === value}
          onClick={() => onChange(theme.id)}
          title={theme.name}
          hint={theme.hint}
        >
          <span data-theme={theme.id} aria-hidden className="flex h-24 gap-1.5 rounded-lg bg-plane p-1.5">
            <span className="flex w-7 flex-col gap-1.5 px-1 pt-1.5">
              <span className="h-1 rounded-full bg-fg" />
              <span className="h-1 rounded-full bg-line-strong" />
              <span className="h-1 rounded-full bg-line-strong" />
              <span className="h-1 rounded-full bg-line-strong" />
            </span>
            <span className="flex flex-1 flex-col justify-between rounded-md border border-line bg-sheet p-2">
              <span className="h-1 w-1/2 rounded-full bg-fg" />
              <span className="space-y-1.5">
                <span className="ticks block h-2 w-4/5 bg-cpu" />
                <span className="ticks block h-2 w-3/5 bg-mem" />
                <span className="ticks block h-2 w-2/5 bg-disk" />
              </span>
            </span>
          </span>
        </ChoiceCard>
      ))}
    </div>
  );
}
