#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Linux-Monitor — Installation, Mise à jour (dernière release) & Suppression
# Organisation : https://github.com/Tools-Linux
# ==============================================================================

INSTALL_DIR="/opt/linux-monitor"
SERVICE_NAME="linux-monitor"
CLI_PATH="/usr/local/bin/linux-monitor"
PORT="5000"

API_REPO_SLUG="Tools-Linux/Linux-Monitor-API"
DASHBOARD_REPO_SLUG="Tools-Linux/Linux-Monitor-Dashboard"
API_REPO="https://github.com/${API_REPO_SLUG}.git"
DASHBOARD_REPO="https://github.com/${DASHBOARD_REPO_SLUG}.git"
API_FALLBACK_BRANCH="main"
DASHBOARD_FALLBACK_BRANCH="master"

ACTION=""

GREEN='\033[0;32m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BOLD='\033[1m'
NC='\033[0m'

log()  { echo -e "${BLUE}[Linux-Monitor]${NC} $*"; }
ok()   { echo -e "${GREEN}[OK]${NC} $*"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
err()  { echo -e "${RED}[ERREUR]${NC} $*" >&2; exit 1; }

# ------------------------------------------------------------------------------
# Résolution de la dernière version taguée (format vX.Y.Z) via GitHub Releases
# ------------------------------------------------------------------------------
get_latest_tag() {
  local repo_slug="$1"
  local tag=""

  command -v curl >/dev/null 2>&1 || { echo ""; return 0; }

  # 1. Priorité à la release GitHub "latest"
  tag="$(curl -fsSL -H "User-Agent: Linux-Monitor-Installer" \
    "https://api.github.com/repos/${repo_slug}/releases/latest" 2>/dev/null \
    | grep -m1 '"tag_name"' \
    | sed -E 's/.*"tag_name"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/' || true)"

  # 2. Repli sur le tag semver vX.Y.Z le plus récent
  if [[ -z "$tag" ]]; then
    tag="$(curl -fsSL -H "User-Agent: Linux-Monitor-Installer" \
      "https://api.github.com/repos/${repo_slug}/tags?per_page=30" 2>/dev/null \
      | grep '"name"' \
      | sed -E 's/.*"name"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/' \
      | grep -E '^[vV][0-9]+\.[0-9]+\.[0-9]+$' \
      | sort -V \
      | tail -n 1 || true)"
  fi

  echo "$tag"
}

fetch_latest_versions() {
  log "Récupération de la dernière version sur GitHub..." >&2
  LATEST_API_TAG="$(get_latest_tag "$API_REPO_SLUG")"
  LATEST_DASH_TAG="$(get_latest_tag "$DASHBOARD_REPO_SLUG")"
  LATEST_LABEL="${LATEST_API_TAG:-inconnue}"
}

usage() {
  cat <<EOF
Usage: sudo bash install.sh [action] [options]

Actions (3 options) :
  --install          Installe l'API et le Panel (dernière release ${LATEST_LABEL})
  --update           Met à jour l'API et le Panel vers la dernière release ${LATEST_LABEL}
  --remove           Supprime complètement Linux-Monitor (alias: --uninstall)
  --version          Affiche les versions installées et les dernières releases GitHub

Options :
  --port <PORT>      Port d'écoute HTTP (défaut: 5000)
  --dir <PATH>       Répertoire d'installation (défaut: /opt/linux-monitor)
  -h, --help         Affiche cette aide

Sans argument, un menu interactif à 3 options est proposé.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --install|install)
      ACTION="install"
      shift
      ;;
    --update|update)
      ACTION="update"
      shift
      ;;
    --remove|remove|--uninstall|uninstall)
      ACTION="remove"
      shift
      ;;
    --version|version)
      ACTION="version"
      shift
      ;;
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
    -h|--help)
      ACTION="help"
      shift
      ;;
    *)
      err "Option inconnue : $1 (utilisez --help)"
      ;;
  esac
done

# Récupération de la dernière version dès le lancement (sauf suppression)
LATEST_API_TAG=""
LATEST_DASH_TAG=""
LATEST_LABEL="inconnue"
if [[ "$ACTION" != "remove" ]]; then
  fetch_latest_versions
fi

if [[ "$ACTION" == "help" ]]; then
  usage
  exit 0
fi

