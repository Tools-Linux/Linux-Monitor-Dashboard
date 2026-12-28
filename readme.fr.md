# Linux-Monitor Dashboard

> 🇬🇧 **English**: [Read the documentation in English (readme.md)](readme.md)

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
- [Langues](#langues)
- [Développement local](#développement-local)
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

### Catégories dédiées
| Catégorie | Ce que vous y trouvez |
| --- | --- |
| **Processeur (CPU)** | Charge globale & par cœur, fréquences moy./max, governor, Load Average (`1m / 5m / 15m`) avec état (*Fluide / Chargé / Saturé*), répartition **User / System / I/O Wait / Steal** (idéal Proxmox), température & consommation (W), Top 10 processus CPU et fiche matérielle (sockets, cœurs physiques/logiques, cache L2/L3, virtualisation **VT-x / AMD-V**). |
| **Mémoire RAM** | Barre multi-segments (Applications / Cache & Buffers / Libre brut), jauges RAM & Swap, historique SQLite, Top 10 processus RAM et détails noyau `/proc/meminfo` (Page Cache, Buffers, Slab, Shmem, Pages Dirty, Active/Inactive, `vm.swappiness`, HugePages). |
| **Disques & Stockage** | **Tous les disques physiques** (même sans volume monté), partitions montées, débits lecture/écriture (MB/s), température, **santé disque (%)** via S.M.A.R.T. avec indicateur clair lorsqu'il s'agit d'une estimation, **analyseur interactif des plus gros dossiers** et **espace disque prédictif SQLite** (*« À ce rythme, `/` sera plein dans ~X jours »*). |
| **Réseau** | Interfaces UP/DOWN, IP/MAC, débits instantanés & totaux transférés, **analyse des anomalies de trafic** avec alertes Discord par webhook selon la configuration, **ports ouverts en écoute** (`ss -tulpn` avec repli natif `/proc/net` + PID/processus + exposition locale vs réseau) et **test Ping & Latence** en direct vers `1.1.1.1`, `8.8.8.8`, la passerelle locale ou un hôte personnalisé. |
| **Services `systemd`** | Statut temps réel des unités actives/inactives/en échec + actions `start`, `stop`, `restart`. |
| **Processus** | Liste des processus actifs triables par CPU, RAM, PID, utilisateur et état. |
| **Journaux & Logs comptes** | Flux en direct `journalctl` / syslog + historique des commandes exécutées par compte Linux (`bash`, `zsh`, `fish` et `sudo`) avec protection anti-symlink. |
| **Journal d'audit** | Journal persistant en **lecture seule** enregistrant connexions réussies/échouées (+ IP + heure), blocages brute-force, actions services/modules, mises à jour, alimentation et commandes sensibles détectées. |
| **Modules (`Tools-Linux`)** | Catalogue de modules avec installation, mise à jour et suppression. Inclut **[SSH-Monitor](https://github.com/Tools-Linux/SSH-Monitor)** et **[Linux-Monitor-Backup](https://github.com/Tools-Linux/Linux-Monitor-Backup)** : sauvegardes quotidiennes/hebdomadaires activables ou désactivables, rétention, export d'archives, lancement manuel et restauration depuis leur page du menu latéral. |

### Administration & Alertes Discord
- **Mises à jour système Linux (`apt`)** : affiche le nombre de paquets en attente et les **correctifs de sécurité** sur le Dashboard, avec liste dépliable et bouton sécurisé pour lancer `apt upgrade` en direct avec logs en temps réel.
- **Actions d'alimentation sécurisées & indicateur `reboot-required`** : détection automatique de `/var/run/reboot-required` après une MAJ noyau/glibc + boutons **Redémarrer** / **Éteindre** protégés par re-saisie du mot de passe administrateur et confirmation explicite (`REBOOT` / `SHUTDOWN`).
- **Alertes Discord (Webhook Embed)** :
  - **Seuils ressources** : CPU, RAM, Disque, Température et services `systemd` en échec (avec cooldown).
  - **Commandes sensibles** : détection automatique sur les comptes Linux (12 règles intégrées : `rm -rf`, `mkfs/dd`, `passwd`, `useradd`, `visudo`, `chmod 777`, `sudo su/-i`, `authorized_keys`, `curl | sh`, `ufw disable`, arrêt `ssh/ssh-monitor`, `reboot`), ajout/édition de règles personnalisées (mot-clé ou Regex) et simulateur de test.
  - **Rapport quotidien (Daily Digest)** : embed récapitulatif chaque matin à l'heure et dans le **fuseau horaire de votre choix** (*Europe/Paris*, *Montréal*, *UTC*, etc.) avec bouton d'envoi manuel immédiat.
  - **Langue des alertes** : indépendante de celle du panel, à choisir dans *Paramètres > Alertes Discord*.
- **Assistant de première configuration** : parcours guidé plein écran en 7 étapes au tout premier démarrage (langue, thème, compte administrateur, Discord, seuils, commandes sensibles, rapport quotidien, modules), **verrouillé définitivement en `404`** une fois terminé.
- **Paramètres organisés en 5 onglets** : *Général* (thème et langue), *Sécurité* (avec gestion des **sessions actives** et révocation globale instantanée), *Alertes Discord*, *Commandes sensibles* et *Mises à jour* (détection automatique `vX.Y.Z` + MAJ web en 1 clic).

---

## Sécurité & Confidentialité

Linux-Monitor est conçu pour tourner sur des serveurs contenant des données sensibles :

| Protection | Détail |
| --- | --- |
| **100 % local & zéro télémétrie** | Aucune donnée système n'est envoyée vers un serveur tiers (seules requêtes sortantes : vérification des releases GitHub et votre propre Webhook Discord si activé). |
| **Authentification obligatoire** | Le panel reste bloqué tant qu'aucun mot de passe n'existe. Hashage **PBKDF2-SHA256** (100 000 itérations + sel aléatoire), sessions signées **HMAC-SHA256** en cookie `HttpOnly` + `SameSite=Lax` + `Secure` (HTTPS), verrouillage **anti-brute-force** après 5 échecs (5 min). |
| **Sessions actives & révocation instantanée** | Liste de tous les appareils/IP connectés + bouton **« Déconnecter TOUTES les sessions »** qui régénère immédiatement le secret HMAC côté serveur. |
| **Navigateur protégé** | `Content-Security-Policy` : le navigateur n'exécute que les fichiers du panel. La session est illisible depuis JavaScript et les polices sont incluses, sans appel à Google. |
| **Setup initial protégé, à usage unique** | L'assistant exige un **code d'installation** lisible uniquement par root sur le serveur. Une fois configuré, `/setup` est supprimé côté UI et tous les endpoints `/api/setup/*` renvoient **`404 Not Found`** : impossible d'écraser une configuration existante. |
| **Actions privilégiées verrouillées** | Toutes les actions exigent une session valide. `reboot`/`shutdown` exigent en plus le mot de passe admin + confirmation explicite + alerte Discord immédiate. |
| **Zéro injection & anti-ReDoS** | Exécution système stricte via `ArgumentList` (aucun shell intermédiaire), requêtes SQLite 100 % paramétrées, validation stricte des cibles `ping`, protection anti-ReDoS (timeout Regex `100 ms`) et rejet des liens symboliques sur les historiques shell. |
| **Masquage automatique des secrets** | Les mots de passe, tokens (`Bearer`, `password=`, `MYSQL_PWD`, URLs webhook…) sont automatiquement remplacés par `[REDACTED]` avant stockage en audit ou envoi Discord. |
| **Permissions restrictives** | Dossier de données en `chmod 700` ; `auth.json`, `alerts.json`, `setup.json` et `monitor.db` en `chmod 600`. Journal d'audit en **lecture seule** (aucun endpoint de suppression). |

---

## Compatibilité OS

| Environnement | Support | Remarques |
| --- | --- | --- |
| **Debian 11/12/13, Ubuntu 20.04/22.04/24.04+, Proxmox VE, Raspberry Pi OS (64-bit)** | **Complet (100 %)** | `install.sh` automatique + `systemd` + `apt upgrade` + `/var/run/reboot-required` + S.M.A.R.T. |
| **Fedora, Rocky Linux, AlmaLinux, RHEL** | **Partiel** | `dnf` supporté par `install.sh` ; la carte `apt` se masque automatiquement. |
| **Arch Linux, Manjaro, openSUSE** | **Partiel** | Fonctionne si `git`, `curl`, `jq`, `node 22+` et `.NET 11 SDK` sont installés. |
| **Conteneurs Docker / LXC (sans `systemd`)** | **Partiel** | Métriques `/proc` & `/sys`, ports via `/proc/net`, ping, SQLite, audit et Discord fonctionnent ; contrôle `systemd` en mode repli. |
| **Navigateurs clients** | **Tous OS** | Accessible depuis Windows, macOS, Linux, iOS et Android. |

---

## Installation, Mise à jour & Suppression (`install.sh`)

Le script `install.sh` déploie automatiquement **[Linux-Monitor-API](https://github.com/Tools-Linux/Linux-Monitor-API)** (.NET 11) et **Linux-Monitor-Dashboard** (React) depuis la dernière release de chaque dépôt GitHub. Les versions sont résolues indépendamment, ce qui permet à l'API et au Dashboard d'avoir des numéros différents. Une barre de progression indique les principales étapes de l'installation.

### Menu interactif

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash
```

Le menu propose l'installation ou la mise à jour en version stable ou bêta, ainsi que la suppression.

### Commandes directes

```bash
# Installer depuis les dernières releases stables
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --install

# Installer les dernières pré-releases bêta publiées sur GitHub
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --install --beta

# Mettre à jour en stable (conserve /opt/linux-monitor/data et SQLite)
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --update

# Mettre à jour en bêta
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --update --beta

# Supprimer complètement Linux-Monitor du serveur
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --remove
```

Option de port personnalisé (défaut `5000`) :

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --install --port 8080
```

---

## Première connexion & mot de passe

Le panel reste bloqué tant qu'aucun mot de passe n'existe. À la fin de l'installation, le script affiche un **code d'installation** : le panel le demande à la première ouverture, puis lance l'assistant. Pour le réafficher :

```bash
sudo cat /opt/linux-monitor/data/setup-code
```

Mot de passe oublié :

```bash
sudo rm /opt/linux-monitor/data/auth.json
sudo linux-monitor restart
```

Le panel demande alors un nouveau code d'installation et un nouveau mot de passe. Les autres réglages sont conservés.

> Si le panel passe par un reverse proxy installé sur une **autre** machine, déclarez son adresse avec `TRUSTED_PROXIES` (voir la [documentation de l'API](https://github.com/Tools-Linux/Linux-Monitor-API#readme)).

---

## Commandes SSH (`linux-monitor`)

Une fois installé, une CLI dédiée est disponible sur le serveur :

```bash
linux-monitor version     # Affiche la version de l'API & du Panel (+ détection de MAJ)
sudo linux-monitor update # Met à jour avec une progression et active la maintenance temporairement
sudo linux-monitor update --beta # Installe les dernières pré-releases
sudo linux-monitor maintenance on  # Affiche la page de maintenance et notifie Discord
sudo linux-monitor maintenance off # Réactive le panel et notifie Discord
sudo linux-monitor remove # Désinstalle Linux-Monitor
linux-monitor status      # Statut du service systemd
linux-monitor logs        # Logs en direct du service
```

---

## Langues

Le panel est disponible en **français** et en **anglais**. À la première visite, il suit la langue du navigateur, ou l'anglais si elle n'est pas disponible. Elle se change à tout moment dans *Paramètres > Général*, sur la page de connexion ou au début de l'assistant de première configuration. Le choix est enregistré dans le navigateur, et les dates et les heures le suivent.

Les logs système, les noms de services et les détails du journal d'audit s'affichent tels qu'ils ont été enregistrés.

### Ajouter une langue

1. Copiez `src/locales/en.json` vers `src/locales/<code>.json`, où `<code>` est le code de la langue (`es`, `de`, `pt-BR`…). La langue apparaît seule dans le sélecteur : il n'y a pas de code à modifier.
2. Traduisez les textes. Gardez les clés, les variables (`{count}`) et les balises (`<code>…</code>`) telles quelles.
3. Les clés qui finissent par `_one` et `_other` sont les formes du pluriel. Si votre langue en a d'autres, ajoutez les clés correspondantes (`_few`, `_many`…).
4. Vérifiez votre fichier :

   ```bash
   npm run check:locales
   ```

   La commande liste les clés manquantes ou inconnues et les variables qui ne correspondent pas. Un texte manquant s'affiche en anglais dans le panel.
5. Ajoutez la langue à `TEXTS` dans `maintenance.html`. Cette page s'affiche quand le panel est arrêté, elle a donc ses propres textes.

Les alertes Discord et la page du code d'installation du serveur se traduisent dans le [dépôt de l'API](https://github.com/Tools-Linux/Linux-Monitor-API/blob/main/README.fr.md#langues). Elles restent en anglais tant que la langue n'y est pas ajoutée.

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

Ouvrez ensuite `http://localhost:5173`. Au premier lancement, le panel demande le code d'installation, que l'API écrit dans `Linux-Monitor-API/bin/Debug/net11.0/data/setup-code`.

Le serveur de développement n'est accessible que depuis votre PC. Pour l'ouvrir au réseau local, uniquement sur un réseau de confiance : `npm run dev -- --host`.

Build de production :

```bash
npm run typecheck && npm run check:locales && npm run build
```

---

## Contributeurs

<a href="https://github.com/Tools-Linux/Linux-Monitor-Dashboard/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Tools-Linux/Linux-Monitor-Dashboard" />
</a>
