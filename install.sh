#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Linux-Monitor — Installation, Mise à jour (latest vX.Y.Z) & Suppression
# Organisation : https://github.com/Tools-Linux
# ==============================================================================

INSTALL_DIR="/opt/linux-monitor"
SERVICE_NAME="linux-monitor"
CLI_PATH="/usr/local/bin/linux-monitor"
LOG_FILE="/var/log/linux-monitor-install.log"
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
PROGRESS_TOTAL=7

GREEN='\033[0;32m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
ORANGE='\033[38;5;208m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
DIM='\033[2m'
BOLD='\033[1m'
NC='\033[0m'

log()  { echo -e "${BLUE}[Linux-Monitor]${NC} $*"; }
ok()   { echo -e "${GREEN}  ✓${NC} $*"; }
warn() { echo -e "${YELLOW}  ⚠${NC} $*"; }
err()  { echo -e "${RED}  ✗ [ERREUR]${NC} $*" >&2; exit 1; }

banner() {
local e=$'\e['
while IFS= read -r l; do printf '%s\n' "${l//@/$e}"; done <<'EOF'
               @0;38;2;238;238;238m▄▄██████▄▄@0m
             @0;38;2;238;238;238m▄████████████▄@0m
            @0;38;2;238;238;238m████▀████  ██████▄▄   @0;38;2;238;238;238m████████╗ ██████╗  ██████╗ ██╗     ███████╗@0m
           @0;38;2;238;238;238m▄███   ███████@0;38;2;238;238;238;48;2;255;140;0m▀▀▀▀@0;38;2;255;140;0m██   @0;38;2;238;238;238m╚══██╔══╝██╔═══██╗██╔═══██╗██║     ██╔════╝@0m
           @0;38;2;238;238;238m████   ▀███████@0;38;2;255;140;0;48;2;238;238;238m▀@0;38;2;255;140;0m▀▀     @0;38;2;225;225;225m   ██║   ██║   ██║██║   ██║██║     ███████╗@0m
          @0;38;2;238;238;238m▄████▄   ▀▀█████        @0;38;2;205;205;205m   ██║   ██║   ██║██║   ██║██║     ╚════██║@0m
          @0;38;2;238;238;238m███████▄     ▀██▄       @0;38;2;185;185;185m   ██║   ╚██████╔╝╚██████╔╝███████╗███████║@0m
         @0;38;2;238;238;238m▄██████▀        ██▄      @0;38;2;185;185;185m   ╚═╝    ╚═════╝  ╚═════╝ ╚══════╝╚══════╝@0m
        @0;38;2;238;238;238m███████▀          ██      @0;38;2;255;140;0m━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━@0m
      @0;38;2;238;238;238m▄████████     ▄      ██▄    @0;38;2;255;175;0m██╗     ██╗███╗   ██╗██╗   ██╗██╗  ██╗@0m
     @0;38;2;238;238;238m▄████████   ▄███      ▀███   @0;38;2;255;175;0m██║     ██║████╗  ██║██║   ██║╚██╗██╔╝@0m
    @0;38;2;238;238;238m▄█████████  ▄███    ▄▄  ███   @0;38;2;255;140;0m██║     ██║██╔██╗ ██║██║   ██║ ╚███╔╝@0m
   @0;38;2;238;238;238m███████████  ▀███▄▄▄███  ███   @0;38;2;255;140;0m██║     ██║██║╚██╗██║██║   ██║ ██╔██╗@0m
  @0;38;2;238;238;238m▄█████▀ ███   ████████▀   ███   @0;38;2;255;95;0m███████╗██║██║ ╚████║╚██████╔╝██╔╝ ██╗@0m
  @0;38;2;238;238;238m█████▀ ███▀ ▄█████▀▀▀     ███   @0;38;2;255;95;0m╚══════╝╚═╝╚═╝  ╚═══╝ ╚═════╝ ╚═╝  ╚═╝@0m
  @0;38;2;238;238;238m███▀ ▄██▀  █████▀         ██▀@0m
 @0;38;2;238;238;238m████  ██▀ ▄█████           ██    @0;38;2;138;138;138mLinux-Monitor — Supervision Serveur Linux@0m
  @0;38;2;238;238;238m██   ▀ ▄█████▀           ██@0m
  @0;38;2;238;238;238m▀     ▄█████            ▄█▀@0m
      @0;38;2;238;238;238m▄███████           ▄█▀@0m
     @0;38;2;238;238;238m▄████████         ▄██▀@0m
   @0;38;2;238;238;238m▄██████████▄      ▄███▀@0m
 @0;38;2;238;238;238m▄██████████████▄▄▄███▀▀@0m
 @0;38;2;238;238;238m████▀▀  ▀@0;38;2;238;238;238;48;2;255;140;0m▀▀▀@0;38;2;238;238;238m▀▀▀▀@0;38;2;238;238;238;48;2;255;140;0m▀▀▀@0m
        @0;38;2;255;140;0m▄██████▄▀█████▄▄@0m
EOF
}

