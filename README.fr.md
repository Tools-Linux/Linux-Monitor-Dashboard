# Linux-Monitor Dashboard

> 🇬🇧 **English**: [Read the English documentation (README.md)](README.md)

> **Panel web moderne, ultra-sécurisé et temps réel pour superviser et administrer vos serveurs Linux (Proxmox, VPS, Raspberry Pi, serveurs dédiés).**

![Linux](https://img.shields.io/badge/OS-Linux%20(x64%20%7C%20ARM64)-FCC624?logo=linux&logoColor=black)
![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20TypeScript%20%2B%20Tailwind-61DAFB?logo=react&logoColor=black)
![.NET 11](https://img.shields.io/badge/Backend-ASP.NET%20Core%2011-512BD4?logo=dotnet&logoColor=white)
![SQLite](https://img.shields.io/badge/Historique-SQLite%20(30j)-003B57?logo=sqlite&logoColor=white)
![Org](https://img.shields.io/badge/Tools--Linux-Écosystème-10B981?logo=github&logoColor=white)

**Linux-Monitor** combine une interface web fluide (**React / Vite / Tailwind**) et une API légère (**[Linux-Monitor-API](https://github.com/Tools-Linux/Linux-Monitor-API)** en .NET 11) fonctionnant **100 % en local** sur votre machine, sans aucun cloud externe ni télémétrie.

---

## Sommaire

- [Aperçu](#aperçu)
- [Fonctionnalités complètes](#fonctionnalités-complètes)
- [Sécurité & Confidentialité](#sécurité--confidentialité)
- [Compatibilité OS](#compatibilité-os)
- [Installation, Mise à jour & Suppression (`install.sh`)](#installation-mise-à-jour--suppression-installsh)
- [Première connexion & mot de passe](#première-connexion--mot-de-passe)
- [Commandes SSH (`linux-monitor`)](#commandes-ssh-linux-monitor)
- [Développement local](#développement-local)
- [Contribuer](#contribuer)
- [Contributeurs](#contributeurs)

---

## Aperçu

![Vue d'ensemble](asset/image.png)

![Détails ressources](asset/image1.png)

![Services & Journaux](asset/image2.png)

---

## Fonctionnalités complètes

### Supervision temps réel & Historique persistant SQLite
- **Vue d'ensemble** : métriques temps réel par WebSocket (`/ws/dashboard`), synthèses circulaires, statut des capteurs, services actifs et résumé des modules installés.
- **Historique persistant SQLite (`1h / 24h / 7j / 30j`)** : conservation des relevés CPU, RAM, Disque, Réseau, Load Average et Température même après un redémarrage du serveur (rétention 31 jours).
- **Graphiques interactifs** : survol précis avec date/heure exacte, zoom avant/arrière/reset et **zoom par glisser-déposer** directement sur la courbe, avec calcul automatique des moyennes et pics.
- **Multi-Nodes & Écran NOC dédié** : pilotez plusieurs serveurs Linux depuis un Master (lecture seule ou accès complet), consultez le bilan global des mises à jour et affichez un **écran NOC / TV** (vue serveur ou mur Multi-Nodes).

### Catégories dédiées
| Catégorie | Ce que vous y trouvez |
| --- | --- |
| **Processeur (CPU)** | Charge globale & par cœur, fréquences moy./max, governor, Load Average (`1m / 5m / 15m`) avec état, répartition **User / System / I/O Wait / Steal** (idéal Proxmox), température & consommation (W), Top 10 processus CPU et fiche matérielle (sockets, cœurs physiques/logiques, cache L2/L3, **VT-x / AMD-V**). |
| **Mémoire RAM** | Barre multi-segments (Applications / Cache & Buffers / Libre brut), jauges RAM & Swap, historique SQLite, Top 10 processus RAM et détails noyau `/proc/meminfo` (Page Cache, Buffers, Slab, Shmem, Pages Dirty, Active/Inactive, `vm.swappiness`, HugePages). |
| **Disques & Stockage** | **Tous les disques physiques** (même sans volume monté), partitions montées, débits lecture/écriture (MB/s), température, **santé disque (%)** via S.M.A.R.T. avec indicateur de fiabilité, **analyseur interactif des plus gros dossiers** et **espace disque prédictif SQLite**. |
| **Réseau & Pare-feu** | Interfaces UP/DOWN, IP/MAC, débits instantanés & totaux transférés, **analyse des anomalies de trafic** avec alertes Discord, **ports ouverts en écoute** (`ss -tulpn` + repli natif `/proc/net` + PID/processus), **test Ping & Latence** en direct et gestion du **pare-feu UFW**. |
| **Services `systemd`** | Statut temps réel des unités actives/inactives/en échec + actions `start`, `stop`, `restart`. |
| **Processus** | Liste des processus actifs triables par CPU, RAM, PID, utilisateur et état. |
| **Journaux & Logs comptes** | Flux en direct `journalctl` / syslog + historique des commandes exécutées par compte Linux (`bash`, `zsh`, `fish` et `sudo`) avec protection anti-symlink. |
| **Journal d'audit** | Journal persistant en **lecture seule** enregistrant connexions réussies/échouées (+ IP + heure), blocages brute-force, actions services/modules, mises à jour, alimentation et commandes sensibles détectées. |
| **Modules (`Tools-Linux`)** | Installation, mise à jour et suppression en 1 clic pour **[Linux-monitor-SSH](https://github.com/Tools-Linux/Linux-monitor-SSH)**, **[Linux-Monitor-Backup](https://github.com/Tools-Linux/Linux-Monitor-Backup)**, **[Linux-Monitor-System-Updates](https://github.com/Tools-Linux/Linux-Monitor-System-Updates)**, **[Linux-Monitor-Docker](https://github.com/Tools-Linux/Linux-Monitor-Docker)** et **[Linux-Monitor-Speedtest](https://github.com/Tools-Linux/Linux-Monitor-Speedtest)** — avec alertes Discord intégrées. |

### Administration & Alertes Discord
- **Mises à jour système Linux (`apt`)** : affiche le nombre de paquets en attente et les **correctifs de sécurité** sur le Dashboard, avec bouton sécurisé pour lancer `apt upgrade` en direct.
- **Actions d'alimentation sécurisées & indicateur `reboot-required`** : détection automatique de `/var/run/reboot-required` + boutons **Redémarrer** / **Éteindre** protégés par mot de passe administrateur et confirmation explicite (`REBOOT` / `SHUTDOWN`).
- **Alertes Discord (Webhook Embed)** : seuils ressources (CPU, RAM, Disque 1x par dépassement, Température, services, Nodes hors ligne/de retour), **commandes sensibles** (12 règles intégrées + Regex personnalisées), **alertes des modules** (System Updates, Speedtest, Backup) et **rapport quotidien (Daily Digest)** avec choix du fuseau horaire.
- **Assistant de première configuration** : parcours guidé au premier démarrage, **verrouillé définitivement en `404`** une fois terminé.

---

## Sécurité & Confidentialité

| Protection | Détail |
| --- | --- |
| **100 % local & zéro télémétrie** | Aucune donnée système n'est envoyée vers un serveur tiers (seules requêtes sortantes : vérification des releases GitHub et votre propre Webhook Discord si activé). |
| **Authentification obligatoire** | Hashage **PBKDF2-SHA256** (100 000 itérations + sel aléatoire), sessions signées **HMAC-SHA256** en cookie `HttpOnly` + `SameSite=Lax` + `Secure` (HTTPS), verrouillage **anti-brute-force** après 5 échecs. |
| **Sessions actives & révocation instantanée** | Liste de tous les appareils/IP connectés + bouton **« Déconnecter TOUTES les sessions »** qui régénère immédiatement le secret HMAC côté serveur. |
| **Setup initial protégé, à usage unique** | Exige un **code d'installation** lisible uniquement par root. Une fois configuré, `/setup` est supprimé et `/api/setup/*` renvoie **`404 Not Found`**. |
| **Zéro injection & anti-ReDoS** | Exécution via `ArgumentList` (aucun shell intermédiaire), requêtes SQLite paramétrées, protection anti-ReDoS (`100 ms`), rejet des liens symboliques et masquage automatique des secrets (`[REDACTED]`). |
| **Permissions restrictives** | Dossier de données en `chmod 700` ; fichiers sensibles et `monitor.db` en `chmod 600`. Journal d'audit en **lecture seule**. |

---

## Compatibilité OS

| Environnement | Support | Remarques |
| --- | --- | --- |
| **Debian 11/12/13, Ubuntu 20.04/22.04/24.04+, Proxmox VE, Raspberry Pi OS (64-bit)** | **Complet (100 %)** | `install.sh` automatique + `systemd` + `apt upgrade` + `/var/run/reboot-required` + S.M.A.R.T. |
| **Fedora, Rocky Linux, AlmaLinux, RHEL** | **Partiel** | `dnf` supporté par `install.sh` ; la carte `apt` se masque automatiquement. |
| **Arch Linux, Manjaro, openSUSE** | **Partiel** | Fonctionne si `git`, `curl`, `jq`, `Node.js 18+` et `.NET 11 SDK` sont installés. |
| **Conteneurs Docker / LXC (sans `systemd`)** | **Partiel** | Métriques `/proc` & `/sys`, ports via `/proc/net`, ping, SQLite, audit et Discord fonctionnent. |
| **Navigateurs clients** | **Tous OS** | Accessible depuis Windows, macOS, Linux, iOS et Android. |

---

## Installation, Mise à jour & Suppression (`install.sh`)

Le script `install.sh` déploie automatiquement **[Linux-Monitor-API](https://github.com/Tools-Linux/Linux-Monitor-API)** (.NET 11) et **Linux-Monitor-Dashboard** (React) depuis la **dernière release GitHub** de chaque dépôt.

### Menu interactif

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash
```

### Commandes directes

```bash
# Installer depuis les dernières releases GitHub
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --install

# Mettre à jour vers les dernières releases (conserve /opt/linux-monitor/data et SQLite)
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --update

# Supprimer complètement Linux-Monitor du serveur
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --remove
```

Option de port personnalisé (défaut `5000`) :

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --install --port 8080
```

---

## Première connexion & mot de passe

Le panel reste bloqué tant qu'aucun mot de passe n'existe. À la fin de l'installation, le script affiche un **code d'installation**. Pour le réafficher :

```bash
sudo cat /opt/linux-monitor/data/setup-code
```

Mot de passe oublié :

```bash
sudo rm /opt/linux-monitor/data/auth.json
sudo linux-monitor restart
```

---

## Commandes SSH (`linux-monitor`)

```bash
linux-monitor version              # Affiche la version de l'API & du Panel
sudo linux-monitor update          # Met à jour vers la dernière release (active la maintenance)
sudo linux-monitor maintenance on  # Affiche la page de maintenance et notifie Discord
sudo linux-monitor maintenance off # Réactive le panel et notifie Discord
sudo linux-monitor remove          # Désinstalle Linux-Monitor
linux-monitor status               # Statut du service systemd
linux-monitor logs                 # Logs en direct du service
```

---

## Développement local

```bash
# 1. Cloner et lancer l'API (.NET 11)
git clone https://github.com/Tools-Linux/Linux-Monitor-API.git
cd Linux-Monitor-API
PORT=5000 dotnet run --project Linux-Monitor-API/Linux-Monitor-API.csproj

# 2. Cloner et lancer le Dashboard (Node.js 18+)
git clone https://github.com/Tools-Linux/Linux-Monitor-Dashboard.git
cd Linux-Monitor-Dashboard
npm install
npm run dev
```

Build de production :

```bash
npm run typecheck && npm run build
```

---

## Contribuer

Les contributions sont les bienvenues ! Consultez :
- [CONTRIBUTING.md](CONTRIBUTING.md) — Guide de contribution, branche cible (`dev`) et checklist PR
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — Code de conduite
- [SECURITY.md](SECURITY.md) — Signalement privé de vulnérabilité

---

## Contributeurs

<a href="https://github.com/Tools-Linux/Linux-Monitor-Dashboard/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Tools-Linux/Linux-Monitor-Dashboard" />
</a>
