#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Linux-Monitor — Installation, Mise à jour & Suppression
# Organisation : https://github.com/Tools-Linux
# ==============================================================================

INSTALL_DIR="/opt/linux-monitor"
SERVICE_NAME="linux-monitor"
CLI_PATH="/usr/local/bin/linux-monitor"
PORT="5000"
MAINTENANCE_ACTION=""

API_REPO_SLUG="Tools-Linux/Linux-Monitor-API"
DASHBOARD_REPO_SLUG="Tools-Linux/Linux-Monitor-Dashboard"
API_REPO="https://github.com/${API_REPO_SLUG}.git"
DASHBOARD_REPO="https://github.com/${DASHBOARD_REPO_SLUG}.git"
API_FALLBACK_BRANCH="main"
DASHBOARD_FALLBACK_BRANCH="master"

ACTION=""
CHANNEL="stable"
PROGRESS_STEPS=7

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

progress() {
  local step="$1"
  local message="$2"
  local width=24
  local filled_count=$((step * width / PROGRESS_STEPS))
  local empty_count=$((width - filled_count))
  local filled empty
  printf -v filled '%*s' "$filled_count" ''
  printf -v empty '%*s' "$empty_count" ''
  filled="${filled// /#}"
  empty="${empty// /-}"
  printf '%b[%s%s] %3d%% %s%b\n' "$CYAN" "$filled" "$empty" "$((step * 100 / PROGRESS_STEPS))" "$message" "$NC"
}

usage() {
  cat <<EOF
Usage: sudo bash install.sh [action] [options]

Actions (3 options) :
  --install          Installe l'API et le Panel depuis les dernières releases
  --update           Met à jour l'API et le Panel depuis les dernières releases
  --remove           Supprime complètement Linux-Monitor (alias: --uninstall)
  --version          Affiche les versions installées et disponibles
  --maintenance <on|off>
                     Active ou désactive la page de maintenance

Options :
  --port <PORT>      Port d'écoute HTTP (défaut: 5000)
  --dir <PATH>       Répertoire d'installation (défaut: /opt/linux-monitor)
  --beta             Installe la dernière pré-release GitHub au lieu de la stable
  -h, --help         Affiche cette aide

Sans argument, un menu interactif est proposé.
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
    --maintenance)
      MAINTENANCE_ACTION="${2:-}"
      [[ "$MAINTENANCE_ACTION" == "on" || "$MAINTENANCE_ACTION" == "off" ]] \
        || err "Utilisation : --maintenance on|off"
      ACTION="maintenance"
      shift 2
      ;;
    --beta)
      CHANNEL="beta"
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
      usage
      exit 0
      ;;
    *)
      err "Option inconnue : $1 (utilisez --help)"
      ;;
  esac
done

# Résout le tag d'une release publiée, séparément pour chaque dépôt.
get_release_tag() {
  local repo_slug="$1"
  local tag=""
  local releases_url="https://api.github.com/repos/${repo_slug}/releases"

  if [[ "$CHANNEL" == "beta" ]]; then
    if command -v jq >/dev/null 2>&1; then
      tag="$(curl -fsSL --retry 2 --connect-timeout 10 --max-time 30 \
        -H "Accept: application/vnd.github+json" \
        -H "User-Agent: Linux-Monitor-Installer" \
        "${releases_url}?per_page=100" \
        | jq -r '[.[] | select(.prerelease and ( .draft | not )) | .tag_name][0] // empty' \
        || true)"
    fi
  else
    tag="$(curl -fsSL --retry 2 --connect-timeout 10 --max-time 30 \
      -H "Accept: application/vnd.github+json" \
      -H "User-Agent: Linux-Monitor-Installer" \
      "https://api.github.com/repos/${repo_slug}/releases/latest" 2>/dev/null \
      | sed -nE 's/^[[:space:]]*"tag_name":[[:space:]]*"([^"]+)".*/\1/p' \
      | head -n 1 || true)"
  fi

  if [[ -z "$tag" && "$CHANNEL" == "stable" ]]; then
    if command -v jq >/dev/null 2>&1; then
      tag="$(curl -fsSL --retry 2 --connect-timeout 10 --max-time 30 \
        -H "Accept: application/vnd.github+json" \
        -H "User-Agent: Linux-Monitor-Installer" \
        "https://api.github.com/repos/${repo_slug}/tags?per_page=100" \
        | jq -r '.[].name | select(test("^[vV]?[0-9]+\\.[0-9]+\\.[0-9]+$"))' \
        | sort -V | tail -n 1 || true)"
    fi
  fi

  printf '%s' "$tag"
}