# ------------------------------------------------------------------------------
# Barre de progression visuelle + spinner en temps réel
# ------------------------------------------------------------------------------
render_bar() {
  local pct="$1"
  local width=26
  local filled=$((pct * width / 100))
  local empty=$((width - filled))
  local bar_filled="" bar_empty=""
  local i
  for ((i = 0; i < filled; i++)); do bar_filled+="█"; done
  for ((i = 0; i < empty; i++)); do bar_empty+="░"; done
  printf '%b%s%b%s%b' "$CYAN" "$bar_filled" "$DIM" "$bar_empty" "$NC"
}

draw_progress() {
  local step="$1"
  local message="$2"
  local pct=$((step * 100 / PROGRESS_TOTAL))
  local bar
  bar="$(render_bar "$pct")"
  printf '\r\033[K%b[%s%b] %3d%% %b(%d/%d)%b %s\n' \
    "$BOLD" "$bar" "$BOLD" "$pct" "$DIM" "$step" "$PROGRESS_TOTAL" "$NC" "$message"
}

# Exécute une commande en arrière-plan avec barre de progression animée + spinner.
# En cas d'erreur, affiche les dernières lignes du fichier de log.
run_step() {
  local step="$1"
  local label="$2"
  shift 2

  mkdir -p "$(dirname "$LOG_FILE")" 2>/dev/null || true
  {
    echo ""
    echo "================================================================"
    echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] STEP ${step}/${PROGRESS_TOTAL} : ${label}"
    echo "================================================================"
  } >> "$LOG_FILE"

  local pct_start=$(((step - 1) * 100 / PROGRESS_TOTAL))
  local pct_end=$((step * 100 / PROGRESS_TOTAL))
  local start_ts
  start_ts="$(date +%s)"

  if [[ -t 1 ]]; then
    local frames=('⠋' '⠙' '⠹' '⠸' '⠼' '⠴' '⠦' '⠧' '⠇' '⠏')
    local idx=0
    local pid rc elapsed bar cur_pct

    "$@" >> "$LOG_FILE" 2>&1 &
    pid=$!

    while kill -0 "$pid" 2>/dev/null; do
      elapsed=$(( $(date +%s) - start_ts ))
      # Avance légèrement la barre pendant l'étape sans dépasser pct_end - 2
      cur_pct=$(( pct_start + (elapsed * (pct_end - pct_start)) / (elapsed + 12) ))
      if (( cur_pct >= pct_end )); then cur_pct=$((pct_end - 1)); fi
      if (( cur_pct < pct_start )); then cur_pct="$pct_start"; fi
      bar="$(render_bar "$cur_pct")"
      printf '\r\033[K%b[%s%b] %3d%% %b(%d/%d)%b %b%s%b %s %b(%ds)%b' \
        "$BOLD" "$bar" "$BOLD" "$cur_pct" "$DIM" "$step" "$PROGRESS_TOTAL" "$NC" \
        "$ORANGE" "${frames[$idx]}" "$NC" "$label" "$DIM" "$elapsed" "$NC"
      idx=$(( (idx + 1) % ${#frames[@]} ))
      sleep 0.12
    done

    set +e
    wait "$pid"
    rc=$?
    set -e

    elapsed=$(( $(date +%s) - start_ts ))
    if [[ "$rc" -eq 0 ]]; then
      bar="$(render_bar "$pct_end")"
      printf '\r\033[K%b[%s%b] %3d%% %b(%d/%d)%b %b✓%b %s %b(%ds)%b\n' \
        "$BOLD" "$bar" "$BOLD" "$pct_end" "$DIM" "$step" "$PROGRESS_TOTAL" "$NC" \
        "$GREEN" "$NC" "$label" "$DIM" "$elapsed" "$NC"
    else
      bar="$(render_bar "$pct_start")"
      printf '\r\033[K%b[%s%b] %3d%% %b(%d/%d)%b %b✗%b %s %b(échec après %ds)%b\n' \
        "$BOLD" "$bar" "$BOLD" "$pct_start" "$DIM" "$step" "$PROGRESS_TOTAL" "$NC" \
        "$RED" "$NC" "$label" "$DIM" "$elapsed" "$NC"
      echo ""
      echo -e "${RED}${BOLD}Dernières lignes du journal (${LOG_FILE}) :${NC}"
      tail -n 35 "$LOG_FILE" >&2 || true
      err "L'étape « ${label} » a échoué (code ${rc}). Consultez ${LOG_FILE}."
    fi
  else
    echo -e "${CYAN}[${step}/${PROGRESS_TOTAL}]${NC} ${label}..."
    if ! "$@" >> "$LOG_FILE" 2>&1; then
      echo -e "${RED}${BOLD}Dernières lignes du journal (${LOG_FILE}) :${NC}" >&2
      tail -n 35 "$LOG_FILE" >&2 || true
      err "L'étape « ${label} » a échoué. Consultez ${LOG_FILE}."
    fi
    draw_progress "$step" "${GREEN}✓${NC} ${label}"
  fi
}

usage() {
  cat <<EOF
Usage: sudo bash install.sh [action] [options]

Actions :
  --install          Installe l'API et le Panel depuis les dernières releases GitHub
  --update           Met à jour l'API et le Panel depuis les dernières releases GitHub
  --remove           Supprime complètement Linux-Monitor (alias: --uninstall)
  --version          Affiche les versions installées et les dernières releases GitHub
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

# ------------------------------------------------------------------------------
# Résolution fiable de la dernière release GitHub (tolère JSON minifié & rate-limit)
# ------------------------------------------------------------------------------
get_release_tag() {
  local repo_slug="$1"
  local tag=""
  local json=""

  if [[ "$CHANNEL" == "beta" ]]; then
    json="$(curl -fsSL --retry 2 --connect-timeout 10 --max-time 25 \
      -H "Accept: application/vnd.github+json" \
      -H "User-Agent: Linux-Monitor-Installer" \
      "https://api.github.com/repos/${repo_slug}/releases?per_page=100" 2>/dev/null || true)"
    if [[ -n "$json" ]] && command -v jq >/dev/null 2>&1; then
      tag="$(printf '%s' "$json" \
        | jq -r '[.[] | select(.prerelease and (.draft | not)) | .tag_name][0] // empty' 2>/dev/null || true)"
    fi
    if [[ -z "$tag" ]] && command -v git >/dev/null 2>&1; then
      tag="$(git ls-remote --tags --refs "https://github.com/${repo_slug}.git" 2>/dev/null \
        | awk '{print $2}' | sed 's|^refs/tags/||' \
        | grep -E '^[vV]?[0-9]+\.[0-9]+\.[0-9]+-(alpha|beta|rc)' \
        | sort -V | tail -n 1 || true)"
    fi
  else
    # 1) API GitHub /releases/latest (fonctionne sur JSON indenté ET minifié)
    json="$(curl -fsSL --retry 2 --connect-timeout 10 --max-time 25 \
      -H "Accept: application/vnd.github+json" \
      -H "User-Agent: Linux-Monitor-Installer" \
      "https://api.github.com/repos/${repo_slug}/releases/latest" 2>/dev/null || true)"
    if [[ -n "$json" ]]; then
      if command -v jq >/dev/null 2>&1; then
        tag="$(printf '%s' "$json" | jq -r '.tag_name // empty' 2>/dev/null || true)"
      fi
      if [[ -z "$tag" ]]; then
        tag="$(printf '%s' "$json" \
          | grep -oE '"tag_name"[[:space:]]*:[[:space:]]*"[^"]+"' \
          | head -n 1 | cut -d'"' -f4 || true)"
      fi
    fi

    # 2) Fallback API GitHub /tags (tri sémantique strict, pas de regex gloutonne)
    if [[ -z "$tag" ]]; then
      json="$(curl -fsSL --retry 2 --connect-timeout 10 --max-time 25 \
        -H "Accept: application/vnd.github+json" \
        -H "User-Agent: Linux-Monitor-Installer" \
        "https://api.github.com/repos/${repo_slug}/tags?per_page=100" 2>/dev/null || true)"
      if [[ -n "$json" ]]; then
        if command -v jq >/dev/null 2>&1; then
          tag="$(printf '%s' "$json" \
            | jq -r '.[].name | select(test("^[vV]?[0-9]+\\.[0-9]+\\.[0-9]+$"))' 2>/dev/null \
            | sort -V | tail -n 1 || true)"
        else
          tag="$(printf '%s' "$json" \
            | grep -oE '"name"[[:space:]]*:[[:space:]]*"[vV]?[0-9]+\.[0-9]+\.[0-9]+"' \
            | cut -d'"' -f4 | sort -V | tail -n 1 || true)"
        fi
      fi
    fi

    # 3) Fallback ultime sans rate-limit GitHub API : git ls-remote --tags
    if [[ -z "$tag" ]] && command -v git >/dev/null 2>&1; then
      tag="$(git ls-remote --tags --refs "https://github.com/${repo_slug}.git" 2>/dev/null \
        | awk '{print $2}' | sed 's|^refs/tags/||' \
        | grep -E '^[vV]?[0-9]+\.[0-9]+\.[0-9]+$' \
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

  local latest_api latest_dash
  latest_api="$(get_release_tag "$API_REPO_SLUG")"
  latest_dash="$(get_release_tag "$DASHBOARD_REPO_SLUG")"

  echo ""
  echo -e "${BOLD}=== Versions Linux-Monitor ===${NC}"
  echo -e "  Canal           : ${CYAN}${CHANNEL}${NC}"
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
    banner
    echo ""
    echo -e "${CYAN}${BOLD}====================================================${NC}"
    echo -e "${CYAN}${BOLD}       Linux-Monitor — Gestionnaire Serveur         ${NC}"
    echo -e "${CYAN}${BOLD}====================================================${NC}"
    echo ""
    echo "  1) Installer Linux-Monitor (dernières versions stables)"
    echo "  2) Installer Linux-Monitor (dernières versions bêta)"
    echo "  3) Mettre à jour (dernières versions stables)"
    echo "  4) Mettre à jour (dernières versions bêta)"
    echo "  5) Vérifier les versions installées / disponibles"
    echo "  6) Supprimer Linux-Monitor"
    echo ""
    read -r -p "Votre choix [1-6] : " choice < /dev/tty
    case "$choice" in
      1) ACTION="install" ;;
      2) ACTION="install"; CHANNEL="beta" ;;
      3) ACTION="update" ;;
      4) ACTION="update"; CHANNEL="beta" ;;
      5) show_versions; exit 0 ;;
      6) ACTION="remove" ;;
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
    return 1
  fi

  local webhook
  webhook="$(jq -r '.discordWebhookUrl // empty' "$config_file")"
  if [[ -z "$webhook" ]]; then
    return 1
  fi

  local payload
  payload="$(jq -n \
    --arg title "$title" \
    --arg description "$description" \
    --arg host "$(hostname)" \
    --argjson color "$color" \
    '{username:"Linux-Monitor",embeds:[{title:$title,description:($description + " • " + $host),color:$color,timestamp:(now|todate)}]}')"
  curl -fsS --connect-timeout 5 --max-time 10 \
    -H "Content-Type: application/json" -d "$payload" "$webhook" >/dev/null 2>&1 || return 1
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
# Action : SUPPRIMER
# ------------------------------------------------------------------------------
do_remove() {
  PROGRESS_TOTAL=3
  echo ""
  run_step 1 "Arrêt et suppression du service systemd" bash -c "
    if command -v systemctl >/dev/null 2>&1; then
      systemctl stop '${SERVICE_NAME}' 2>/dev/null || true
      systemctl disable '${SERVICE_NAME}' 2>/dev/null || true
      rm -f '/etc/systemd/system/${SERVICE_NAME}.service'
      systemctl daemon-reload 2>/dev/null || true
    fi
  "
  run_step 2 "Suppression de la CLI (${CLI_PATH})" rm -f "$CLI_PATH"
  run_step 3 "Suppression des fichiers (${INSTALL_DIR})" rm -rf "$INSTALL_DIR"
  echo ""
  ok "Linux-Monitor (API, Panel, service systemd et CLI) a été supprimé."
}