show_versions() {
  local cur_api="non installée"
  local cur_dash="non installé"

  if [[ -f "${INSTALL_DIR}/versions.env" ]]; then
    # shellcheck disable=SC1090
    source "${INSTALL_DIR}/versions.env"
    cur_api="${API_VERSION:-inconnue}"
    cur_dash="${DASHBOARD_VERSION:-inconnue}"
  fi

  local latest_api="$LATEST_API_TAG"
  local latest_dash="$LATEST_DASH_TAG"

  echo ""
  echo -e "${BOLD}=== Versions Linux-Monitor ===${NC}"
  echo -e "  API (.NET 8)    : installée ${CYAN}${cur_api}${NC} | dernière ${GREEN}${latest_api:-indisponible}${NC}"
  echo -e "  Panel Dashboard : installée ${CYAN}${cur_dash}${NC} | dernière ${GREEN}${latest_dash:-indisponible}${NC}"
  if [[ -n "$latest_api" && "$cur_api" != "non installée" && "$cur_api" != "$latest_api" ]]; then
    echo -e "  ${YELLOW}→ Mise à jour API disponible : ${cur_api} → ${latest_api}${NC}"
  fi
  if [[ -n "$latest_dash" && "$cur_dash" != "non installé" && "$cur_dash" != "$latest_dash" ]]; then
    echo -e "  ${YELLOW}→ Mise à jour Panel disponible : ${cur_dash} → ${latest_dash}${NC}"
  fi
  echo ""
}

if [[ "$ACTION" == "version" ]]; then
  show_versions
  exit 0
fi

# Menu interactif si aucune action n'a été fournie en argument
if [[ -z "$ACTION" ]]; then
  if [[ -r /dev/tty ]]; then
    echo ""
    echo -e "${GREEN}${BOLD}====================================================${NC}"
    echo -e "${GREEN}${BOLD}       Linux-Monitor — Gestionnaire Serveur         ${NC}"
    echo -e "${GREEN}${BOLD}====================================================${NC}"
    echo -e "  Dernière version disponible : ${CYAN}${LATEST_LABEL}${NC}"
    echo ""
    echo "  1) Installer Linux-Monitor ${LATEST_LABEL} (API + Panel)"
    echo "  2) Mettre à jour (vers la dernière version ${LATEST_LABEL})"
    echo "  3) Supprimer Linux-Monitor"
    echo ""
    read -r -p "Votre choix [1-3] : " choice < /dev/tty
    case "$choice" in
      1) ACTION="install" ;;
      2) ACTION="update" ;;
      3) ACTION="remove" ;;
      *) err "Choix invalide : $choice" ;;
    esac
  else
    usage
    err "Mode non-interactif : précisez --install, --update ou --remove."
  fi
fi

if [[ "${EUID}" -ne 0 ]]; then
  err "Ce script doit être exécuté en root (ex: sudo bash install.sh --${ACTION})."
fi

# ------------------------------------------------------------------------------
# Action 3 : SUPPRIMER
# ------------------------------------------------------------------------------
do_remove() {
  log "Suppression complète de Linux-Monitor..."
  if command -v systemctl >/dev/null 2>&1; then
    systemctl stop "$SERVICE_NAME" 2>/dev/null || true
    systemctl disable "$SERVICE_NAME" 2>/dev/null || true
    rm -f "/etc/systemd/system/${SERVICE_NAME}.service"
    systemctl daemon-reload 2>/dev/null || true
  fi
  rm -f "$CLI_PATH"
  rm -rf "$INSTALL_DIR"
  ok "Linux-Monitor (API, Panel, service systemd et CLI) a été supprimé."
}

if [[ "$ACTION" == "remove" ]]; then
  do_remove
  exit 0
fi