show_versions() {
  local cur_api="non installée"
  local cur_dash="non installé"

  if [[ -f "${INSTALL_DIR}/versions.env" ]]; then
    # shellcheck disable=SC1090
    source "${INSTALL_DIR}/versions.env"
    cur_api="${API_VERSION:-inconnue}"
    cur_dash="${DASHBOARD_VERSION:-inconnue}"
  fi

  local channel_name="stable"
  [[ "$CHANNEL" == "beta" ]] && channel_name="beta"
  local latest_api latest_dash
  latest_api="$(get_release_tag "$API_REPO_SLUG")"
  latest_dash="$(get_release_tag "$DASHBOARD_REPO_SLUG")"

  echo ""
  echo -e "${BOLD}=== Versions Linux-Monitor ===${NC}"
  echo -e "  Canal           : ${CYAN}${channel_name}${NC}"
  echo -e "  API (.NET 8)    : installée ${CYAN}${cur_api}${NC} | disponible ${GREEN}${latest_api:-indisponible}${NC}"
  echo -e "  Panel Dashboard : installé ${CYAN}${cur_dash}${NC} | disponible ${GREEN}${latest_dash:-indisponible}${NC}"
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
    echo ""
    echo "  1) Installer Linux-Monitor (dernières versions stables)"
    echo "  2) Installer Linux-Monitor (dernières versions bêta)"
    echo "  3) Mettre à jour (dernières versions stables)"
    echo "  4) Mettre à jour (dernières versions bêta)"
    echo "  5) Supprimer Linux-Monitor"
    echo ""
    read -r -p "Votre choix [1-5] : " choice < /dev/tty
    case "$choice" in
      1) ACTION="install" ;;
      2) ACTION="install"; CHANNEL="beta" ;;
      3) ACTION="update" ;;
      4) ACTION="update"; CHANNEL="beta" ;;
      5) ACTION="remove" ;;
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

send_discord_notification() {
  local title="$1"
  local description="$2"
  local color="$3"
  local config_file="${INSTALL_DIR}/data/alerts.json"

  if [[ ! -r "$config_file" ]] || ! command -v jq >/dev/null 2>&1; then
    warn "Notification Discord ignorée : configuration ou jq indisponible."
    return 1
  fi

  local webhook
  webhook="$(jq -r '.discordWebhookUrl // empty' "$config_file")"
  if [[ -z "$webhook" ]]; then
    warn "Notification Discord ignorée : aucun webhook configuré."
    return 1
  fi

  local payload
  payload="$(jq -n \
    --arg title "$title" \
    --arg description "$description" \
    --arg host "$(hostname)" \
    --argjson color "$color" \
    '{username:"Linux-Monitor",embeds:[{title:$title,description:($description + " • " + $host),color:$color,timestamp:(now|todate)}]}')"
  if ! curl -fsS --connect-timeout 5 --max-time 10 \
      -H "Content-Type: application/json" -d "$payload" "$webhook" >/dev/null; then
    warn "Impossible d'envoyer la notification Discord."
    return 1
  fi
}

set_maintenance() {
  local marker="${INSTALL_DIR}/data/maintenance.enabled"
  mkdir -p "${INSTALL_DIR}/data"

  if [[ "$MAINTENANCE_ACTION" == "on" ]]; then
    if [[ -e "$marker" ]]; then
      log "Le mode maintenance est déjà actif."
      return 0
    fi
    : > "$marker"
    chmod 600 "$marker"
    ok "Mode maintenance activé."
    send_discord_notification "Maintenance activée" "Le panel Linux-Monitor est temporairement indisponible." 16096779 || true
    return 0
  fi

  if [[ ! -e "$marker" ]]; then
    log "Le mode maintenance est déjà désactivé."
    return 0
  fi
  rm -f "$marker"
  ok "Mode maintenance désactivé."
  send_discord_notification "Maintenance terminée" "Le panel Linux-Monitor est de nouveau disponible." 1096065 || true
}