if [[ "$ACTION" == "remove" ]]; then
  do_remove
  exit 0
fi

# ------------------------------------------------------------------------------
# Installation des dépendances système (git, curl, jq, Node.js 26, .NET 8 SDK)
# ------------------------------------------------------------------------------
install_packages() {
  if command -v apt-get >/dev/null 2>&1; then
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq
    apt-get install -y -qq curl git jq ca-certificates gnupg

    if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | tr -d 'v' | cut -d. -f1)" -lt 22 ]]; then
      curl -fsSL https://deb.nodesource.com/setup_26.x | bash -
      apt-get install -y -qq nodejs
    fi

    if ! command -v dotnet >/dev/null 2>&1 || ! dotnet --list-sdks | grep -q '^8\.'; then
      if apt-cache show dotnet-sdk-8.0 >/dev/null 2>&1; then
        apt-get install -y -qq dotnet-sdk-8.0
      else
        dotnet_installer="$(mktemp)"
        curl -fsSL https://dot.net/v1/dotnet-install.sh -o "$dotnet_installer"
        bash "$dotnet_installer" --channel 8.0 --install-dir /usr/share/dotnet
        ln -sf /usr/share/dotnet/dotnet /usr/local/bin/dotnet
        rm -f "$dotnet_installer"
      fi
    fi
  elif command -v dnf >/dev/null 2>&1; then
    dnf install -y git curl jq nodejs npm dotnet-sdk-8.0
  else
    for cmd in git curl jq node npm dotnet; do
      command -v "$cmd" >/dev/null 2>&1 || { echo "Outil requis introuvable : $cmd" >&2; return 1; }
    done
  fi
}

