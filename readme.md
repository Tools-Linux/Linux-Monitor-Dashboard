# Linux-Monitor

**linux-monitor** is a Linux software designed to deeply monitor your machine’s status.  
It provides highly detailed information about the system, performance metrics, resource usage, and active processes.  
Thanks to a panel created specifically for this tool, reading and understanding the data is simple, clear, and user‑friendly.

## Pictures 

![Screenshot](asset/image.png)

![Screenshot](asset/image1.png)

![Screenshot](asset/image2.png)

## Functionalities

- Real‑time system monitoring — CPU, RAM, disk, network and processes
- Advanced system metrics — detailed kernel, I/O and hardware statistics
- Custom monitoring panels — clear, modern and easy‑to‑read interface
- Automatic background scanning — periodic checks of system activity
- Multi‑channel alerts — notifications when thresholds are exceeded:
  - Discord (webhook)
  - Telegram (bot + chat ID)
  - Email (SMTP)
  - HTTP Webhook
- Resource usage history — long‑term graphs and trends
- Process inspection — detailed view of active tasks and their consumption
- System health overview — global status with warnings and critical alerts
- Persistent configuration — settings and state stored in `data/`
- Lightweight footprint — optimized for minimal resource usage


## Installation rapide (API + Panel)

Exécutez cette commande sur votre serveur Linux (Debian/Ubuntu/Fedora) :

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash
```

Options utiles :
```bash
# Installer sur un port personnalisé (ex: 8080)
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --port 8080

# Désinstaller
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --uninstall
```

## Contributors

<a href="https://github.com/Tools-Linux/Linux-Monitor-Dashboard/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Tools-Linux/Linux-Monitor-Dashboard" />
</a>