if [[ "$ACTION" == "maintenance" ]]; then
  set_maintenance
  exit 0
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
# Installation des dépendances système (git, curl, Node.js 26, .NET 8 SDK)
# ------------------------------------------------------------------------------
install_packages() {
  if command -v apt-get >/dev/null 2>&1; then
    log "Vérification des paquets APT..."
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq
    apt-get install -y -qq curl git jq ca-certificates gnupg

    if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | tr -d 'v' | cut -d. -f1)" -lt 22 ]]; then
      log "Installation de Node.js 26 LTS..."
      curl -fsSL https://deb.nodesource.com/setup_26.x | bash -
      apt-get install -y -qq nodejs
    fi

    if ! command -v dotnet >/dev/null 2>&1 || ! dotnet --list-sdks | grep -q '^8\.'; then
      log "Installation du SDK .NET 8..."
      if apt-cache show dotnet-sdk-8.0 >/dev/null 2>&1; then
        apt-get install -y -qq dotnet-sdk-8.0
      else
        # Nom imprévisible : un autre utilisateur du serveur ne peut pas remplacer ce fichier lancé en root.
        dotnet_installer="$(mktemp)"
        curl -fsSL https://dot.net/v1/dotnet-install.sh -o "$dotnet_installer"
        bash "$dotnet_installer" --channel 8.0 --install-dir /usr/share/dotnet
        ln -sf /usr/share/dotnet/dotnet /usr/local/bin/dotnet
        rm -f "$dotnet_installer"
      fi
    fi
  elif command -v dnf >/dev/null 2>&1; then
    log "Installation des dépendances via DNF..."
    dnf install -y git curl jq nodejs npm dotnet-sdk-8.0
  else
    warn "Gestionnaire de paquets non reconnu (apt/dnf). Vérification des outils existants..."
    for cmd in git curl jq node npm dotnet; do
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
    log "Récupération de $(basename "$target_dir") (${ref})..."
    git -C "$target_dir" fetch --all --tags --prune --force
  else
    log "Clonage de $(basename "$target_dir")..."
    git clone "$repo_url" "$target_dir"
    git -C "$target_dir" fetch --tags --force
  fi

  if [[ "$is_tag" == "true" ]]; then
    git -C "$target_dir" checkout --force "tags/${ref}" \
      || err "Le tag ${ref} n'existe pas dans ${repo_url}"
  else
    git -C "$target_dir" fetch origin "$ref" \
      || err "La branche ${ref} est introuvable dans ${repo_url}"
    git -C "$target_dir" checkout --force --detach FETCH_HEAD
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
  maintenance)
    case "\${2:-}" in
      on|off)
        exec bash "\${INSTALL_DIR}/install.sh" --maintenance "\$2"
        ;;
      *)
        echo "Usage : sudo linux-monitor maintenance <on|off>"
        exit 2
        ;;
    esac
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
    echo "Linux-Monitor — Commandes disponibles :"
    echo "  linux-monitor version    Affiche les versions API & Panel"
    echo "  linux-monitor update     Met à jour Linux-Monitor"
    echo "  linux-monitor maintenance Active ou désactive la page de maintenance"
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
# Actions 1 & 2 : INSTALLER ou METTRE À JOUR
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

UPDATE_STARTED=false
UPDATE_OWNS_MAINTENANCE=false
finish_update() {
  local exit_code="$?"
  trap - EXIT

  if [[ "$UPDATE_STARTED" == "true" ]]; then
    if [[ "$UPDATE_OWNS_MAINTENANCE" == "true" ]]; then
      rm -f "${INSTALL_DIR}/data/maintenance.enabled"
    fi

    if [[ "$exit_code" -eq 0 ]]; then
      send_discord_notification "Mise à jour terminée" "Linux-Monitor a été mis à jour avec succès." 1096065 || true
    else
      send_discord_notification "Échec de la mise à jour" "La mise à jour Linux-Monitor a échoué (code ${exit_code})." 15680580 || true
    fi
  fi

  exit "$exit_code"
}