sync_repo_to_ref() {
  local repo_url="$1"
  local target_dir="$2"
  local ref="$3"
  local is_tag="$4"

  if [[ -d "$target_dir/.git" ]]; then
    git -C "$target_dir" fetch --all --tags --prune --force
  else
    git clone "$repo_url" "$target_dir"
    git -C "$target_dir" fetch --tags --force
  fi

  if [[ "$is_tag" == "true" ]]; then
    git -C "$target_dir" checkout --force "tags/${ref}"
  else
    git -C "$target_dir" fetch origin "$ref"
    git -C "$target_dir" checkout --force --detach FETCH_HEAD
  fi
}

download_sources() {
  sync_repo_to_ref "$API_REPO" "$INSTALL_DIR/src/api" "$API_REF" "$API_IS_TAG"
  sync_repo_to_ref "$DASHBOARD_REPO" "$INSTALL_DIR/src/dashboard" "$DASH_REF" "$DASH_IS_TAG"
}

build_dashboard() {
  cd "$INSTALL_DIR/src/dashboard"
  npm ci --no-audit --no-fund || npm install --no-audit --no-fund
  npm run build
}

build_api() {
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
    echo "  linux-monitor version     Affiche les versions API & Panel"
    echo "  linux-monitor update      Met à jour Linux-Monitor (option : --beta)"
    echo "  linux-monitor maintenance Active ou désactive la page de maintenance"
    echo "  linux-monitor remove      Supprime Linux-Monitor du serveur"
    echo "  linux-monitor status      Statut du service systemd"
    echo "  linux-monitor restart     Redémarre le service"
    echo "  linux-monitor logs        Affiche les logs en direct"
    ;;
esac
EOF
  chmod +x "$CLI_PATH"
}

