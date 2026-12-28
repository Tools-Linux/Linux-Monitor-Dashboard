/**
 * Badges vectoriels géométriques 100 % originaux (sans aucune image tierce ni logo sous licence/marque).
 * Détecte automatiquement la distribution Linux à partir de la chaîne OS renvoyée par l'API.
 */

interface OsSpec {
  id: string;
  label: string;
  accent: string;
  bg: string;
}

function detectOs(rawOs?: string | null): OsSpec {
  const s = (rawOs ?? '').toLowerCase();
  if (s.includes('ubuntu')) return { id: 'ubuntu', label: 'Ubuntu', accent: '#E95420', bg: 'rgba(233,84,32,0.16)' };
  if (s.includes('debian')) return { id: 'debian', label: 'Debian', accent: '#D70A53', bg: 'rgba(215,10,83,0.16)' };
  if (s.includes('arch') || s.includes('manjaro') || s.includes('endeavour'))
    return { id: 'arch', label: 'Arch Linux', accent: '#1793D1', bg: 'rgba(23,147,209,0.16)' };
  if (s.includes('fedora')) return { id: 'fedora', label: 'Fedora', accent: '#51A2DA', bg: 'rgba(81,162,218,0.16)' };
  if (s.includes('kali')) return { id: 'kali', label: 'Kali Linux', accent: '#367BF0', bg: 'rgba(54,123,240,0.16)' };
  if (s.includes('proxmox') || s.includes('pve'))
    return { id: 'proxmox', label: 'Proxmox', accent: '#E57000', bg: 'rgba(229,112,0,0.16)' };
  if (s.includes('alpine')) return { id: 'alpine', label: 'Alpine', accent: '#2D88C4', bg: 'rgba(45,136,196,0.16)' };
  if (s.includes('mint')) return { id: 'mint', label: 'Linux Mint', accent: '#69B53F', bg: 'rgba(105,181,63,0.16)' };
  if (s.includes('suse')) return { id: 'suse', label: 'openSUSE', accent: '#73BA25', bg: 'rgba(115,186,37,0.16)' };
  if (s.includes('rocky') || s.includes('alma') || s.includes('centos') || s.includes('red hat') || s.includes('rhel'))
    return { id: 'rhel', label: 'Enterprise Linux', accent: '#10B981', bg: 'rgba(16,185,129,0.16)' };
  if (s.includes('raspbian') || s.includes('raspberry'))
    return { id: 'rpi', label: 'Raspberry Pi OS', accent: '#C51A4A', bg: 'rgba(197,26,74,0.16)' };
  return { id: 'linux', label: 'Linux', accent: '#F59E0B', bg: 'rgba(245,158,11,0.15)' };
}

export function OsLogo({ os, size = 40 }: { os?: string | null; size?: number }) {
  const spec = detectOs(os);

  return (
    <span
      title={os || spec.label}
      aria-label={spec.label}
      className="inline-flex shrink-0 items-center justify-center rounded-xl border"
      style={{
        width: size,
        height: size,
        backgroundColor: spec.bg,
        borderColor: `${spec.accent}44`,
      }}
    >
      <svg
        width={Math.round(size * 0.62)}
        height={Math.round(size * 0.62)}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {spec.id === 'ubuntu' && (
          <>
            <circle cx="12" cy="12" r="6.5" stroke={spec.accent} strokeWidth="2.2" />
            <circle cx="12" cy="4" r="2.1" fill={spec.accent} />
            <circle cx="5.2" cy="16" r="2.1" fill={spec.accent} />
            <circle cx="18.8" cy="16" r="2.1" fill={spec.accent} />
          </>
        )}

        {spec.id === 'debian' && (
          <path
            d="M14.5 11.5C14.5 13 13.3 14 11.8 14C9.8 14 8.5 12.4 8.5 10.5C8.5 7.8 10.8 5.8 13.6 5.8C17.2 5.8 19.5 8.5 19.5 12.2C19.5 16.8 15.8 20 11 20C6.5 20 3.5 16.8 3.5 12.2C3.5 7 7.4 3.5 12.8 3.5"
            stroke={spec.accent}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        )}

        {spec.id === 'arch' && (
          <path
            d="M12 3L4.5 20H8.8L10.3 16.5H13.7L15.2 20H19.5L12 3ZM11.1 13.5L12 11.2L12.9 13.5H11.1Z"
            fill={spec.accent}
          />
        )}

        {spec.id === 'fedora' && (
          <>
            <rect x="4" y="4" width="16" height="16" rx="5" stroke={spec.accent} strokeWidth="2.2" />
            <path
              d="M9.5 16V10.5C9.5 8.8 10.8 7.5 12.5 7.5H15M9.5 12H14"
              stroke={spec.accent}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </>
        )}

        {spec.id === 'kali' && (
          <path
            d="M12 3L19 6.5V12.5C19 16.6 15.9 19.8 12 21C8.1 19.8 5 16.6 5 12.5V6.5L12 3ZM12 7.5L9.5 12.5H12L11 16.5L14.8 11.2H12.2L12 7.5Z"
            fill={spec.accent}
          />
        )}

        {spec.id === 'proxmox' && (
          <>
            <path d="M5 7L10 12L5 17" stroke={spec.accent} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M19 7L14 12L19 17" stroke={spec.accent} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}

        {spec.id === 'alpine' && (
          <path
            d="M3 18L9.5 7L14 14.5L16.5 10.5L21 18H3Z"
            stroke={spec.accent}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        )}

        {spec.id === 'mint' && (
          <>
            <path
              d="M5 12C5 7.6 8.6 4 13 4H19V11C19 15.4 15.4 19 11 19H5V12Z"
              stroke={spec.accent}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M9 14V9.5M9 11.5C9.8 10.2 11.5 10.2 12 11.5V14M12 11.5C12.8 10.2 14.5 10.2 15 11.5V14" stroke={spec.accent} strokeWidth="1.9" strokeLinecap="round" />
          </>
        )}

        {spec.id === 'suse' && (
          <>
            <circle cx="12" cy="12" r="8" stroke={spec.accent} strokeWidth="2.2" />
            <circle cx="14" cy="10.5" r="2.2" fill={spec.accent} />
            <path d="M7.5 14.5C9 16 11.5 16.5 15 15.5" stroke={spec.accent} strokeWidth="2" strokeLinecap="round" />
          </>
        )}

        {spec.id === 'rhel' && (
          <path
            d="M12 3.5L19.5 7.8V16.2L12 20.5L4.5 16.2V7.8L12 3.5Z"
            stroke={spec.accent}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        )}

        {spec.id === 'rpi' && (
          <>
            <circle cx="12" cy="8" r="2.4" fill={spec.accent} />
            <circle cx="8.5" cy="12.5" r="2.4" fill={spec.accent} />
            <circle cx="15.5" cy="12.5" r="2.4" fill={spec.accent} />
            <circle cx="12" cy="16.5" r="2.4" fill={spec.accent} />
          </>
        )}

        {spec.id === 'linux' && (
          <>
            <rect x="3.5" y="4.5" width="17" height="15" rx="3" stroke={spec.accent} strokeWidth="2.1" />
            <path d="M7.5 9.5L10.5 12L7.5 14.5M12.5 14.5H16.5" stroke={spec.accent} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </svg>
    </span>
  );
}