progress 1 "Vérification et installation des dépendances système"
install_packages
ok "Dépendances prêtes : node $(node -v), dotnet $(dotnet --version)"

progress 2 "Recherche des dernières releases ${CHANNEL}"
LATEST_API_TAG="$(get_release_tag "$API_REPO_SLUG")"
LATEST_DASH_TAG="$(get_release_tag "$DASHBOARD_REPO_SLUG")"

if [[ "$CHANNEL" == "beta" ]]; then
  [[ -n "$LATEST_API_TAG" ]] || err "Aucune pré-release GitHub disponible pour l'API."
  [[ -n "$LATEST_DASH_TAG" ]] || err "Aucune pré-release GitHub disponible pour le Dashboard."
fi

if [[ -n "$LATEST_API_TAG" ]]; then
  API_REF="$LATEST_API_TAG"
  API_IS_TAG="true"
else
  API_REF="$API_FALLBACK_BRANCH"
  API_IS_TAG="false"
  warn "Aucune release stable de l'API trouvée ; utilisation de la branche ${API_FALLBACK_BRANCH}."
fi

if [[ -n "$LATEST_DASH_TAG" ]]; then
  DASH_REF="$LATEST_DASH_TAG"
  DASH_IS_TAG="true"
else
  DASH_REF="$DASHBOARD_FALLBACK_BRANCH"
  DASH_IS_TAG="false"
  warn "Aucune release stable du Dashboard trouvée ; utilisation de la branche ${DASHBOARD_FALLBACK_BRANCH}."
fi

ok "API : ${API_REF} · Dashboard : ${DASH_REF}"

mkdir -p "$INSTALL_DIR/src" "$INSTALL_DIR/data" "$INSTALL_DIR/publish"

if [[ "$ACTION" == "update" ]]; then
  UPDATE_STARTED=true
  if [[ ! -e "${INSTALL_DIR}/data/maintenance.enabled" ]]; then
    : > "${INSTALL_DIR}/data/maintenance.enabled"
    chmod 600 "${INSTALL_DIR}/data/maintenance.enabled"
    UPDATE_OWNS_MAINTENANCE=true
    send_discord_notification "Maintenance activée" "Linux-Monitor est en maintenance pendant une mise à jour." 16096779 || true
  fi
  send_discord_notification "Mise à jour démarrée" "Une mise à jour Linux-Monitor est en cours." 3900150 || true
  trap finish_update EXIT
fi

progress 3 "Téléchargement des versions API et Dashboard"
sync_repo_to_ref "$API_REPO" "$INSTALL_DIR/src/api" "$API_REF" "$API_IS_TAG"
sync_repo_to_ref "$DASHBOARD_REPO" "$INSTALL_DIR/src/dashboard" "$DASH_REF" "$DASH_IS_TAG"

API_VERSION="$API_REF"
DASHBOARD_VERSION="$DASH_REF"
if [[ "$API_IS_TAG" != "true" ]]; then
  API_VERSION="${API_REF}-$(git -C "$INSTALL_DIR/src/api" rev-parse --short HEAD)"
fi
if [[ "$DASH_IS_TAG" != "true" ]]; then
  DASHBOARD_VERSION="${DASH_REF}-$(git -C "$INSTALL_DIR/src/dashboard" rev-parse --short HEAD)"
fi

# Conserver ce script depuis le Dashboard installé pour les futures mises à jour,
# y compris lorsque l'API sélectionnée est une ancienne release.
if [[ -f "$INSTALL_DIR/src/dashboard/install.sh" ]]; then
  # Keep the currently running script intact until the replacement is complete.
  installer_tmp="$(mktemp "${INSTALL_DIR}/install.sh.XXXXXX")"
  cp "$INSTALL_DIR/src/dashboard/install.sh" "$installer_tmp"
  chmod +x "$installer_tmp"
  mv -f "$installer_tmp" "$INSTALL_DIR/install.sh"
