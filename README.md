# Linux-Monitor Dashboard

> 🇫🇷 **Français** : [Lire la documentation en français (README.fr.md)](README.fr.md)

> **Modern, hardened, real-time web panel to monitor and administer your Linux servers (Proxmox, VPS, Raspberry Pi, dedicated servers).**

![Linux](https://img.shields.io/badge/OS-Linux%20(x64%20%7C%20ARM64)-FCC624?logo=linux&logoColor=black)
![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20TypeScript%20%2B%20Tailwind-61DAFB?logo=react&logoColor=black)
![.NET 11](https://img.shields.io/badge/Backend-ASP.NET%20Core%2011-512BD4?logo=dotnet&logoColor=white)
![SQLite](https://img.shields.io/badge/History-SQLite%20(30d)-003B57?logo=sqlite&logoColor=white)
![Org](https://img.shields.io/badge/Tools--Linux-Ecosystem-10B981?logo=github&logoColor=white)

**Linux-Monitor** pairs a fast web UI (**React / Vite / Tailwind**) with a lightweight API (**[Linux-Monitor-API](https://github.com/Tools-Linux/Linux-Monitor-API)** in .NET 11) running **100% locally** on your machine, with zero external cloud and zero telemetry.

---

## Table of Contents

- [Preview](#preview)
- [Full Feature Set](#full-feature-set)
- [Security & Privacy](#security--privacy)
- [OS Compatibility](#os-compatibility)
- [Install, Update & Remove (`install.sh`)](#install-update--remove-installsh)
- [First Login & Password](#first-login--password)
- [SSH CLI (`linux-monitor`)](#ssh-cli-linux-monitor)
- [Local Development](#local-development)
- [Contributing](#contributing)
- [Contributors](#contributors)

---

## Preview

![Overview](asset/image.png)

![Resource Details](asset/image1.png)

![Services & Logs](asset/image2.png)

---

## Full Feature Set

### Real-Time Monitoring & Persistent SQLite History
- **Overview**: real-time metrics via WebSocket (`/ws/dashboard`), circular gauges, sensor status, active services, and installed modules summary.
- **Persistent SQLite History (`1h / 24h / 7d / 30d`)**: retains CPU, RAM, Disk, Network, Load Average, and Temperature readings across reboots (31-day retention).
- **Interactive Charts**: precise hover tooltips with exact timestamps, zoom in/out/reset, **drag-to-zoom** directly on the curve, and automatic average/peak calculations.
- **Multi-Node & Dedicated NOC Screen**: manage multiple Linux servers from a single Master panel (read-only or full access), view cluster-wide pending updates, and display a dedicated **NOC / TV screen** (single server or Multi-Node wall).

### Dedicated Views
| View | What you get |
| --- | --- |
| **Processor (CPU)** | Global & per-core load, avg/max frequencies, governor, Load Average (`1m / 5m / 15m`) with health state, **User / System / I/O Wait / Steal** breakdown (ideal for Proxmox), temperature & power (W), Top 10 CPU processes, and hardware details (sockets, physical/logical cores, L2/L3 cache, **VT-x / AMD-V**). |
| **Memory (RAM)** | Multi-segment bar (Apps / Cache & Buffers / Free), RAM & Swap gauges, SQLite history, Top 10 RAM processes, and `/proc/meminfo` kernel details (Page Cache, Buffers, Slab, Shmem, Dirty pages, Active/Inactive, `vm.swappiness`, HugePages). |
| **Disks & Storage** | **All physical disks** (even unmounted), mounted partitions, read/write throughput (MB/s), temperature, **S.M.A.R.T. health (%)** with clear reliability indicator, **interactive largest-folders analyzer**, and **SQLite predictive disk exhaustion** (*"At this pace, `/` will be full in ~X days"*). |
| **Network & Firewall** | UP/DOWN interfaces, IP/MAC, live throughput & totals, **traffic anomaly detection** with Discord alerts, **listening ports** (`ss -tulpn` with native `/proc/net` fallback + PID/process + local vs network exposure), live **Ping & Latency** test (`1.1.1.1`, `8.8.8.8`, local gateway, or custom host), and **UFW Firewall** management. |
| **Services (`systemd`)** | Real-time status of active/inactive/failed units + `start`, `stop`, `restart` actions. |
| **Processes** | Active process table sortable by CPU, RAM, PID, user, and state. |
| **Logs & Account History** | Live `journalctl` / syslog stream + per-user command history (`bash`, `zsh`, `fish`, and `sudo`) with anti-symlink protection. |
| **Audit Log** | Persistent **read-only** audit log recording successful/failed logins (IP + timestamp), brute-force lockouts, service/module actions, updates, power actions, and detected sensitive commands. |
| **Official Modules (`Tools-Linux`)** | One-click install, update, and uninstall for **[Linux-monitor-SSH](https://github.com/Tools-Linux/Linux-monitor-SSH)**, **[Linux-Monitor-Backup](https://github.com/Tools-Linux/Linux-Monitor-Backup)**, **[Linux-Monitor-System-Updates](https://github.com/Tools-Linux/Linux-Monitor-System-Updates)**, **[Linux-Monitor-Docker](https://github.com/Tools-Linux/Linux-Monitor-Docker)**, and **[Linux-Monitor-Speedtest](https://github.com/Tools-Linux/Linux-Monitor-Speedtest)** — with integrated Discord alerts. |

### Administration & Discord Alerts
- **Linux System Updates (`apt`)**: displays pending packages and **security patches** on the Dashboard, with an expandable list and secure live `apt upgrade` runner.
- **Secure Power Actions & `reboot-required` indicator**: automatic detection of `/var/run/reboot-required` after kernel/glibc updates + **Reboot** / **Shutdown** buttons protected by admin password re-entry and explicit confirmation (`REBOOT` / `SHUTDOWN`).
- **Discord Alerts (Webhook Embeds)**:
  - **Resource thresholds**: CPU, RAM, Disk (fires once until usage drops below threshold), Temperature, failed `systemd` services, and Multi-Node offline/recovery alerts.
  - **Sensitive commands**: automatic detection across Linux accounts (12 built-in rules: `rm -rf`, `mkfs/dd`, `passwd`, `useradd`, `visudo`, `chmod 777`, `sudo su/-i`, `authorized_keys`, `curl | sh`, `ufw disable`, stopping `ssh/ssh-monitor`, `reboot`), custom keyword/Regex rules, and live test simulator.
  - **Module alerts**: dedicated Discord notifications in **System Updates**, **Speedtest** (with minimum Mbps threshold), and **Backup** (with optional per-module webhook URL).
  - **Daily Digest**: morning summary embed at your chosen time and **IANA timezone** (*Europe/Paris*, *America/Toronto*, *UTC*, etc.) with manual trigger.
- **First-Run Setup Wizard**: guided full-screen setup at first launch, **permanently locked to `404`** once completed.

---

## Security & Privacy

Linux-Monitor is built for production servers containing sensitive data:

| Protection | Details |
| --- | --- |
| **100% local & zero telemetry** | No system data leaves your server (only outbound calls: GitHub release checks and your own Discord Webhook if enabled). |
| **Mandatory authentication** | Panel stays locked until a password is set. **PBKDF2-SHA256** hashing (100,000 iterations + random salt), **HMAC-SHA256** signed `HttpOnly` + `SameSite=Lax` + `Secure` cookies, **anti-brute-force** lockout after 5 failures. |
| **Active sessions & instant revocation** | List all connected devices/IPs + **"Disconnect ALL sessions"** button that immediately rotates the server HMAC secret. |
| **Hardened browser headers** | Strict `Content-Security-Policy`: browser only executes local panel assets; self-hosted fonts with zero external requests. |
| **One-time protected setup** | Requires a root-only **setup code** on the server. Once configured, `/setup` is removed from the UI and `/api/setup/*` permanently returns **`404 Not Found`**. |
| **Zero injection & anti-ReDoS** | Strict command execution via `ArgumentList` (no intermediate shell), 100% parameterized SQLite queries, strict `ping` target validation, anti-ReDoS (`100 ms` Regex timeout), and symlink rejection on shell history files. |
| **Automatic secret redaction** | Passwords, tokens (`Bearer`, `password=`, `MYSQL_PWD`, webhook URLs…) are replaced with `[REDACTED]` before audit storage or Discord embeds. |
| **Restrictive permissions** | Data directory `chmod 700`; `auth.json`, `alerts.json`, `setup.json`, and `monitor.db` in `chmod 600`. Audit log is strictly **read-only**. |

---

## OS Compatibility

| Environment | Support | Notes |
| --- | --- | --- |
| **Debian 11/12/13, Ubuntu 20.04/22.04/24.04+, Proxmox VE, Raspberry Pi OS (64-bit)** | **Full (100%)** | Automatic `install.sh` + `systemd` + `apt upgrade` + `/var/run/reboot-required` + S.M.A.R.T. |
| **Fedora, Rocky Linux, AlmaLinux, RHEL** | **Partial** | `dnf` supported by `install.sh`; the `apt` card hides automatically. |
| **Arch Linux, Manjaro, openSUSE** | **Partial** | Works when `git`, `curl`, `jq`, `Node.js 18+`, and `.NET 11 SDK` are installed. |
| **Docker / LXC containers (without `systemd`)** | **Partial** | `/proc` & `/sys` metrics, `/proc/net` ports, ping, SQLite, audit, and Discord work; `systemd` controls fall back gracefully. |
| **Client browsers** | **All OS** | Accessible from Windows, macOS, Linux, iOS, and Android. |

---

## Install, Update & Remove (`install.sh`)

`install.sh` automatically deploys **[Linux-Monitor-API](https://github.com/Tools-Linux/Linux-Monitor-API)** (.NET 11) and **Linux-Monitor-Dashboard** (React) from the **latest GitHub Release** of each repository.

### Interactive Menu

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash
```

### Direct Commands

```bash
# Install from the latest GitHub releases
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --install

# Update to the latest GitHub releases (preserves /opt/linux-monitor/data and SQLite)
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --update

# Completely remove Linux-Monitor from the server
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --remove
```

Custom port option (default `5000`):

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --install --port 8080
```

---

## First Login & Password

The panel stays locked until an admin password is created. At the end of installation, the script prints a **setup code** required on first visit. To display it again:

```bash
sudo cat /opt/linux-monitor/data/setup-code
```

Forgot password:

```bash
sudo rm /opt/linux-monitor/data/auth.json
sudo linux-monitor restart
```

The panel will then ask for a new setup code and password while keeping all other settings.

> If the panel is behind a reverse proxy on **another** machine, declare its IP/CIDR via `TRUSTED_PROXIES` (see the [API documentation](https://github.com/Tools-Linux/Linux-Monitor-API#readme)).

---

## SSH CLI (`linux-monitor`)

Once installed, a dedicated CLI is available on the server:

```bash
linux-monitor version              # Show API & Panel versions
sudo linux-monitor update          # Update to latest releases (enables maintenance page during deploy)
sudo linux-monitor maintenance on  # Enable maintenance page and notify Discord
sudo linux-monitor maintenance off # Disable maintenance page and notify Discord
sudo linux-monitor remove          # Uninstall Linux-Monitor
linux-monitor status               # systemd service status
linux-monitor logs                 # Live service logs
```

---

## Local Development

```bash
# 1. Clone and run the API (.NET 11)
git clone https://github.com/Tools-Linux/Linux-Monitor-API.git
cd Linux-Monitor-API
PORT=5000 dotnet run --project Linux-Monitor-API/Linux-Monitor-API.csproj

# 2. Clone and run the Dashboard (Node.js 18+)
git clone https://github.com/Tools-Linux/Linux-Monitor-Dashboard.git
cd Linux-Monitor-Dashboard
npm install
npm run dev
```

Open `http://localhost:5173`. Production build:

```bash
npm run typecheck && npm run build
```

---

## Contributing

Contributions are welcome! Please read:
- [CONTRIBUTING.md](CONTRIBUTING.md) — Development setup, branch conventions (`dev`), and Pull Request checklist
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — Community standards
- [SECURITY.md](SECURITY.md) — Private vulnerability reporting

---

## Contributors

<a href="https://github.com/Tools-Linux/Linux-Monitor-Dashboard/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Tools-Linux/Linux-Monitor-Dashboard" />
</a>
