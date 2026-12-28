import { useEffect, useState } from 'react';

export type Route =
  | 'dashboard'
  | 'nodes'
  | 'cpu'
  | 'memory'
  | 'gpu'
  | 'services'
  | 'disks'
  | 'processes'
  | 'network'
  | 'firewall'
  | 'logs'
  | 'accountLogs'
  | 'audit'
  | 'modules'
  | 'ssh-monitor'
  | 'backup-restore'
  | 'system-updates'
  | 'docker-monitor'
  | 'speedtest'
  | 'disk-cleaner'
  | 'fail2ban'
  | 'admin'
  | 'settings';

const ROUTES: Route[] = [
  'dashboard',
  'nodes',
  'cpu',
  'memory',
  'gpu',
  'services',
  'disks',
  'processes',
  'network',
  'firewall',
  'logs',
  'accountLogs',
  'audit',
  'modules',
  'ssh-monitor',
  'backup-restore',
  'system-updates',
  'docker-monitor',
  'speedtest',
  'disk-cleaner',
  'fail2ban',
  'admin',
  'settings',
];

function parseHash(): Route {
  const h = window.location.hash.replace(/^#\/?/, '').split('/')[0] as Route;
  return ROUTES.includes(h) ? h : 'dashboard';
}

export function useRouter() {
  const [route, setRoute] = useState<Route>(parseHash);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = (r: Route) => {
    window.location.hash = `/${r}`;
  };

  return { route, navigate };
}