# ------------------------------------------------------------------------------
# Installation des dépendances système (git, curl, Node.js 20, .NET 8 SDK)
# ------------------------------------------------------------------------------
install_packages() {
  if command -v apt-get >/dev/null 2>&1; then
    log "Vérification des paquets APT..."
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

sync_repo_to_ref() {
  local repo_url="$1"
  local target_dir="$2"
  local ref="$3"
  local is_tag="$4"

  if [[ -d "$target_dir/.git" ]]; then
    log "Récupération des mises à jour de $(basename "$target_dir") (${ref})..."
    git -C "$target_dir" fetch --all --tags --prune --force
  else
    log "Clonage de $(basename "$target_dir")..."
    git clone "$repo_url" "$target_dir"
    git -C "$target_dir" fetch --tags --force
  fi

  if [[ "$is_tag" == "true" ]]; then
    git -C "$target_dir" checkout --force "tags/${ref}"
  else
    git -C "$target_dir" checkout --force "$ref"
    git -C "$target_dir" reset --hard "origin/${ref}"
  fi
}

install_cli_helper() {
  cat > "$CLI_PATH" <<EOF
#!/usr/bin/env bash
set -euo pipefail
INSTALL_DIR="${INSTALL_DIR}"
SERVICE_NAME="${SERVICE_NAME}"

case "\${1:-help}" in
  version|-v|--version)
    if [[ -f "\${INSTALL_DIR}/publish/Linux-Monitor-API.dll" ]]; then
      FRONTEND_DIST_PATH="\${INSTALL_DIR}/publish/wwwroot" dotnet "\${INSTALL_DIR}/publish/Linux-Monitor-API.dll" --version
    else
      bash "\${INSTALL_DIR}/install.sh" --version
    fi
    ;;
  update)
    shift || true
    exec bash "\${INSTALL_DIR}/install.sh" --update "\$@"
    ;;
  remove|uninstall)
    shift || true
    exec bash "\${INSTALL_DIR}/install.sh" --remove "\$@"
    ;;
  status)
    systemctl status "\$SERVICE_NAME" --no-pager
    ;;
  restart)
    systemctl restart "\$SERVICE_NAME"
    echo "Service \$SERVICE_NAME redémarré."
    ;;
  logs)
    journalctl -u "\$SERVICE_NAME" -f
    ;;
  *)
    LATEST="\$(curl -fsSL -H "User-Agent: Linux-Monitor-CLI" "https://api.github.com/repos/${API_REPO_SLUG}/releases/latest" 2>/dev/null | grep -m1 '"tag_name"' | cut -d'"' -f4 || true)"
    echo "Commandes disponibles :"
    echo "  linux-monitor version    Affiche les versions API & Panel (installée vs latest)"
    echo "  linux-monitor update     Met à jour vers la dernière release \${LATEST:-inconnue}"
    echo "  linux-monitor remove     Supprime Linux-Monitor du serveur"
    echo "  linux-monitor status     Statut du service systemd"
    echo "  linux-monitor restart    Redémarre le service"
    echo "  linux-monitor logs       Affiche les logs en direct"
    ;;
esac
EOF
  chmod +x "$CLI_PATH"
}

# ------------------------------------------------------------------------------
# Actions 1 & 2 : INSTALLER ou METTRE À JOUR (sur la dernière release)
# ------------------------------------------------------------------------------
if [[ "$ACTION" == "update" ]]; then
  if [[ ! -d "$INSTALL_DIR" ]]; then
    warn "Aucune installation détectée dans ${INSTALL_DIR}. Bascule en mode installation..."
    ACTION="install"
  else
    show_versions
    # Conserver le port déjà configuré dans le service systemd si présent
    if [[ -f "/etc/systemd/system/${SERVICE_NAME}.service" ]]; then
      EXISTING_PORT="$(grep -E '^Environment=PORT=' "/etc/systemd/system/${SERVICE_NAME}.service" | cut -d= -f3 || true)"
      if [[ -n "$EXISTING_PORT" ]]; then
        PORT="$EXISTING_PORT"
      fi
    fi
  fi
fi

install_packages
ok "Dépendances prêtes : node $(node -v), dotnet $(dotnet --version)"

# Nouvelle tentative si curl n'était pas encore installé au lancement
if [[ -z "$LATEST_API_TAG" || -z "$LATEST_DASH_TAG" ]]; then
  fetch_latest_versions
fi

if [[ -n "$LATEST_API_TAG" ]]; then
  API_REF="$LATEST_API_TAG"
  API_IS_TAG="true"
  ok "Version latest API détectée : ${LATEST_API_TAG}"
else
  API_REF="$API_FALLBACK_BRANCH"
  API_IS_TAG="false"
  warn "Aucun tag vX.Y.Z trouvé pour l'API, utilisation de la branche ${API_FALLBACK_BRANCH}."
fi

