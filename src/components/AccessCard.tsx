import type { ReactNode } from 'react';
import { PANEL_VERSION } from '../lib/apiService';
import { t } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import { LanguageSelect } from './LanguageSelect';

interface AccessCardProps {
  title: string;
  subtitle: string;
  down?: boolean;
  children: ReactNode;
}

export function AccessCard({ title, subtitle, down, children }: AccessCardProps) {
  const { settings, updateSettings, versionInfo } = useMonitor();

  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden px-4 py-10">
      <Skyline down={down} />

      <main className="w-full max-w-[25rem] animate-enter rounded-2xl border border-line-strong bg-sheet shadow-pop">
        <div className="p-6 sm:p-8">
          <div className="flex items-start justify-between">
            <img src="/logo-icon-dark.png" alt="Tools-Linux" className="-ml-2 h-14 w-14" />
            <LanguageSelect className="w-32" />
          </div>
          <h1 className="mt-5 text-2xl font-semibold">{title}</h1>
          <p className="mt-1 text-fg-2">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </div>

        <div className="border-t border-line px-6 py-3.5 text-xs text-fg-2 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Panel {PANEL_VERSION}
              {versionInfo?.api.current ? ` · API ${versionInfo.api.current}` : ''}
            </span>
            <a
              href="https://github.com/Tools-Linux"
              target="_blank"
              rel="noreferrer"
              className="text-fg-3 transition-colors hover:text-fg-2"
            >
              © 2026 Tools-Linux · MIT
            </a>
          </div>

          {/* Origine API personnalisée : montrer à quel serveur part le mot de passe, et pouvoir en sortir */}
          {settings.apiOrigin && (
            <p className="mt-1.5">
              {t('login.server')} <span className="break-all font-mono text-fg">{settings.apiOrigin}</span>
              <button type="button" onClick={() => updateSettings({ apiOrigin: '' })} className="link mt-0.5 block">
                {t('login.backToTheDefaultAddress')}
              </button>
            </p>
          )}
        </div>
      </main>
    </div>
  );
}

const BARS = Array.from({ length: 64 }, (_, i) =>
  Math.round(44 + 24 * Math.sin(i * 0.31 + 0.6) + 15 * Math.sin(i * 0.83 + 2) + 9 * Math.sin(i * 2.1))
);

function Skyline({ down }: { down?: boolean }) {
  return (
    <div
      aria-hidden
      className="absolute inset-x-0 bottom-0 -z-10 flex h-[46vh] items-end gap-1 px-1 sm:gap-1.5 sm:px-1.5"
    >
      {BARS.map((height, i) => (
        <div
          key={i}
          className={`ticks-v min-w-0 flex-1 animate-rise bg-line ${i % 2 ? 'hidden sm:block' : ''}`}
          style={{ height: `${down ? 3 : height}%`, animationDelay: `${i * 9}ms` }}
        />
      ))}
    </div>
  );
}
