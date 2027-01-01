> 🇫🇷 **Français** : [Lire la documentation en français (README.fr.md)](README.fr.md)

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/logo-icon-dark.png">
  <img src="public/logo-icon.png" alt="Tools-Linux Logo" width="96">
</picture>

# Linux-Monitor

A self-hosted web panel to monitor and administer your Linux servers.

[![Latest release](https://img.shields.io/github/v/release/Tools-Linux/Linux-Monitor-Dashboard?label=version)](https://github.com/Tools-Linux/Linux-Monitor-Dashboard/releases)
[![CI](https://github.com/Tools-Linux/Linux-Monitor-Dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/Tools-Linux/Linux-Monitor-Dashboard/actions/workflows/ci.yml)
[![Docker GHCR](https://github.com/Tools-Linux/Linux-Monitor-Dashboard/actions/workflows/docker-publish.yml/badge.svg)](https://github.com/Tools-Linux/Linux-Monitor-Dashboard/pkgs/container/linux-monitor)
![Linux x64 & ARM64](https://img.shields.io/badge/Linux-x64%20%7C%20ARM64-FCC624?logo=linux&logoColor=black)
![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![.NET 11](https://img.shields.io/badge/.NET-11-512BD4?logo=dotnet&logoColor=white)

[Installation](#installation) · [Features](#features) · [Multiple Servers](#multiple-servers) · [Security](#security) · [Languages](#languages) · [Development](#development)

</div>

![Panel overview](asset/vue-d-ensemble.png)

Linux-Monitor runs directly on the machine being monitored: no cloud account to create, no telemetry. This repository contains the web interface. Metrics are served by [Linux-Monitor-API](https://github.com/Tools-Linux/Linux-Monitor-API), installed alongside it.

## Installation

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash
```

An interactive menu lets you install, update, or remove Linux-Monitor. The script also installs any missing dependencies (`git`, Node.js, .NET 11 SDK).

At the end, it displays the panel URL (`http://SERVER-IP:5000`) and a **setup code**. Open the URL, enter the code, and follow the wizard to create your account and configure alerts.

To display the setup code again:

```bash
sudo linux-monitor code
```

### Docker Compose (Recommended for Containers)

Download [`docker-compose.yml`](docker-compose.yml) and start the container:

```bash
curl -fsSLO https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/dev/docker-compose.yml
docker compose up -d
```

To read the first-run setup code from the container logs:

```bash
docker logs linux-monitor | grep -i -A2 "code"
```

### Docker Run (1-Line)

```bash
docker run -d \
  --name linux-monitor \
  --restart unless-stopped \
  --pid host \
  -p 5000:5000 \
  -e TZ=Europe/Paris \
  -v linux-monitor-data:/data \
  ghcr.io/tools-linux/linux-monitor:latest
```

*(Use `:dev` instead of `:latest` to test development builds from the `dev` branch. Mount `-v /var/run/docker.sock:/var/run/docker.sock:ro` if you want to enable the Docker Monitor module.)*

### Supported Systems

| System | Compatibility |
| --- | --- |
| Debian, Ubuntu, Proxmox VE, Raspberry Pi OS (64-bit) | Full |
| Fedora, Rocky Linux, AlmaLinux, RHEL | Partial: no system updates management |
| Arch Linux, openSUSE, and others | Partial: install `git`, `curl`, Node.js 18+, and .NET 11 SDK first |
| Containers without `systemd` | Partial: no service control, and the API must be started manually |

> [!IMPORTANT]
> .NET 11 requires an **x86-64-v2** or **ARM64** processor. On a Proxmox VM, select CPU type `x86-64-v2-AES` or `host`. `kvm64` is not supported.

### Non-Interactive Installation

Append an action and options to the command:

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --install --port 8080
```

| Option | Effect |
| --- | --- |
| `--install` | Installs the API and panel |
| `--update` | Updates while preserving your data |
| `--remove` | Removes Linux-Monitor. Add `--keep-data` to preserve your data |
| `--port <port>` | Changes the port (`5000` by default) |
| `--dir <folder>` | Changes the install directory (`/opt/linux-monitor` by default) |
| `--force` | Rebuilds even if already up to date |
| `--yes` | Skips confirmation prompts |

### Try the Beta

The beta tracks the `dev` branch of both the panel and the API. Avoid using it on critical production servers.

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/dev/install-dev.sh | sudo bash -s -- --update
```

Replace `--update` with `--install` for a fresh install. To switch back to the stable release:

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --update
```

## Features

### Monitor

- **Real-time overview**: CPU, memory, disks, network, and server health.
- **History** over 1 hour, 24 hours, 7 days, or 30 days, persisted across reboots.
- **CPU & memory**: per-core load, frequencies, temperature, RAM breakdown, top processes.
- **GPU**: load, video memory, and temperature when exposed by the driver.
- **Disks**: usage, throughput, S.M.A.R.T. health, largest folders, and estimated disk-full date.
- **Network & Firewall**: per-interface throughput, listening ports, ping test, traffic anomaly detection, and UFW firewall rules.
- **Logs**: live system logs and command history per Linux account.

### Act

- Start, stop, or restart any `systemd` service.
- Install APT updates and highlight security patches.
- Reboot or shut down the server after explicit confirmation and password verification.
- Manage **panel accounts & roles** (Admin, Operator, Viewer — independent of Linux accounts) and record team notes in the **Ops Log**.
- Update Linux-Monitor directly from the panel.

### Discord Alerts

- Threshold exceeded (CPU, memory, disk, temperature) or failed service.
- Sensitive command executed on the server, such as `rm -rf` or `useradd` (custom rules supported).
- Remote server offline, then back online.
- Daily summary report at your chosen time and timezone.
- Optional alerts from **System Updates**, **Speedtest**, **Backup**, and the **Ops Log**.

### Official Modules

Installable directly from the **Modules** page in the panel.

| Module | Purpose |
| --- | --- |
| [SSH Monitor](https://github.com/Tools-Linux/Linux-monitor-SSH) | Monitors SSH logins and alerts when an unauthorized IP connects |
| [Backup](https://github.com/Tools-Linux/Linux-Monitor-Backup) | Scheduled backups and archive restoration |
| [System Updates](https://github.com/Tools-Linux/Linux-Monitor-System-Updates) | Scheduled APT updates with automatic reboot only when required |
| [Docker](https://github.com/Tools-Linux/Linux-Monitor-Docker) | Container status, resource usage, live logs, and start/stop/restart |
| [Speedtest](https://github.com/Tools-Linux/Linux-Monitor-Speedtest) | On-demand or scheduled internet speed tests with history |

## Multiple Servers

A single panel, the **Master**, can monitor and control other machines, called **nodes**.

![Servers page](asset/serveurs.png)

1. Install Linux-Monitor on the machine you want to add.
2. On that machine, open **Servers**, enable **Node Agent mode**, and copy the displayed key.
3. On the Master, open **Servers**, click **Add a node**, and enter its URL and key.

Each node controls what the Master is allowed to do: **read-only** or **full control**. You can also restrict access to specific IP addresses.

### NOC Supervision Screen

The monitor icon at the top of the panel opens a full-screen view designed for a TV or secondary display. It shows either a single server in detail or all your servers side by side, with a configurable refresh cadence.

![NOC supervision screen](asset/ecran-noc.png)

## Mobile-Friendly

Every page adapts cleanly to small screens.

<p align="center">
  <img src="asset/telephone-accueil.png" alt="Mobile overview" width="30%">
  <img src="asset/telephone-disques.png" alt="Mobile disks" width="30%">
  <img src="asset/telephone-services.png" alt="Mobile services" width="30%">
</p>

## Commands

```bash
linux-monitor version                # installed versions
linux-monitor status                 # service status
sudo linux-monitor logs              # live logs
sudo linux-monitor restart           # restart (start and stop also available)
sudo linux-monitor update            # update to latest release
sudo linux-monitor maintenance on    # enable maintenance page (off to disable)
sudo linux-monitor code              # display setup code again
sudo linux-monitor remove            # remove Linux-Monitor
```

### Forgot Password

```bash
sudo rm /opt/linux-monitor/data/auth.json
sudo linux-monitor restart
sudo linux-monitor code
```

The panel will prompt for this new setup code and a new password. All other settings are preserved.

## Security

- **Mandatory authentication.** The panel stays locked until a password exists. After 5 failed attempts, access is locked for 5 minutes.
- **Passwords never stored in plaintext** (PBKDF2-SHA256), and sessions stored in an `HttpOnly` cookie unreadable by JavaScript.
- **Visible & revocable sessions** from Settings, individually or all at once.
- **Read-only Audit Log** recording logins and actions. Cannot be wiped from the panel.
- **Automatic secret redaction**: passwords and tokens spotted in commands are hidden before being logged or sent to Discord.

Your data stays on your servers. Outbound requests only contact GitHub (releases and modules), APT repositories (system updates), Discord if enabled, Cloudflare if Speedtest is used, and hosts you explicitly ping.

> [!WARNING]
> The panel listens over HTTP on all interfaces. To expose it over the Internet, place it behind a VPN or an HTTPS reverse proxy. If that proxy runs on another machine, declare it via `TRUSTED_PROXIES` as explained in the [API documentation](https://github.com/Tools-Linux/Linux-Monitor-API#environment-variables--storage).

## Languages

The panel is available in **English** and **French**. On the first visit it follows the language of the browser, or English if that language is not available. You can change it in **Settings > General**, on the login page, or at the start of the setup wizard. Dates and times follow it. The language of the alerts is separate and saved on the server, in **Settings > Alerts & Channels**.

System logs, service names, and audit log details are shown as they were recorded.

### Add a Language

1. Copy `src/locales/en.json` to `src/locales/<code>.json`, where `<code>` is the language code (`es`, `de`, `pt-BR`…). The language appears in the selector on its own: there is no code to change.
2. Translate the texts. Keep the keys, the variables (`{count}`), and the tags (`<code>…</code>`) as they are.
3. Keys ending in `_one` and `_other` are plural forms. If your language has more of them, add the matching keys (`_few`, `_many`…).
4. Run `npm run check:locales`. It lists missing or unknown keys and variables that do not match. A missing text is shown in English in the panel.
5. Add the language to `TEXTS` in `maintenance.html`. This page is displayed while the panel is stopped, so it has its own texts.

Alerts and the setup code page of the server are translated in the [API repository](https://github.com/Tools-Linux/Linux-Monitor-API#languages). They stay in English until the language is added there.

## Development

Requires Node.js 18+ and the .NET 11 SDK.

Start the API:

```bash
git clone https://github.com/Tools-Linux/Linux-Monitor-API.git
cd Linux-Monitor-API
PORT=5000 dotnet run --project Linux-Monitor-API/Linux-Monitor-API.csproj
```

Then, in another terminal, start the panel:

```bash
git clone https://github.com/Tools-Linux/Linux-Monitor-Dashboard.git
cd Linux-Monitor-Dashboard
npm install
npm run dev
```

Open `http://localhost:5173`. The setup code is located in `Linux-Monitor-API/bin/Debug/net11.0/data/setup-code` inside the API folder.

Before submitting a change:

```bash
npm run typecheck
npm run check:locales
npm run build
```

The UI is built with React, TypeScript, and Tailwind CSS. Pages live in `src/pages`, shared components in `src/components`, and API calls in `src/lib/apiService.ts`.

## Contributing

Found a bug or have an idea? [Open an issue](https://github.com/Tools-Linux/Linux-Monitor-Dashboard/issues) with your OS, Linux-Monitor version, and a screenshot if possible. Pull requests target the `dev` branch.

Please read [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md).

<a href="https://github.com/Tools-Linux/Linux-Monitor-Dashboard/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Tools-Linux/Linux-Monitor-Dashboard" alt="Contributors">
</a>

<a href="https://www.star-history.com/?repos=tools-linux%2Flinux-monitor-dashboard&type=date&legend=top-left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=tools-linux/linux-monitor-dashboard&type=date&theme=dark&legend=top-left">
    <img src="https://api.star-history.com/chart?repos=tools-linux/linux-monitor-dashboard&type=date&legend=top-left" alt="Star History">
  </picture>
</a>
---

## License

Copyright © 2026 **Tools-Linux**. Licensed under the [MIT License](LICENSE).