if [[ -n "$LATEST_DASH_TAG" ]]; then
  DASH_REF="$LATEST_DASH_TAG"
  DASH_IS_TAG="true"
  ok "Version latest Panel détectée : ${LATEST_DASH_TAG}"
else
  DASH_REF="$DASHBOARD_FALLBACK_BRANCH"
  DASH_IS_TAG="false"
  warn "Aucun tag vX.Y.Z trouvé pour le Panel, utilisation de la branche ${DASHBOARD_FALLBACK_BRANCH}."
fi

mkdir -p "$INSTALL_DIR/src" "$INSTALL_DIR/data" "$INSTALL_DIR/publish"

sync_repo_to_ref "$API_REPO" "$INSTALL_DIR/src/api" "$API_REF" "$API_IS_TAG"
sync_repo_to_ref "$DASHBOARD_REPO" "$INSTALL_DIR/src/dashboard" "$DASH_REF" "$DASH_IS_TAG"

# Conserver une copie locale du script pour les futures commandes `linux-monitor update`
if [[ -f "$INSTALL_DIR/src/api/install.sh" ]]; then
  cp "$INSTALL_DIR/src/api/install.sh" "$INSTALL_DIR/install.sh"
  chmod +x "$INSTALL_DIR/install.sh"
fi

log "Compilation du Dashboard (${DASH_REF})..."
cd "$INSTALL_DIR/src/dashboard"
npm ci --no-audit --no-fund || npm install --no-audit --no-fund
npm run build
ok "Dashboard compilé."

log "Compilation et publication de l'API .NET 8 (${API_REF})..."
dotnet publish "$INSTALL_DIR/src/api/Linux-Monitor-API/Linux-Monitor-API.csproj" \
  -c Release \
  -o "$INSTALL_DIR/publish"

rm -rf "$INSTALL_DIR/publish/wwwroot"
cp -r "$INSTALL_DIR/src/dashboard/dist" "$INSTALL_DIR/publish/wwwroot"

# Enregistrer les versions installées (pour le panel web & la CLI SSH)
RESOLVED_DASH_VER="${LATEST_DASH_TAG:-v1.0.0}"
RESOLVED_API_VER="${LATEST_API_TAG:-v1.0.0}"
cat > "$INSTALL_DIR/publish/wwwroot/version.json" <<EOF
{
  "version": "${RESOLVED_DASH_VER}"
}
EOF
cat > "$INSTALL_DIR/versions.env" <<EOF
API_VERSION=${RESOLVED_API_VER}
DASHBOARD_VERSION=${RESOLVED_DASH_VER}
UPDATED_AT=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
EOF

install_cli_helper
ok "CLI SSH installée : ${CLI_PATH}"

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
  systemctl enable "${SERVICE_NAME}.service"
  systemctl restart "${SERVICE_NAME}.service"
  ok "Service ${SERVICE_NAME}.service démarré !"
else
  warn "systemd n'est pas actif sur cet environnement. Lancement manuel possible via :"
  echo "  PORT=${PORT} FRONTEND_DIST_PATH=${INSTALL_DIR}/publish/wwwroot DATA_DIR=${INSTALL_DIR}/data dotnet ${INSTALL_DIR}/publish/Linux-Monitor-API.dll"
fi

SERVER_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
SERVER_IP="${SERVER_IP:-localhost}"

echo ""
echo -e "${GREEN}======================================================================${NC}"
if [[ "$ACTION" == "update" ]]; then
  echo -e "${GREEN}  Linux-Monitor mis à jour avec succès !${NC}"
else
  echo -e "${GREEN}  Linux-Monitor installé avec succès !${NC}"
fi
echo -e "${GREEN}======================================================================${NC}"
echo -e "  Panel & API   : ${BLUE}http://${SERVER_IP}:${PORT}${NC}"
echo -e "  Version API   : ${CYAN}${RESOLVED_API_VER}${NC}"
echo -e "  Version Panel : ${CYAN}${RESOLVED_DASH_VER}${NC}"
echo -e "  Données       : ${INSTALL_DIR}/data (conservées lors des MAJ)"
echo -e "  Version SSH   : linux-monitor version"
echo -e "  Mise à jour   : sudo linux-monitor update"
echo -e "  Suppression   : sudo linux-monitor remove"
echo -e "${GREEN}======================================================================${NC}"