configure_service() {
  install_cli_helper
  if command -v systemctl >/dev/null 2>&1 && [[ -d /run/systemd/system ]]; then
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
  fi
}

wait_for_api() {
  if command -v systemctl >/dev/null 2>&1 && systemctl is-active --quiet "${SERVICE_NAME}.service" 2>/dev/null; then
    local i
    for i in {1..30}; do
      if curl -fsS --max-time 2 "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1; then
        return 0
      fi
      sleep 1
    done
  fi
  return 0
}

# ------------------------------------------------------------------------------
# Actions : INSTALLER ou METTRE À JOUR
# ------------------------------------------------------------------------------
if [[ "$ACTION" == "update" ]]; then
  if [[ ! -d "$INSTALL_DIR" ]]; then
    warn "Aucune installation détectée dans ${INSTALL_DIR}. Bascule en mode installation..."
    ACTION="install"
  else
    show_versions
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
      send_discord_notification "Mise à jour terminée" "Linux-Monitor a été mis à jour avec succès (API ${API_VERSION:-?} · Panel ${DASHBOARD_VERSION:-?})." 1096065 || true
    else
      send_discord_notification "Échec de la mise à jour" "La mise à jour Linux-Monitor a échoué (code ${exit_code})." 15680580 || true
    fi
  fi

  exit "$exit_code"
}

echo ""
log "Journal détaillé : ${DIM}${LOG_FILE}${NC}"
echo ""

# Étape 1 : Dépendances système
run_step 1 "Vérification et installation des dépendances (Node.js 26, .NET 8, git, jq)" install_packages