fi

progress 4 "Installation des dépendances et compilation du Dashboard ${DASHBOARD_VERSION}"
log "Compilation du Dashboard (${DASHBOARD_VERSION})..."
cd "$INSTALL_DIR/src/dashboard"
npm ci --no-audit --no-fund || npm install --no-audit --no-fund
npm run build
ok "Dashboard compilé."

progress 5 "Compilation et publication de l'API ${API_VERSION}"
log "Compilation et publication de l'API .NET 8 (${API_VERSION})..."
dotnet publish "$INSTALL_DIR/src/api/Linux-Monitor-API/Linux-Monitor-API.csproj" \
  -c Release \
  -o "$INSTALL_DIR/publish"

rm -rf "$INSTALL_DIR/publish/wwwroot"
cp -r "$INSTALL_DIR/src/dashboard/dist" "$INSTALL_DIR/publish/wwwroot"
if [[ -f "$INSTALL_DIR/src/dashboard/maintenance.html" ]]; then
  cp "$INSTALL_DIR/src/dashboard/maintenance.html" "$INSTALL_DIR/publish/wwwroot/maintenance.html"
elif [[ -f "$INSTALL_DIR/src/api/maintenance.html" ]]; then
  cp "$INSTALL_DIR/src/api/maintenance.html" "$INSTALL_DIR/publish/wwwroot/maintenance.html"
fi

# Enregistrer les versions installées (pour le panel web & la CLI SSH)
cat > "$INSTALL_DIR/publish/wwwroot/version.json" <<EOF
{
  "version": "${DASHBOARD_VERSION}"
}
EOF
cat > "$INSTALL_DIR/versions.env" <<EOF
API_VERSION=${API_VERSION}
DASHBOARD_VERSION=${DASHBOARD_VERSION}
UPDATED_AT=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
EOF

install_cli_helper
ok "CLI SSH installée : ${CLI_PATH}"

progress 6 "Configuration du service et de la commande linux-monitor"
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

# Sans mot de passe, le panel reste bloqué : récupérer le code qui permet d'en créer un.
SETUP_CODE=""
if systemctl is-active --quiet "${SERVICE_NAME}.service" 2>/dev/null; then
  log "Attente du démarrage de l'API..."
  for _ in {1..30}; do
    if curl -fsS --max-time 2 "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1; then
      SETUP_CODE="$(cat "${INSTALL_DIR}/data/setup-code" 2>/dev/null || true)"
      break
    fi
    sleep 1
  done
fi

progress 7 "Installation terminée"
echo ""
echo -e "${GREEN}======================================================================${NC}"
if [[ "$ACTION" == "update" ]]; then
  echo -e "${GREEN}  Linux-Monitor mis à jour avec succès !${NC}"
else
  echo -e "${GREEN}  Linux-Monitor installé avec succès !${NC}"
fi
echo -e "${GREEN}======================================================================${NC}"
echo -e "  Panel & API   : ${BLUE}http://${SERVER_IP}:${PORT}${NC}"
if [[ -n "$SETUP_CODE" ]]; then
  echo -e "  ${YELLOW}Code d'installation : ${BOLD}${SETUP_CODE}${NC}"
  echo -e "  Le panel le demande à la première ouverture, pour créer votre mot de passe."
fi
echo -e "  Canal         : ${CYAN}${CHANNEL}${NC}"
echo -e "  Version API   : ${CYAN}${API_VERSION}${NC}"
echo -e "  Version Panel : ${CYAN}${DASHBOARD_VERSION}${NC}"
echo -e "  Données       : ${INSTALL_DIR}/data (conservées lors des MAJ)"
echo -e "  Version SSH   : linux-monitor version"
echo -e "  Mise à jour   : sudo linux-monitor update"
echo -e "  Suppression   : sudo linux-monitor remove"
echo -e "${GREEN}======================================================================${NC}"