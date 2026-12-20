# Linux-Monitor Dashboard

**Linux-Monitor** est un tableau de bord web temps réel conçu pour superviser votre serveur Linux (CPU, RAM, Swap, Disques, Réseau, Services, Processus et Journaux) avec alertes Discord et authentification optionnelle.

## Aperçu

![Screenshot](asset/image.png)

![Screenshot](asset/image1.png)

![Screenshot](asset/image2.png)

## Fonctionnalités

- **Supervision temps réel (WebSockets)** — CPU (global + par cœur), RAM & Swap, disques & I/O, réseau, services `systemd` et processus actifs
- **Alertes Discord (Webhook Embed)** — Configurable directement dans *Paramètres*, avec seuils personnalisés, cooldown et bouton de test
- **Page de connexion optionnelle** — Protection du panel et de l’API activable depuis *Paramètres* (session signée côté serveur)
- **Suivi automatique des versions (`vX.Y.Z`)** — Affichage de la version du Panel et de l’API + bannière automatique lorsqu’une nouvelle release GitHub `latest` est disponible
- **CLI SSH intégrée** — Vérification des versions, mise à jour et statut directement depuis le terminal

---

## Installation, Mise à jour & Suppression (`install.sh`)

Le script `install.sh` déploie automatiquement l’**API (.NET 8)** et le **Panel (React)** depuis les dernières releases GitHub taguées (`vX.Y.Z`) sous forme de service `systemd`.

### Menu interactif (3 options : Installer / Mise à jour / Supprimer)

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash
```

### Commandes directes (les 3 options)

```bash
# 1. Installer (dernière version latest vX.Y.Z)
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --install

# 2. Mettre à jour vers la dernière release vX.Y.Z (conserve vos paramètres et données)
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --update

# 3. Supprimer complètement Linux-Monitor du serveur
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --remove
```

Option de port personnalisé (défaut `5000`) :

```bash
curl -fsSL https://raw.githubusercontent.com/Tools-Linux/Linux-Monitor-Dashboard/master/install.sh | sudo bash -s -- --install --port 8080
```

### Commandes SSH après installation

```bash
linux-monitor version     # Affiche la version de l'API & du Panel (+ détection de MAJ)
sudo linux-monitor update # Met à jour sur la dernière release GitHub vX.Y.Z
sudo linux-monitor remove # Désinstalle Linux-Monitor
linux-monitor status      # Statut du service systemd
linux-monitor logs        # Logs en direct
```

---

## Contributeurs

<a href="https://github.com/Tools-Linux/Linux-Monitor-Dashboard/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Tools-Linux/Linux-Monitor-Dashboard" />
</a>
