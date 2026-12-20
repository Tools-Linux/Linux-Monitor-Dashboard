#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Linux-Monitor — Script d'installation automatique (API .NET 8 + Dashboard)
# Organisation : https://github.com/Tools-Linux
# ==============================================================================

INSTALL_DIR="/opt/linux-monitor"
SERVICE_NAME="linux-monitor"
PORT="5000"
API_REPO="https://github.com/Tools-Linux/Linux-Monitor-API.git"
DASHBOARD_REPO="https://github.com/Tools-Linux/Linux-Monitor-Dashboard.git"
API_BRANCH="main"
DASHBOARD_BRANCH="master"
UNINSTALL=false

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log()  { echo -e "${BLUE}[Linux-Monitor]${NC} $*"; }
ok()   { echo -e "${GREEN}[OK]${NC} $*"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
err()  { echo -e "${RED}[ERREUR]${NC} $*" >&2; exit 1; }

usage() {
  cat <<EOF
Usage: sudo bash install.sh [options]

Options:
  --port <PORT>      Port d'écoute HTTP (défaut: 5000)
  --dir <PATH>       Répertoire d'installation (défaut: /opt/linux-monitor)
  --uninstall        Désinstalle le service et supprime les fichiers
  -h, --help         Affiche cette aide
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --port)
      PORT="${2:-}"
      [[ "$PORT" =~ ^[0-9]+$ ]] || err "Port invalide : $PORT"
      shift 2
      ;;
    --dir)
      INSTALL_DIR="${2:-}"
      [[ -n "$INSTALL_DIR" ]] || err "Répertoire invalide"
      shift 2
      ;;
    --uninstall)
      UNINSTALL=true
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      err "Option inconnue : $1 (utilisez --help)"
      ;;
  esac
done

if [[ "${EUID}" -ne 0 ]]; then
  err "Ce script doit être exécuté en root (ex: sudo bash install.sh)."
fi

if [[ "$UNINSTALL" == true ]]; then
  log "Désinstallation de Linux-Monitor..."
  if command -v systemctl >/dev/null 2>&1; then
    systemctl stop "$SERVICE_NAME" 2>/dev/null || true
    systemctl disable "$SERVICE_NAME" 2>/dev/null || true
    rm -f "/etc/systemd/system/${SERVICE_NAME}.service"
    systemctl daemon-reload 2>/dev/null || true
  fi
  rm -rf "$INSTALL_DIR"
  ok "Linux-Monitor a été désinstallé."
  exit 0
fi

# ------------------------------------------------------------------------------
# 1. Installation des dépendances système (git, curl, Node.js 20, .NET 8 SDK)
# ------------------------------------------------------------------------------
install_packages() {
  if command -v apt-get >/dev/null 2>&1; then
    log "Mise à jour des paquets APT..."
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq
    apt-get install -y -qq curl git ca-certificates gnupg

    if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | tr -d 'v' | cut -d. -f1)" -lt 18 ]]; then
      log "Installation de Node.js 20 LTS..."
      curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
      apt-get install -y -qq nodejs
    fi

    if ! command -v dotnet >/dev/null 2>&1 || ! dotnet --list-sdks | grep -q '^8\.'; then
      log "Installation du SDK .NET 8..."
      if apt-cache show dotnet-sdk-8.0 >/dev/null 2>&1; then
        apt-get install -y -qq dotnet-sdk-8.0
      else
        curl -fsSL https://dot.net/v1/dotnet-install.sh -o /tmp/dotnet-install.sh
        chmod +x /tmp/dotnet-install.sh
        /tmp/dotnet-install.sh --channel 8.0 --install-dir /usr/share/dotnet
        ln -sf /usr/share/dotnet/dotnet /usr/local/bin/dotnet
        rm -f /tmp/dotnet-install.sh
      fi
    fi
  elif command -v dnf >/dev/null 2>&1; then
    log "Installation des dépendances via DNF..."
    dnf install -y git curl nodejs npm dotnet-sdk-8.0
  else
    warn "Gestionnaire de paquets non reconnu (apt/dnf). Vérification des outils existants..."
    for cmd in git curl node npm dotnet; do
      command -v "$cmd" >/dev/null 2>&1 || err "Outil requis introuvable : $cmd"
    done
  fi
}

install_packages
ok "Dépendances prêtes : node $(node -v), dotnet $(dotnet --version)"

