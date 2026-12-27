import type { ReactNode } from 'react';
import { PANEL_VERSION } from '../lib/apiService';
import { useMonitor } from '../lib/MonitorContext';

interface AccessCardProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

/** Cadre commun aux pages affichées avant d'entrer dans le panel. */
export function AccessCard({ title, subtitle, children }: AccessCardProps) {
  const { settings, updateSettings, versionInfo } = useMonitor();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md animate-slideIn">
        <div className="card p-7">
          <div className="flex flex-col items-center text-center">
            <div className="grid h-16 w-16 place-items-center overflow-hidden rounded-2xl bg-white p-1.5 shadow-md ring-1 ring-white/20">
              <img src="/logo-icon.png" alt="Tools-Linux" className="h-full w-full object-contain" />
            </div>
            <h1 className="mt-4 text-xl font-semibold text-white">{title}</h1>
            <p className="mt-1 text-xs text-ink-300">{subtitle}</p>
          </div>

          {children}
        </div>

        <p className="mt-4 text-center font-mono text-[11px] text-ink-500">
          Panel {PANEL_VERSION}
          {versionInfo?.api.current ? ` · API ${versionInfo.api.current}` : ''}
        </p>

        {/* Origine API personnalisée : montrer à quel serveur part le mot de passe, et pouvoir en sortir */}
        {settings.apiOrigin && (
          <p className="mt-2 text-center text-xs text-ink-300">
            Serveur : <span className="break-all font-mono text-ink-100">{settings.apiOrigin}</span>
            <button
              type="button"
              onClick={() => updateSettings({ apiOrigin: '' })}
              className="mt-1 block w-full text-brand-300 hover:underline"
            >
              Revenir à l&apos;adresse par défaut
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
