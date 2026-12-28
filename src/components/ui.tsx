import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Circle,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Search,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { splitUnit, type Level } from '../lib/format';
import { t } from '../lib/i18n';
import { LEVEL_INK } from '../lib/palette';

const getWaiting = () => t('common.waitingForReadings');

interface BandProps {
  title?: ReactNode;
  hint?: ReactNode;
  actions?: ReactNode;
  flush?: boolean;
  fill?: boolean;
  ready?: boolean;
  className?: string;
  children?: ReactNode;
}

export function Band({ title, hint, actions, flush, fill, ready = true, className = '', children }: BandProps) {
  return (
    <section className={`py-6 ${fill ? 'flex flex-col' : ''} ${className}`}>
      {(title || actions) && (
        <div
          className={`gutter flex flex-wrap items-start justify-between gap-x-6 gap-y-3 ${children ? 'mb-5' : ''}`}
        >
          <div className="min-w-0">
            {title && <h2 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-semibold">{title}</h2>}
            {hint && ready && <p className="mt-0.5 max-w-[75ch] text-sm text-fg-2">{hint}</p>}
          </div>
          {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children && (
        <div className={`${flush ? '' : 'gutter'} ${fill ? 'flex min-h-0 flex-1 flex-col' : ''}`}>
          {ready ? children : <Loading>{getWaiting()}</Loading>}
        </div>
      )}
    </section>
  );
}

interface FigureProps {
  label: ReactNode;
  value: string;
  sub?: ReactNode;
  tone?: Level;
  ready?: boolean;
  large?: boolean;
  children?: ReactNode;
}

export function Figure({ label, value, sub, tone = 'ok', ready = true, large, children }: FigureProps) {
  const [main, unit] = splitUnit(ready ? value : '—');
  return (
    <div className="flex flex-col">
      <div className="gutter py-5">
        <div className="flex min-h-[1.375rem] items-center justify-between gap-2 text-sm text-fg-2">{label}</div>
        <p className={`figure mt-1.5 ${large ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'} ${LEVEL_INK[ready ? tone : 'ok']}`}>
          {main}
          {unit && <span className="ml-1 text-[0.58em] font-medium leading-none tracking-normal text-fg-3">{unit}</span>}
        </p>
        {sub && <div className="mt-1 text-sm text-fg-2">{ready ? sub : getWaiting()}</div>}
      </div>
      {children && <div className={`mt-auto ${ready ? '' : 'invisible'}`}>{children}</div>}
    </div>
  );
}

export function FilterFigure({ active, onClick, ...figure }: FigureProps & { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`relative text-left transition-colors focus-visible:z-10 ${active ? 'bg-raised' : 'hover:bg-raised/60'}`}
    >
      {active && <span className="absolute inset-x-0 top-0 h-0.5 bg-fg" />}
      <Figure {...figure} />
    </button>
  );
}

export function Rate({ dir, children }: { dir: 'in' | 'out'; children: ReactNode }) {
  const Icon = dir === 'in' ? ArrowDown : ArrowUp;
  return (
    <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
      <Icon size={13} strokeWidth={2.4} className="shrink-0 self-center text-fg-3" aria-hidden />
      {children}
    </span>
  );
}

export function Facts({ rows }: { rows: Array<{ label: ReactNode; value: ReactNode }> }) {
  return (
    <dl>
      {rows.map((row, i) => (
        <div
          key={i}
          className="flex items-baseline justify-between gap-6 border-t border-line py-2.5 first:border-t-0 first:pt-0 last:pb-0"
        >
          <dt className="shrink-0 text-fg-2">{row.label}</dt>
          <dd className="min-w-0 break-words text-right font-medium">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function FactGrid({
  rows,
  className = 'grid-cols-2 sm:grid-cols-3',
}: {
  rows: Array<{ label: ReactNode; value: ReactNode; wide?: boolean }>;
  className?: string;
}) {
  return (
    <dl className={`grid gap-x-8 gap-y-5 ${className}`}>
      {rows.map((row, i) => (
        <div key={i} className={`min-w-0 ${row.wide ? 'col-span-2' : ''}`}>
          <dt className="text-sm text-fg-2">{row.label}</dt>
          <dd className="mt-0.5 break-words font-medium">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Stats({
  items,
  className = '',
}: {
  items: Array<{ label: ReactNode; value: string; tone?: Level }>;
  className?: string;
}) {
  return (
    <dl className={`flex flex-wrap gap-x-10 gap-y-4 ${className}`}>
      {items.map((item, i) => {
        const [main, unit] = splitUnit(item.value);
        return (
          <div key={i}>
            <dt className="text-sm text-fg-2">{item.label}</dt>
            <dd className={`figure mt-0.5 text-xl ${LEVEL_INK[item.tone ?? 'ok']}`}>
              {main}
              {unit && <span className="ml-0.5 text-sm font-medium tracking-normal text-fg-3">{unit}</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function Section({
  title,
  hint,
  actions,
  children,
}: {
  title: ReactNode;
  hint?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="gutter grid gap-x-14 gap-y-5 py-7 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div className="min-w-0">
        <h2 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-semibold">{title}</h2>
        {hint && <div className="mt-1 max-w-[60ch] text-sm text-fg-2">{hint}</div>}
        {actions && <div className="mt-4 flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="min-w-0 max-w-3xl">{children}</div>
    </section>
  );
}

export function SettingRow({ title, hint, children }: { title: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-line py-4 first:border-t-0 first:pt-0 last:pb-0">
      <div className="min-w-0 max-w-[60ch] flex-1 basis-56">
        <p className="font-medium">{title}</p>
        {hint && <p className="mt-0.5 text-sm text-fg-2">{hint}</p>}
      </div>
      <div className="flex max-w-full items-center gap-2">{children}</div>
    </div>
  );
}

const BUTTON_VARIANT = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof BUTTON_VARIANT;
  small?: boolean;
  icon?: LucideIcon;
  loading?: boolean;
}

export function Button({
  variant = 'secondary',
  small,
  icon: Icon,
  loading,
  disabled,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      className={`btn ${BUTTON_VARIANT[variant]} ${small ? 'btn-sm' : ''} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Loader2 size={15} className="animate-spin" /> : Icon && <Icon size={15} />}
      {children}
    </button>
  );
}

interface IconButtonProps extends Omit<ButtonProps, 'icon' | 'children'> {
  icon: LucideIcon;
  label: string;
}

export function IconButton({ icon: Icon, label, variant = 'ghost', small, loading, disabled, className = '', ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`btn btn-icon ${BUTTON_VARIANT[variant]} ${small ? 'btn-sm' : ''} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : <Icon size={16} />}
    </button>
  );
}

export function Confirm({
  question,
  confirmLabel = t('common.confirm'),
  danger,
  onConfirm,
  onCancel,
}: {
  question: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div role="group" className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm font-medium">{question}</span>
      <Button small variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
        {confirmLabel}
      </Button>
      <Button small variant="ghost" onClick={onCancel}>
        {t('common.cancel')}
      </Button>
    </div>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  count?: number;
  tone?: Tone;
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (value: T) => void;
  options: Array<SegmentOption<T>>;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-[10px] border border-line bg-well p-[3px]"
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[7px] px-2.5 text-sm font-medium transition-colors ${
              active ? 'bg-raised text-fg' : 'text-fg-2 hover:text-fg'
            }`}
          >
            {o.tone && <span className={`h-1.5 w-1.5 rounded-full ${TONE_DOT[o.tone]}`} />}
            {o.label}
            {o.count !== undefined && <span className="text-fg-3">{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function ChoiceCard({
  active,
  onClick,
  disabled,
  title,
  hint,
  children,
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  title: ReactNode;
  hint?: ReactNode;
  children?: ReactNode;
}) {
  const Mark = active ? CheckCircle2 : Circle;
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`flex flex-col rounded-xl border p-1.5 text-left transition-colors disabled:opacity-60 ${
        active ? 'border-fg bg-fg/[0.03]' : 'border-line-strong hover:border-fg-3'
      }`}
    >
      {children}
      <span className="flex items-start justify-between gap-3 px-2 pb-1.5 pt-2">
        <span className="min-w-0">
          <span className="block font-medium leading-tight">{title}</span>
          {hint && <span className="mt-1 block text-sm text-fg-2">{hint}</span>}
        </span>
        <Mark size={18} className={`shrink-0 ${active ? '' : 'text-fg-3'}`} />
      </span>
    </button>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-45 ${
        checked ? 'bg-fg' : 'bg-line-strong'
      }`}
    >
      <span
        className={`absolute left-1 top-1 h-4 w-4 rounded-full transition-transform duration-200 ${
          checked ? 'translate-x-4 bg-plane' : 'bg-fg-2'
        }`}
      />
    </button>
  );
}

export function Slider({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  display,
}: {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  label: ReactNode;
  display: string;
}) {
  const fill = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <label className="block">
      <span className="mb-2 flex items-baseline justify-between gap-4">
        <span className="font-medium">{label}</span>
        <span className="figure text-lg">{display}</span>
      </span>
      <input
        type="range"
        className="slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--fill': `${fill}%` } as React.CSSProperties}
      />
    </label>
  );
}

export function Field({
  label,
  hint,
  className = '',
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-sm text-fg-2">{hint}</span>}
    </label>
  );
}

interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  visible: boolean;
  onVisibleChange: (visible: boolean) => void;
}

export function PasswordInput({ visible, onVisibleChange, ...rest }: PasswordInputProps) {
  const Icon = visible ? EyeOff : Eye;
  return (
    <span className="relative block">
      <input type={visible ? 'text' : 'password'} placeholder="••••••••" className="input pr-10" {...rest} />
      <button
        type="button"
        aria-label={visible ? t('common.hidePassword') : t('common.showPassword')}
        onClick={() => onVisibleChange(!visible)}
        className="absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-fg-3 hover:bg-fg/10 hover:text-fg"
      >
        <Icon size={16} />
      </button>
    </span>
  );
}

export function Select({ className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={`relative block ${className}`}>
      <select className="input" {...rest}>
        {children}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-fg-3" />
    </span>
  );
}

interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  label: string;
}

export function SearchInput({ value, onChange, label, className = '', ...rest }: SearchInputProps) {
  return (
    <span className={`relative block ${className}`}>
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-3" />
      <input
        type="text"
        className="input pl-9 pr-9"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={t('common.clearSearch')}
          className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-md text-fg-3 hover:bg-fg/10 hover:text-fg"
        >
          <X size={14} />
        </button>
      )}
    </span>
  );
}

export type Tone = Level | 'off';

const TONE_DOT: Record<Tone, string> = { ok: 'bg-ok', warn: 'bg-warn', crit: 'bg-crit', off: 'bg-fg-3' };

export function Status({
  tone,
  pulse,
  className = '',
  children,
}: {
  tone: Tone;
  pulse?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-2 ${className}`}>
      <span className={`h-2 w-2 shrink-0 rounded-full ${TONE_DOT[tone]} ${pulse ? 'animate-pulseSoft' : ''}`} />
      <span className="truncate">{children}</span>
    </span>
  );
}

const TAG_TONE = {
  neutral: 'bg-fg/[0.07] text-fg-2',
  ok: 'bg-ok/[0.14] text-ok-ink',
  warn: 'bg-warn/[0.14] text-warn-ink',
  crit: 'bg-crit/[0.16] text-crit-ink',
};

export function Tag({
  tone = 'neutral',
  title,
  children,
}: {
  tone?: keyof typeof TAG_TONE;
  title?: string;
  children: ReactNode;
}) {
  return (
    <span
      title={title}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium tracking-normal ${TAG_TONE[tone]}`}
    >
      {children}
    </span>
  );
}

const NOTICE = {
  info: { icon: Info, box: 'border-line-strong bg-fg/[0.035]', band: 'bg-fg/[0.035]', ink: 'text-fg-2' },
  ok: { icon: CheckCircle2, box: 'border-ok/30 bg-ok/[0.08]', band: 'bg-ok/[0.08]', ink: 'text-ok' },
  warn: { icon: AlertTriangle, box: 'border-warn/30 bg-warn/[0.07]', band: 'bg-warn/[0.07]', ink: 'text-warn' },
  crit: { icon: XCircle, box: 'border-crit/35 bg-crit/[0.09]', band: 'bg-crit/[0.09]', ink: 'text-crit' },
};

interface NoticeProps {
  tone?: keyof typeof NOTICE;
  title?: ReactNode;
  icon?: LucideIcon;
  band?: boolean;
  actions?: ReactNode;
  onDismiss?: () => void;
  className?: string;
  children?: ReactNode;
}

export function Notice({ tone = 'info', title, icon, band, actions, onDismiss, className = '', children }: NoticeProps) {
  const style = NOTICE[tone];
  const Icon = icon ?? style.icon;
  return (
    <div
      role={tone === 'crit' ? 'alert' : 'status'}
      className={`flex flex-wrap items-center gap-x-4 gap-y-3 ${
        band ? `gutter py-3 ${style.band}` : `rounded-xl border px-4 py-3 ${style.box}`
      } ${className}`}
    >
      <div className="flex min-w-0 flex-1 basis-64 gap-3">
        <Icon size={17} className={`mt-[3px] shrink-0 ${style.ink}`} />
        <div className="min-w-0 max-w-[90ch] break-words">
          {title && <p className="font-semibold">{title}</p>}
          {children && <div className={title ? 'text-sm text-fg-2' : ''}>{children}</div>}
        </div>
      </div>
      {(actions || onDismiss) && (
        <div className="flex items-center gap-1.5">
          {actions}
          {onDismiss && <IconButton icon={X} label={t('common.hide')} small onClick={onDismiss} />}
        </div>
      )}
    </div>
  );
}

export function Empty({ icon: Icon, title, children }: { icon?: LucideIcon; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-6 py-14 text-center">
      {Icon && <Icon size={22} className="mb-1.5 text-fg-3" />}
      <p className="font-medium">{title}</p>
      {children && <div className="max-w-[52ch] text-sm text-fg-2">{children}</div>}
    </div>
  );
}

export function Loading({ children = t('common.loading') }: { children?: ReactNode }) {
  return (
    <div className="flex items-center justify-center gap-2.5 px-6 py-14 text-fg-2" role="status">
      <Loader2 size={17} className="animate-spin" />
      {children}
    </div>
  );
}

interface ModalProps {
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  keepOpen?: boolean;
  wide?: boolean;
  children: ReactNode;
}

const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled)';

export function Modal({ title, description, onClose, keepOpen, wide, children }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const body = ref.current?.querySelector('[data-modal-body]');
    (body?.querySelector<HTMLElement>(FOCUSABLE) ?? ref.current)?.focus();
    return () => previous?.focus();
  }, []);

  return createPortal(
    <div
      className="fixed inset-0 z-50 animate-fade overflow-y-auto bg-plane/80 backdrop-blur-sm"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
        if (e.key !== 'Tab' || !ref.current) return;
        const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent);
        const [first, last] = [items[0], items[items.length - 1]];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }}
    >
      <div
        className="grid min-h-full place-items-center p-4"
        onMouseDown={(e) => {
          if (!keepOpen && e.target === e.currentTarget) onClose();
        }}
      >
        <div
          ref={ref}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={`w-full animate-enter rounded-2xl border border-line-strong bg-sheet shadow-pop focus:outline-none ${
            wide ? 'max-w-4xl' : 'max-w-lg'
          }`}
        >
          <div className="flex items-start justify-between gap-4 border-b border-line py-4 pl-6 pr-4">
            <div className="min-w-0 pt-1">
              <h2 id={titleId} className="text-lg font-semibold">
                {title}
              </h2>
              {description && <p className="mt-0.5 text-sm text-fg-2">{description}</p>}
            </div>
            <IconButton icon={X} label={t('common.close')} onClick={onClose} />
          </div>
          <div data-modal-body className="px-6 py-5">
            {children}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