# ------------------------------------------------------------------------------
# 2. Clonage / Mise à jour des dépôts API & Dashboard
# ------------------------------------------------------------------------------
mkdir -p "$INSTALL_DIR/src" "$INSTALL_DIR/data" "$INSTALL_DIR/publish"

sync_repo() {
  local repo_url="$1"
  local target_dir="$2"
  local branch="$3"

  if [[ -d "$target_dir/.git" ]]; then
    log "Mise à jour de $(basename "$target_dir")..."
    git -C "$target_dir" fetch --all --prune
    git -C "$target_dir" checkout "$branch"
    git -C "$target_dir" reset --hard "origin/$branch"
  else
    log "Clonage de $(basename "$target_dir")..."
    git clone --branch "$branch" --depth 1 "$repo_url" "$target_dir"
  fi
}

sync_repo "$API_REPO" "$INSTALL_DIR/src/api" "$API_BRANCH"
sync_repo "$DASHBOARD_REPO" "$INSTALL_DIR/src/dashboard" "$DASHBOARD_BRANCH"

# ------------------------------------------------------------------------------
# 3. Compilation du Dashboard React
# ------------------------------------------------------------------------------
log "Compilation du Dashboard (React + Vite)..."
cd "$INSTALL_DIR/src/dashboard"
npm ci --no-audit --no-fund || npm install --no-audit --no-fund
npm run build
ok "Dashboard compilé."

# ------------------------------------------------------------------------------
# 4. Publication de l'API .NET 8 + intégration du panel
# ------------------------------------------------------------------------------
log "Compilation et publication de l'API (.NET 8)..."
dotnet publish "$INSTALL_DIR/src/api/Linux-Monitor-API/Linux-Monitor-API.csproj" \
  -c Release \
  -o "$INSTALL_DIR/publish"

rm -rf "$INSTALL_DIR/publish/wwwroot"
cp -r "$INSTALL_DIR/src/dashboard/dist" "$INSTALL_DIR/publish/wwwroot"
ok "API et Dashboard assemblés dans $INSTALL_DIR/publish"

# ------------------------------------------------------------------------------
# 5. Création et démarrage du service systemd
# ------------------------------------------------------------------------------
if command -v systemctl >/dev/null 2>&1 && [[ -d /run/systemd/system ]]; then
  log "Configuration du service systemd (${SERVICE_NAME}.service)..."
  cat > "/etc/systemd/system/${SERVICE_NAME}.service" <<EOF
[Unit]
Description=Linux-Monitor (API + Web Dashboard)
After=network.target

[Service]
Type=simple
WorkingDirectory=${INSTALL_DIR}/publish
ExecStart=$(command -v dotnet) ${INSTALL_DIR}/publish/Linux-Monitor-API.dll
Restart=always
RestartSec=5
Environment=ASPNETCORE_ENVIRONMENT=Production
Environment=PORT=${PORT}
Environment=FRONTEND_DIST_PATH=${INSTALL_DIR}/publish/wwwroot
Environment=DATA_DIR=${INSTALL_DIR}/data

[Install]
WantedBy=multi-user.target
EOF

  systemctl daemon-reload
  systemctl enable --now "${SERVICE_NAME}.service"
  ok "Service ${SERVICE_NAME}.service activé et démarré !"
else
  warn "systemd n'est pas actif sur cet environnement. Lancement manuel possible via :"
  echo "  PORT=${PORT} FRONTEND_DIST_PATH=${INSTALL_DIR}/publish/wwwroot DATA_DIR=${INSTALL_DIR}/data dotnet ${INSTALL_DIR}/publish/Linux-Monitor-API.dll"
fi

SERVER_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
SERVER_IP="${SERVER_IP:-localhost}"

echo ""
echo -e "${GREEN}======================================================================${NC}"
echo -e "${GREEN}  Linux-Monitor installé avec succès !${NC}"
echo -e "${GREEN}======================================================================${NC}"
echo -e "  Panel & API : ${BLUE}http://${SERVER_IP}:${PORT}${NC}"
echo -e "  Données     : ${INSTALL_DIR}/data"
echo -e "  Statut      : systemctl status ${SERVICE_NAME}"
echo -e "  Logs        : journalctl -u ${SERVICE_NAME} -f"
echo -e "  Désinstall. : sudo bash install.sh --uninstall"
echo -e "${GREEN}======================================================================${NC}"