# Étape 2 : Résolution des releases GitHub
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

draw_progress 2 "${GREEN}✓${NC} Releases résolues (${CHANNEL}) : API ${CYAN}${API_REF}${NC} · Panel ${CYAN}${DASH_REF}${NC}"

mkdir -p "$INSTALL_DIR/src" "$INSTALL_DIR/data" "$INSTALL_DIR/publish"

if [[ "$ACTION" == "update" ]]; then
  UPDATE_STARTED=true
  if [[ ! -e "${INSTALL_DIR}/data/maintenance.enabled" ]]; then
    : > "${INSTALL_DIR}/data/maintenance.enabled"
    chmod 600 "${INSTALL_DIR}/data/maintenance.enabled"
    UPDATE_OWNS_MAINTENANCE=true
    send_discord_notification "Maintenance activée" "Linux-Monitor est en maintenance pendant une mise à jour." 16096779 || true
  fi
  send_discord_notification "Mise à jour démarrée" "Une mise à jour Linux-Monitor est en cours (${API_REF} / ${DASH_REF})." 3900150 || true
  trap finish_update EXIT
fi

# Étape 3 : Téléchargement des dépôts
run_step 3 "Téléchargement des sources API (${API_REF}) et Dashboard (${DASH_REF})" download_sources

API_VERSION="$API_REF"
DASHBOARD_VERSION="$DASH_REF"
if [[ "$API_IS_TAG" != "true" ]]; then
  API_VERSION="${API_REF}-$(git -C "$INSTALL_DIR/src/api" rev-parse --short HEAD)"
fi
if [[ "$DASH_IS_TAG" != "true" ]]; then
  DASHBOARD_VERSION="${DASH_REF}-$(git -C "$INSTALL_DIR/src/dashboard" rev-parse --short HEAD)"
fi

# Remplacement atomique du script local pour les futures mises à jour
if [[ -f "$INSTALL_DIR/src/dashboard/install.sh" ]]; then
  installer_tmp="$(mktemp "${INSTALL_DIR}/install.sh.XXXXXX")"
  cp "$INSTALL_DIR/src/dashboard/install.sh" "$installer_tmp"
  chmod +x "$installer_tmp"
  mv -f "$installer_tmp" "$INSTALL_DIR/install.sh"
fi

# Étape 4 : Compilation Dashboard
run_step 4 "Compilation du Dashboard ${DASHBOARD_VERSION} (npm & Vite)" build_dashboard

# Étape 5 : Compilation API
run_step 5 "Compilation et publication de l'API .NET 8 (${API_VERSION})" build_api

# Étape 6 : Service systemd + CLI
run_step 6 "Configuration du service systemd et de la CLI linux-monitor" configure_service

# Étape 7 : Démarrage et vérification
run_step 7 "Démarrage et vérification de santé de l'API" wait_for_api

SERVER_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
SERVER_IP="${SERVER_IP:-localhost}"
SETUP_CODE="$(cat "${INSTALL_DIR}/data/setup-code" 2>/dev/null || true)"

echo ""
echo -e "${GREEN}======================================================================${NC}"
if [[ "$ACTION" == "update" ]]; then
  echo -e "${GREEN}${BOLD}  ✓ Linux-Monitor mis à jour avec succès !${NC}"
else
  echo -e "${GREEN}${BOLD}  ✓ Linux-Monitor installé avec succès !${NC}"
fi
echo -e "${GREEN}======================================================================${NC}"
echo -e "  Panel & API   : ${BLUE}${BOLD}http://${SERVER_IP}:${PORT}${NC}"
if [[ -n "$SETUP_CODE" ]]; then
  echo -e "  ${YELLOW}Code d'installation : ${BOLD}${SETUP_CODE}${NC}"
  echo -e "  Le panel le demande à la première ouverture pour créer votre compte."
fi
echo -e "  Canal         : ${CYAN}${CHANNEL}${NC}"
echo -e "  Version API   : ${CYAN}${API_VERSION}${NC}"
echo -e "  Version Panel : ${CYAN}${DASHBOARD_VERSION}${NC}"
echo -e "  Données       : ${INSTALL_DIR}/data (conservées lors des MAJ)"
echo -e "  Journal       : ${LOG_FILE}"
echo -e "  Version SSH   : linux-monitor version"
echo -e "  Mise à jour   : sudo linux-monitor update"
echo -e "  Suppression   : sudo linux-monitor remove"
echo -e "${GREEN}======================================================================${NC}"
