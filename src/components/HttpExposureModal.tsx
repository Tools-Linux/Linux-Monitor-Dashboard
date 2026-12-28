import { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Button, Modal, Notice } from './ui';

const DISMISS_KEY = 'lm_http_exposure_dismissed_until';
const DISMISS_MS = 24 * 60 * 60 * 1000;

function isLocalOrPrivateHost(rawHost: string): boolean {
  const host = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (host === 'localhost' || host === '::1' || host === '0.0.0.0') return true;
  if (
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.lan') ||
    host.endsWith('.home') ||
    host.endsWith('.internal') ||
    host.endsWith('.arpa')
  ) {
    return true;
  }

  // IPv6 link-local / ULA
  if (host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
    return true;
  }

  // IPv4 private / loopback / CGNAT (Tailscale) / link-local
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 169 && b === 254) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }

  // Single-label intranet hostname (no dot)
  if (!host.includes('.')) return true;

  return false;
}

export function isPublicHttpExposure(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location.protocol !== 'http:') return false;
  return !isLocalOrPrivateHost(window.location.hostname);
}

export function HttpExposureModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isPublicHttpExposure()) return;
    try {
      const until = Number(localStorage.getItem(DISMISS_KEY) || '0');
      if (until > Date.now()) return;
    } catch {
      // ignore storage errors
    }
    setOpen(true);
  }, []);

  if (!open) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://…';

  function dismissFor24h() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + DISMISS_MS));
    } catch {
      // ignore
    }
    setOpen(false);
  }

  return (
    <Modal
      keepOpen
      title="Instance exposée en HTTP sur Internet"
      description={`Vous accédez actuellement à Linux-Monitor via ${origin} sans chiffrement HTTPS.`}
      onClose={() => setOpen(false)}
    >
      <div className="space-y-4">
        <Notice tone="crit" icon={ShieldAlert} title="Votre instance comporte des risques de sécurité">
          En laissant ce panel en <strong>HTTP</strong> avec le port ouvert et accessible partout sur Internet, vos
          identifiants, cookies de session et actions d&apos;administration transitent en clair et peuvent être
          interceptés.
        </Notice>

        <div className="space-y-2 text-sm text-fg-2">
          <p className="font-medium text-fg">Recommandations pour sécuriser votre serveur :</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              Placez le panel derrière un <strong>reverse proxy HTTPS</strong> (Caddy, Nginx + Let&apos;s Encrypt) ou un{' '}
              <strong>Cloudflare Tunnel</strong>.
            </li>
            <li>
              Fermez le port direct dans le pare-feu (<code className="code">sudo ufw deny 5000</code>) ou limitez
              l&apos;accès à un VPN privé (WireGuard / Tailscale).
            </li>
            <li>
              Activez un mot de passe robuste dans <strong>Paramètres → Sécurité</strong>.
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={dismissFor24h}>
          Masquer pendant 24 h
        </Button>
        <Button variant="primary" onClick={() => setOpen(false)}>
          J&apos;ai compris
        </Button>
      </div>
    </Modal>
  );
}
