> 🇬🇧 **English**: [Read the English documentation (README.md)](README.md)

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/logo-icon-dark.png">
  <img src="public/logo-icon.png" alt="Logo Tools-Linux" width="96">
</picture>

# Linux-Monitor

Un panel web pour surveiller et administrer vos serveurs Linux, hébergé chez vous.

[![Dernière version](https://img.shields.io/github/v/release/Tools-Linux/Linux-Monitor-Dashboard?label=version)](https://github.com/Tools-Linux/Linux-Monitor-Dashboard/releases)
[![CI](https://github.com/Tools-Linux/Linux-Monitor-Dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/Tools-Linux/Linux-Monitor-Dashboard/actions/workflows/ci.yml)
[![Docker GHCR](https://github.com/Tools-Linux/Linux-Monitor-Dashboard/actions/workflows/docker-publish.yml/badge.svg)](https://github.com/Tools-Linux/Linux-Monitor-Dashboard/pkgs/container/linux-monitor)
![Linux x64 et ARM64](https://img.shields.io/badge/Linux-x64%20%7C%20ARM64-FCC624?logo=linux&logoColor=black)
![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![.NET 11](https://img.shields.io/badge/.NET-11-512BD4?logo=dotnet&logoColor=white)

[Installation](#installation) · [Fonctions](#fonctions) · [Plusieurs serveurs](#plusieurs-serveurs) · [Sécurité](#sécurité) · [Langues](#langues) · [Développement](#développement)

</div>

![Vue d'ensemble du panel](asset/vue-d-ensemble.png)

Linux-Monitor tourne directement sur la machine à surveiller : pas de compte à créer en ligne, pas de télémétrie. Ce dépôt contient l'interface web. Les mesures viennent de [Linux-Monitor-API](https://github.com/Tools-Linux/Linux-Monitor-API), installée en même temps.

## Installation

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash
```

Un menu propose d'installer, de mettre à jour ou de supprimer Linux-Monitor. Le script installe aussi ce qui manque (git, Node.js, SDK .NET 11).

À la fin, il affiche l'adresse du panel (`http://IP-DU-SERVEUR:5000`) et un **code d'installation**. Ouvrez l'adresse, entrez le code, puis laissez-vous guider : l'assistant crée votre compte et règle les alertes.

Pour revoir le code :

```bash
sudo linux-monitor code
```

### Docker Compose

Téléchargez [`docker-compose.yml`](docker-compose.yml) et lancez le conteneur :

```bash
curl -fsSLO https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/dev/docker-compose.yml
docker compose up -d
```

Pour récupérer le code d'installation dans les logs du conteneur :

```bash
docker logs linux-monitor | grep -i -A2 "code"
```

### Docker Run (1 commande)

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

*(Remplacez `:latest` par `:dev` pour tester la branche de développement. Ajoutez `-v /var/run/docker.sock:/var/run/docker.sock:ro` pour activer le module Docker Monitor.)*

### Systèmes compatibles

| Système | Compatibilité |
| --- | --- |
| Debian, Ubuntu, Proxmox VE, Raspberry Pi OS 64 bits | Complète |
| Fedora, Rocky Linux, AlmaLinux, RHEL | Partielle : pas de gestion des mises à jour système |
| Arch Linux, openSUSE et autres | Partielle : installez d'abord git, curl, Node.js 18 ou plus et le SDK .NET 11 |
| Conteneur sans systemd | Partielle : pas de contrôle des services, et l'API se lance à la main |

> [!IMPORTANT]
> .NET 11 demande un processeur x86-64-v2 ou ARM64. Sur une VM Proxmox, choisissez le type de processeur `x86-64-v2-AES` ou `host`. Le type `kvm64` ne fonctionne pas.

### Installer sans menu

Ajoutez une action et vos options à la fin de la commande :

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --install --port 8080
```

| Option | Effet |
| --- | --- |
| `--install` | Installe l'API et le panel |
| `--update` | Met à jour en gardant vos données |
| `--remove` | Supprime Linux-Monitor. Ajoutez `--keep-data` pour garder vos données |
| `--port <port>` | Change le port (5000 par défaut) |
| `--dir <dossier>` | Change le dossier d'installation (`/opt/linux-monitor` par défaut) |
| `--force` | Recompile même si tout est à jour |
| `--yes` | Ne pose aucune question |

### Essayer la bêta

La bêta suit la branche `dev` du panel et de l'API. Évitez-la sur un serveur important.

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/dev/install-dev.sh | sudo bash -s -- --update
```

Remplacez `--update` par `--install` pour une première installation. Pour revenir à la version stable :

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --update
```

## Fonctions

### Surveiller

- **Vue d'ensemble** en temps réel : processeur, mémoire, disques, réseau et état du serveur.
- **Historique** sur 1 heure, 24 heures, 7 jours ou 30 jours, conservé après un redémarrage.
- **Processeur et mémoire** : charge par cœur, fréquences, température, répartition de la RAM, processus les plus gourmands.
- **Carte graphique** : charge, mémoire vidéo et température, si le pilote les fournit.
- **Disques** : occupation, débits, santé S.M.A.R.T., plus gros dossiers et estimation de la date où le disque sera plein.
- **Réseau & Pare-feu** : débits par interface, ports ouverts, test de ping, détection de trafic anormal et règles UFW.
- **Journaux** : journaux système en direct et commandes tapées par chaque compte Linux.

### Agir

- Démarrer, arrêter ou redémarrer un service systemd.
- Installer les mises à jour APT et repérer les correctifs de sécurité.
- Redémarrer ou éteindre le serveur, après confirmation et mot de passe.
- Gérer les **comptes et grades du panel** (Administrateur, Opérateur, Lecteur — séparés des comptes Linux) et tenir un **Journal d'interventions** d'équipe.
- Mettre à jour Linux-Monitor depuis le panel.

### Être prévenu sur Discord

- Seuil dépassé (processeur, mémoire, disque, température) ou service en échec.
- Commande sensible lancée sur le serveur, comme `rm -rf` ou `useradd`. Vous pouvez ajouter vos propres règles.
- Serveur distant hors ligne, puis de retour.
- Rapport quotidien, à l'heure de votre choix.
- Alertes optionnelles depuis **System Updates**, **Speedtest**, **Backup** et le **Journal d'interventions**.

### Ajouter des modules

Ils s'installent depuis la page **Modules** du panel.

| Module | Rôle |
| --- | --- |
| [SSH Monitor](https://github.com/Tools-Linux/Linux-monitor-SSH) | Surveille les connexions SSH et alerte si l'adresse IP n'est pas autorisée |
| [Backup](https://github.com/Tools-Linux/Linux-Monitor-Backup) | Sauvegardes planifiées et restauration |
| [System Updates](https://github.com/Tools-Linux/Linux-Monitor-System-Updates) | Mises à jour APT planifiées, avec redémarrage si nécessaire |
| [Docker](https://github.com/Tools-Linux/Linux-Monitor-Docker) | État, consommation, logs et contrôle des conteneurs |
| [Speedtest](https://github.com/Tools-Linux/Linux-Monitor-Speedtest) | Tests de débit, à la demande ou planifiés |

## Plusieurs serveurs

Un seul panel, le **Master**, peut surveiller et piloter d'autres machines, les **nodes**.

![Page Serveurs](asset/serveurs.png)

1. Installez Linux-Monitor sur la machine à ajouter.
2. Sur cette machine, ouvrez **Serveurs**, activez le **mode Node Agent** et copiez la clé affichée.
3. Sur le Master, ouvrez **Serveurs**, cliquez sur **Ajouter un node**, puis entrez l'adresse et la clé.

Chaque node choisit ce que le Master peut faire : **lecture seule** ou **contrôle complet**. Vous pouvez aussi limiter l'accès à certaines adresses IP.

### Écran de supervision

L'icône d'écran, en haut du panel, ouvre une vue plein écran pour une télévision ou un second moniteur. Elle affiche un serveur en détail ou tous vos serveurs côte à côte, avec une cadence d'actualisation réglable.

![Écran de supervision](asset/ecran-noc.png)

## Sur téléphone

Toutes les pages s'adaptent aux petits écrans.

<p align="center">
  <img src="asset/telephone-accueil.png" alt="Vue d'ensemble sur téléphone" width="30%">
  <img src="asset/telephone-disques.png" alt="Disques sur téléphone" width="30%">
  <img src="asset/telephone-services.png" alt="Services sur téléphone" width="30%">
</p>

## Commandes

```bash
linux-monitor version                # versions installées
linux-monitor status                 # état du service
sudo linux-monitor logs              # logs en direct
sudo linux-monitor restart           # redémarre (start et stop existent aussi)
sudo linux-monitor update            # met à jour
sudo linux-monitor maintenance on    # affiche la page de maintenance (off pour l'enlever)
sudo linux-monitor code              # réaffiche le code d'installation
sudo linux-monitor remove            # supprime Linux-Monitor
```

### Mot de passe oublié

```bash
sudo rm /opt/linux-monitor/data/auth.json
sudo linux-monitor restart
sudo linux-monitor code
```

Le panel demande ce nouveau code, puis un nouveau mot de passe. Vos autres réglages sont conservés.

## Sécurité

- **Connexion obligatoire.** Le panel reste bloqué tant qu'aucun mot de passe n'existe. Après 5 échecs, l'accès est suspendu 5 minutes.
- **Mot de passe jamais stocké en clair** (PBKDF2-SHA256), et session gardée dans un cookie que JavaScript ne peut pas lire.
- **Sessions visibles et révocables** depuis les paramètres, une par une ou toutes à la fois.
- **Journal d'audit** des connexions et des actions. Le panel ne permet pas de l'effacer.
- **Secrets masqués** : les mots de passe et jetons repérés dans une commande sont cachés avant d'être enregistrés ou envoyés sur Discord.

Vos données restent sur vos serveurs. Vers l'extérieur, Linux-Monitor contacte GitHub (nouvelles versions et modules), les dépôts APT (mises à jour du système), Discord si vous l'activez, Cloudflare si vous utilisez Speedtest, et les adresses que vous testez avec le ping.

> [!WARNING]
> Le panel écoute en HTTP sur toutes les interfaces du serveur. Pour y accéder depuis Internet, passez par un VPN ou un reverse proxy en HTTPS. Si ce proxy est sur une autre machine, déclarez-le avec `TRUSTED_PROXIES`, comme expliqué dans la [documentation de l'API](https://github.com/Tools-Linux/Linux-Monitor-API#variables-denvironnement--stockage).

## Langues

Le panel est disponible en **français** et en **anglais**. À la première visite, il suit la langue du navigateur, ou l'anglais si elle n'est pas disponible. Elle se change dans **Paramètres > Général**, sur la page de connexion ou au début de l'assistant. Les dates et les heures la suivent. La langue des alertes est à part, enregistrée sur le serveur, dans **Paramètres > Alertes & Canaux**.

Les logs système, les noms de services et les détails du journal d'audit s'affichent tels qu'ils ont été enregistrés.

### Ajouter une langue

1. Copiez `src/locales/en.json` vers `src/locales/<code>.json`, où `<code>` est le code de la langue (`es`, `de`, `pt-BR`…). La langue apparaît seule dans le sélecteur : il n'y a pas de code à modifier.
2. Traduisez les textes. Gardez les clés, les variables (`{count}`) et les balises (`<code>…</code>`) telles quelles.
3. Les clés qui finissent par `_one` et `_other` sont les formes du pluriel. Si votre langue en a d'autres, ajoutez les clés correspondantes (`_few`, `_many`…).
4. Lancez `npm run check:locales`. La commande liste les clés manquantes ou inconnues et les variables qui ne correspondent pas. Un texte manquant s'affiche en anglais dans le panel.
5. Ajoutez la langue à `TEXTS` dans `maintenance.html`. Cette page s'affiche quand le panel est arrêté, elle a donc ses propres textes.

Les alertes et la page du code d'installation du serveur se traduisent dans le [dépôt de l'API](https://github.com/Tools-Linux/Linux-Monitor-API/blob/main/README.fr.md#langues). Elles restent en anglais tant que la langue n'y est pas ajoutée.

## Développement

Il faut Node.js 18 ou plus et le SDK .NET 11.

Lancez l'API :

```bash
git clone https://github.com/Tools-Linux/Linux-Monitor-API.git
cd Linux-Monitor-API
PORT=5000 dotnet run --project Linux-Monitor-API/Linux-Monitor-API.csproj
```

Puis, dans un autre terminal, le panel :

```bash
git clone https://github.com/Tools-Linux/Linux-Monitor-Dashboard.git
cd Linux-Monitor-Dashboard
npm install
npm run dev
```

Ouvrez `http://localhost:5173`. Le code d'installation se trouve dans `Linux-Monitor-API/bin/Debug/net11.0/data/setup-code`, à partir du dossier de l'API.

Avant d'envoyer une modification :

```bash
npm run typecheck
npm run check:locales
npm run build
```

L'interface est en React, TypeScript et Tailwind CSS. Les pages sont dans `src/pages`, les composants communs dans `src/components` et les appels à l'API dans `src/lib/apiService.ts`.

## Contribuer

Un bug ou une idée ? [Ouvrez une issue](https://github.com/Tools-Linux/Linux-Monitor-Dashboard/issues) en précisant votre système, votre version de Linux-Monitor et, si possible, une capture d'écran. Les pull requests se font sur la branche `dev`.

Consultez également [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) et [SECURITY.md](SECURITY.md).

<a href="https://github.com/Tools-Linux/Linux-Monitor-Dashboard/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Tools-Linux/Linux-Monitor-Dashboard" alt="Contributeurs">
</a>

<a href="https://www.star-history.com/?repos=tools-linux%2Flinux-monitor-dashboard&type=date&legend=top-left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=tools-linux/linux-monitor-dashboard&type=date&theme=dark&legend=top-left">
    <img src="https://api.star-history.com/chart?repos=tools-linux/linux-monitor-dashboard&type=date&legend=top-left" alt="Évolution des étoiles">
  </picture>
</a>
---

## Licence

Copyright © 2026 **Tools-Linux**. Distribué sous licence [MIT](LICENSE).
