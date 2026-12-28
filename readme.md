# Linux-Monitor Dashboard

> 🇫🇷 **Français** : [Lire la documentation en français (readme.fr.md)](readme.fr.md)

> **Modern, hardened, real-time web panel to monitor and administer your Linux servers (Proxmox, VPS, Raspberry Pi, dedicated servers).**

![Linux](https://img.shields.io/badge/OS-Linux%20(x64%20%7C%20ARM64)-FCC624?logo=linux&logoColor=black)
![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20TypeScript%20%2B%20Tailwind-61DAFB?logo=react&logoColor=black)
![.NET 11](https://img.shields.io/badge/Backend-ASP.NET%20Core%2011-512BD4?logo=dotnet&logoColor=white)
![SQLite](https://img.shields.io/badge/History-SQLite%20(30d)-003B57?logo=sqlite&logoColor=white)
![Org](https://img.shields.io/badge/Tools--Linux-Ecosystem-10B981?logo=github&logoColor=white)

**Linux-Monitor** combines a fast web interface (**React / Vite / Tailwind**) with a lightweight API (**[Linux-Monitor-API](https://github.com/Tools-Linux/Linux-Monitor-API)**, .NET 11). It runs **100% locally** on your machine, with no external cloud and no telemetry.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Security & Privacy](#security--privacy)
- [OS Compatibility](#os-compatibility)
- [Install, Update & Remove (`install.sh`)](#install-update--remove-installsh)
- [First Login & Password](#first-login--password)
- [SSH Commands (`linux-monitor`)](#ssh-commands-linux-monitor)
- [Languages](#languages)
- [Local Development](#local-development)
- [Contributors](#contributors)

---

## Overview

![Overview](asset/image.png)

![Resource details](asset/image1.png)

![Services & Logs](asset/image2.png)

---

## Features

### Real-Time Monitoring & Persistent SQLite History
- **Overview**: real-time metrics over WebSocket (`/ws/dashboard`), circular summaries, sensor status, active services, and a summary of installed modules.
- **Persistent SQLite history (`1h / 24h / 7d / 30d`)**: CPU, RAM, disk, network, Load Average, and temperature readings are kept even after a server reboot (31-day retention).
- **Interactive charts**: precise hover with the exact date and time, zoom in/out/reset, and **drag to zoom** directly on the curve, with averages and peaks computed automatically.

### Dedicated Pages
| Page | What you will find |
| --- | --- |
| **Processor (CPU)** | Global & per-core load, avg/max frequencies, governor, Load Average (`1m / 5m / 15m`) with its state (*Smooth / Busy / Saturated*), **User / System / I/O Wait / Steal** breakdown (ideal for Proxmox), temperature & power draw (W), top 10 CPU processes, and hardware details (sockets, physical/logical cores, L2/L3 cache, **VT-x / AMD-V** virtualization). |
| **Memory (RAM)** | Multi-segment bar (Applications / Cache & Buffers / Free), RAM & swap gauges, SQLite history, top 10 RAM processes, and `/proc/meminfo` kernel details (Page Cache, Buffers, Slab, Shmem, Dirty pages, Active/Inactive, `vm.swappiness`, HugePages). |
| **Disks & Storage** | **All physical disks** (even without a mounted volume), mounted partitions, read/write throughput (MB/s), temperature, **disk health (%)** from S.M.A.R.T. with a clear indicator when it is an estimate, an **interactive largest folders analyzer**, and an **SQLite-based disk space forecast** (*"At this rate, `/` will be full in ~X days"*). |
| **Network** | UP/DOWN interfaces, IP/MAC, live throughput & transferred totals, **traffic anomaly analysis** with optional Discord webhook alerts, **listening ports** (`ss -tulpn` with a native `/proc/net` fallback, PID/process, local vs. network exposure), and a live **ping & latency test** to `1.1.1.1`, `8.8.8.8`, the local gateway, or a custom host. |
| **`systemd` Services** | Real-time status of active/inactive/failed units, plus `start`, `stop`, and `restart` actions. |
| **Processes** | Active processes, sortable by CPU, RAM, PID, user, and state. |
| **Logs & Account Logs** | Live `journalctl` / syslog stream, plus the commands run by each Linux account (`bash`, `zsh`, `fish`, and `sudo`) with symlink protection. |
| **Audit Log** | Persistent **read-only** log of successful/failed logins (with IP and time), brute-force lockouts, service/module actions, updates, power actions, and detected sensitive commands. |
| **Modules (`Tools-Linux`)** | Module catalog with install, update, and removal. Includes **[SSH-Monitor](https://github.com/Tools-Linux/SSH-Monitor)** and **[Linux-Monitor-Backup](https://github.com/Tools-Linux/Linux-Monitor-Backup)**: daily/weekly backups that can be turned on or off, retention, archive export, manual runs, and restore from their own page in the side menu. |

### Administration & Discord Alerts
- **Linux system updates (`apt`)**: shows the number of pending packages and **security fixes** on the Dashboard, with an expandable list and a protected button that runs `apt upgrade` with real-time logs.
- **Protected power actions & `reboot-required` indicator**: detects `/var/run/reboot-required` after a kernel/glibc update. The **Reboot** / **Shut down** buttons require the administrator password again and an explicit confirmation (`REBOOT` / `SHUTDOWN`).
- **Discord alerts (Webhook Embeds)**:
  - **Resource thresholds**: CPU, RAM, disk, temperature, and failed `systemd` services (with a cooldown).
  - **Sensitive commands**: automatic detection on Linux accounts (12 built-in rules: `rm -rf`, `mkfs/dd`, `passwd`, `useradd`, `visudo`, `chmod 777`, `sudo su/-i`, `authorized_keys`, `curl | sh`, `ufw disable`, stopping `ssh/ssh-monitor`, `reboot`), custom rules (keyword or Regex), and a test simulator.
  - **Daily report (Daily Digest)**: a summary embed every morning, at the time and in the **time zone of your choice** (*Europe/Paris*, *Montreal*, *UTC*, etc.), with a button to send it right away.
  - **Alert language**: independent of the language of the panel, set in *Settings > Discord alerts*.
- **First-run setup wizard**: a full-screen, 7-step guide on the very first start (language, theme, administrator account, Discord, thresholds, sensitive commands, daily report, modules), **permanently locked with `404`** once finished.
- **Settings in 5 tabs**: *General* (theme and language), *Security* (with **active sessions** and instant global revocation), *Discord alerts*, *Sensitive commands*, and *Updates* (automatic `vX.Y.Z` detection + 1-click web update).

---

## Security & Privacy

Linux-Monitor is designed to run on servers that hold sensitive data:

| Protection | Details |
| --- | --- |
| **100% local & zero telemetry** | No system data is sent to a third-party server (the only outgoing requests are the GitHub release check and your own Discord webhook if enabled). |
| **Mandatory authentication** | The panel stays locked until a password exists. **PBKDF2-SHA256** hashing (100,000 iterations + random salt), **HMAC-SHA256** signed sessions in an `HttpOnly` + `SameSite=Lax` + `Secure` (HTTPS) cookie, and an **anti-brute-force** lockout after 5 failures (5 min). |
| **Active sessions & instant revocation** | List of every connected device/IP, plus a button that **logs out ALL sessions** by immediately regenerating the HMAC secret on the server. |
| **Protected browser** | `Content-Security-Policy`: the browser only runs the panel's own files. The session cannot be read from JavaScript, and fonts are bundled, with no call to Google. |
| **Protected, one-time setup** | The wizard requires a **setup code** that only root can read on the server. Once configured, `/setup` is removed from the UI and every `/api/setup/*` endpoint returns **`404 Not Found`**, so an existing configuration cannot be overwritten. |
| **Locked privileged actions** | Every action requires a valid session. `reboot`/`shutdown` also require the admin password + an explicit confirmation + an immediate Discord alert. |
| **Zero injection & anti-ReDoS** | System calls go strictly through `ArgumentList` (no intermediate shell), SQLite queries are 100% parameterized, `ping` targets are strictly validated, Regex has a `100 ms` timeout, and symbolic links are rejected for shell histories. |
| **Automatic secret masking** | Passwords and tokens (`Bearer`, `password=`, `MYSQL_PWD`, webhook URLs…) are automatically replaced with `[REDACTED]` before being stored in the audit log or sent to Discord. |
| **Restrictive permissions** | Data folder in `chmod 700`; `auth.json`, `alerts.json`, `setup.json`, and `monitor.db` in `chmod 600`. The audit log is **read-only** (no deletion endpoint). |

---

## OS Compatibility

| Environment | Support | Notes |
| --- | --- | --- |
| **Debian 11/12/13, Ubuntu 20.04/22.04/24.04+, Proxmox VE, Raspberry Pi OS (64-bit)** | **Full (100%)** | Automatic `install.sh` + `systemd` + `apt upgrade` + `/var/run/reboot-required` + S.M.A.R.T. |
| **Fedora, Rocky Linux, AlmaLinux, RHEL** | **Partial** | `dnf` is supported by `install.sh`; the `apt` card hides itself automatically. |
| **Arch Linux, Manjaro, openSUSE** | **Partial** | Works if `git`, `curl`, `jq`, `node 22+`, and the `.NET 11 SDK` are installed. |
| **Docker / LXC containers (without `systemd`)** | **Partial** | `/proc` & `/sys` metrics, ports via `/proc/net`, ping, SQLite, audit, and Discord work; `systemd` control runs in fallback mode. |
| **Client browsers** | **Any OS** | Accessible from Windows, macOS, Linux, iOS, and Android. |

---

## Install, Update & Remove (`install.sh`)

The `install.sh` script automatically deploys **[Linux-Monitor-API](https://github.com/Tools-Linux/Linux-Monitor-API)** (.NET 11) and **Linux-Monitor-Dashboard** (React) from the latest release of each GitHub repository. Versions are resolved independently, so the API and the Dashboard can have different numbers. A progress bar shows the main installation steps.

### Interactive Menu

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash
```

The menu offers install or update, in stable or beta, and removal.

### Direct Commands

```bash
# Install from the latest stable releases
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --install

# Install the latest beta pre-releases published on GitHub
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --install --beta

# Update to stable (keeps /opt/linux-monitor/data and SQLite)
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --update

# Update to beta
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --update --beta

# Completely remove Linux-Monitor from the server
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --remove
```

Custom port (default `5000`):

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --install --port 8080
```

---

## First Login & Password

The panel stays locked until a password exists. At the end of the installation, the script shows a **setup code**: the panel asks for it the first time you open it, then starts the wizard. To show it again:

```bash
sudo cat /opt/linux-monitor/data/setup-code
```

Forgot your password:

```bash
sudo rm /opt/linux-monitor/data/auth.json
sudo linux-monitor restart
```

The panel then asks for a new setup code and a new password. Your other settings are kept.

> If the panel goes through a reverse proxy installed on **another** machine, declare its address with `TRUSTED_PROXIES` (see the [API documentation](https://github.com/Tools-Linux/Linux-Monitor-API#readme)).

---

## SSH Commands (`linux-monitor`)

Once installed, a dedicated CLI is available on the server:

```bash
linux-monitor version     # Shows the API & panel versions (+ update detection)
sudo linux-monitor update # Updates with a progress bar, in maintenance mode meanwhile
sudo linux-monitor update --beta # Installs the latest pre-releases
sudo linux-monitor maintenance on  # Shows the maintenance page and notifies Discord
sudo linux-monitor maintenance off # Brings the panel back and notifies Discord
sudo linux-monitor remove # Uninstalls Linux-Monitor
linux-monitor status      # systemd service status
linux-monitor logs        # Live service logs
```

---

## Languages

The panel is available in **English** and **French**. On the first visit it follows the language of the browser, or English if that language is not available. You can change it at any time in *Settings > General*, on the login page, or at the start of the setup wizard. The choice is saved in the browser, and dates and times follow it.

System logs, service names, and audit log details are shown as they were recorded.

### Add a language

1. Copy `src/locales/en.json` to `src/locales/<code>.json`, where `<code>` is the language code (`es`, `de`, `pt-BR`…). The language appears in the selector on its own: there is no code to change.
2. Translate the texts. Keep the keys, the variables (`{count}`), and the tags (`<code>…</code>`) as they are.
3. Keys ending in `_one` and `_other` are plural forms. If your language has more of them, add the matching keys (`_few`, `_many`…).
4. Check your file:

   ```bash
   npm run check:locales
   ```

   It lists missing or unknown keys and variables that do not match. A missing text is shown in English in the panel.
5. Add the language to `TEXTS` in `maintenance.html`. This page is displayed while the panel is stopped, so it has its own texts.

Discord alerts and the setup code page of the server are translated in the [API repository](https://github.com/Tools-Linux/Linux-Monitor-API#languages). They stay in English until the language is added there.

---

## Local Development

```bash
# 1. Clone and start the API (.NET 11)
git clone https://github.com/Tools-Linux/Linux-Monitor-API.git
cd Linux-Monitor-API
PORT=5000 dotnet run --project Linux-Monitor-API/Linux-Monitor-API.csproj

# 2. Clone and start the Dashboard (Node.js 18+)
git clone https://github.com/Tools-Linux/Linux-Monitor-Dashboard.git
cd Linux-Monitor-Dashboard
npm install
npm run dev
```

Then open `http://localhost:5173`. On the first start, the panel asks for the setup code, which the API writes to `Linux-Monitor-API/bin/Debug/net11.0/data/setup-code`.

The development server is only reachable from your PC. To open it to the local network, only on a network you trust: `npm run dev -- --host`.

Production build:

```bash
npm run typecheck && npm run check:locales && npm run build
```

---

## Contributors

<a href="https://github.com/Tools-Linux/Linux-Monitor-Dashboard/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Tools-Linux/Linux-Monitor-Dashboard" />
</a>
