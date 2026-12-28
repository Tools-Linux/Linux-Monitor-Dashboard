import { useEffect, useRef, useState } from 'react';
import { LogOut, Menu, Monitor, RefreshCw, X } from 'lucide-react';
import { t } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import { MOBILE_SHORTCUTS, navIcon, navLabel } from '../lib/nav';
import type { Route } from '../lib/router';
import { Brand, NavList, ServerSelect, VersionLink } from './Navigation';
import { Button, IconButton } from './ui';

interface MobileNavProps {
  route: Route;
  onOpenNocMode: () => void;
}

export function MobileNav({ route, onOpenNocMode }: MobileNavProps) {
  const { auth, logoutUser, refreshNow, isRefreshing } = useMonitor();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const inShortcuts = MOBILE_SHORTCUTS.includes(route);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const item = 'flex flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors';

  return (
    <div className="md:hidden">
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={t('nav.menu')}
          tabIndex={-1}
          className="fixed inset-0 z-40 flex animate-fade flex-col bg-plane focus:outline-none"
        >
          <div className="space-y-4 border-b border-line px-4 py-4">
            <div className="flex items-center justify-between gap-3">
              <Brand />
              <IconButton icon={X} label={t('nav.closeMenu')} onClick={close} />
            </div>
            <ServerSelect />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-4">
            <NavList route={route} onSelect={close} />
          </div>
          <div className="space-y-3 border-t border-line px-4 py-4">
            <div className="flex flex-wrap gap-2">
              <Button small icon={RefreshCw} loading={isRefreshing} onClick={() => void refreshNow()}>
                {t('common.refresh')}
              </Button>
              <Button
                small
                icon={Monitor}
                onClick={() => {
                  close();
                  onOpenNocMode();
                }}
              >
                {t('nav.tvScreen')}
              </Button>
              {auth.enabled && (
                <Button small icon={LogOut} onClick={() => void logoutUser()}>
                  {t('nav.logOut')}
                </Button>
              )}
            </div>
            <p className="text-xs text-fg-2">
              <VersionLink onSelect={close} />
            </p>
          </div>
        </div>
      )}

      <nav
        aria-label={t('nav.shortcuts')}
        className="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-5 border-t border-line bg-plane/95 backdrop-blur"
      >
        {MOBILE_SHORTCUTS.map((id) => {
          const Icon = navIcon(id);
          const active = route === id;
          return (
            <a
              key={id}
              href={`#/${id}`}
              aria-current={active ? 'page' : undefined}
              className={`${item} ${active ? 'text-fg' : 'text-fg-3'}`}
            >
              <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
              {id === 'dashboard' ? t('nav.home') : navLabel(id)}
            </a>
          );
        })}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className={`${item} ${inShortcuts ? 'text-fg-3' : 'text-fg'}`}
        >
          <Menu size={20} strokeWidth={inShortcuts ? 1.8 : 2.2} />
          {t('nav.menu')}
        </button>
      </nav>
    </div>
  );
}
