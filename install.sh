#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Linux-Monitor — Installation depuis les dernières releases GitHub (latest)
# Organisation : https://github.com/Tools-Linux
# ==============================================================================

API_GH_REPO="Tools-Linux/Linux-Monitor-API"
DASHBOARD_GH_REPO="Tools-Linux/Linux-Monitor-Dashboard"
NODE_MAJOR="26"
DOTNET_CHANNEL="11.0"

INSTALL_DIR="/opt/linux-monitor"
SERVICE_NAME="linux-monitor"
UNIT_FILE="/etc/systemd/system/${SERVICE_NAME}.service"
CLI_PATH="/usr/local/bin/linux-monitor"
LOG_FILE="/var/log/linux-monitor-install.log"
LOCK_FILE="/run/lock/linux-monitor-install.lock"
PORT="5000"

API_REPO="https://github.com/${API_GH_REPO}.git"
DASHBOARD_REPO="https://github.com/${DASHBOARD_GH_REPO}.git"

ACTION=""
MAINTENANCE_ACTION=""
UPDATE_OWNS_MAINTENANCE=false
PORT_SET=false
DIR_SET=false
FORCE=false
KEEP_DATA=false
ASSUME_YES=false
STEP_PID=""

export HOME="${HOME:-/root}"
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1 MSBUILDDISABLENODEREUSE=1
export GIT_TERMINAL_PROMPT=0

if [[ -t 1 ]]; then
  ORANGE=$'\e[38;2;255;140;0m'; JAUNE=$'\e[38;2;255;175;0m'; BLANC=$'\e[38;2;238;238;238m'
  GRIS=$'\e[38;2;138;138;138m'; VERT=$'\e[38;2;90;200;110m'; ROUGE=$'\e[38;2;255;80;60m'
  BOLD=$'\e[1m'; NC=$'\e[0m'
else
  ORANGE=""; JAUNE=""; BLANC=""; GRIS=""; VERT=""; ROUGE=""; BOLD=""; NC=""
fi

log()  { echo "  ${ORANGE}[INFO]${NC} $*"; }
ok()   { echo "  ${VERT}[OK]${NC} $*"; }
warn() { echo "  ${JAUNE}[WARN] $*${NC}"; }
err()  { echo "  ${ROUGE}[ERREUR] $*${NC}" >&2; exit 1; }
titre() { echo ""; echo "  ${ORANGE}━━━━${NC} ${BLANC}${BOLD}$*${NC} ${ORANGE}━━━━━━━━━━━━━━━━━━━━━━━━${NC}"; echo ""; }
ligne() { echo "  ${ORANGE}┃${NC} ${GRIS}$1${NC} $2"; }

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
 @0;38;2;238;238;238m████  ██▀ ▄█████           ██    @0;38;2;138;138;138mVos outils Linux, dans un seul menu@0m
  @0;38;2;238;238;238m██   ▀ ▄█████▀           ██@0m
  @0;38;2;238;238;238m▀     ▄█████            ▄█▀@0m
      @0;38;2;238;238;238m▄███████           ▄█▀@0m
     @0;38;2;238;238;238m▄████████         ▄██▀@0m
   @0;38;2;238;238;238m▄██████████▄      ▄███▀@0m
 @0;38;2;238;238;238m▄██████████████▄▄▄███▀▀@0m
 @0;38;2;238;238;238m████▀▀  ▀@0;38;2;238;238;238;48;2;255;140;0m▀▀▀@0;38;2;238;238;238m▀▀▀▀@0;38;2;238;238;238;48;2;255;140;0m▀▀▀@0m@0m
        @0;38;2;255;140;0m▄██████▄▀█████▄▄@0m
EOF
}

usage() {
  cat <<EOF
Usage: sudo bash install.sh [action] [options]

Actions :
  --install          Installe l'API et le Panel depuis la dernière release GitHub (latest)
  --update           Met à jour vers la dernière release GitHub (latest)
  --remove           Supprime Linux-Monitor (alias: --uninstall)
  --version          Affiche les versions installées
  --maintenance <on|off>
                     Active ou désactive la page de maintenance

Options :
  --port <PORT>      Port d'écoute HTTP (défaut: 5000, ou le port déjà configuré)
  --dir <PATH>       Répertoire d'installation (défaut: /opt/linux-monitor)
  --force            Recompile même si tout est déjà à jour
  --keep-data        Avec --remove : conserve les données
  -y, --yes          Ne demande aucune confirmation
  -h, --help         Affiche cette aide

Sans argument, un menu interactif est proposé.
Journal détaillé : ${LOG_FILE}
EOF
}

has_tty() { [[ -t 1 ]] && { : < /dev/tty; } 2>/dev/null; }

MENU_SEL=0
choisir() {
  local items=("$@") n=$# i key suite
  while true; do
    for ((i = 0; i < n; i++)); do
      if [[ $i -eq $MENU_SEL ]]; then
        printf '\r\e[K  %s┃ > %d  %s%s  %s%s%s\n' "$ORANGE$BOLD" "$((i + 1))" "${items[i]%%|*}" "$NC" "$JAUNE" "${items[i]#*|}" "$NC"
      else
        printf '\r\e[K  %s│   %d%s  %s%s%s\n' "$GRIS" "$((i + 1))" "$NC" "$BLANC" "${items[i]%%|*}" "$NC"
      fi
    done
    printf '\n\e[K  %s↑/↓ choisir   Entrée valider   1-%d direct   q quitter%s' "$GRIS" "$n" "$NC"

    IFS= read -rsn1 key < /dev/tty || key="q"
    if [[ $key == $'\e' ]]; then
      IFS= read -rsn2 -t 0.1 suite < /dev/tty || suite=""
      key+="$suite"
    fi
    case "$key" in
      $'\e[A'|$'\eOA') MENU_SEL=$(( (MENU_SEL + n - 1) % n )) ;;
      $'\e[B'|$'\eOB') MENU_SEL=$(( (MENU_SEL + 1) % n )) ;;
      [1-9]) if (( key <= n )); then MENU_SEL=$((key - 1)); break; fi ;;
      q|Q) printf '\n\n'; quitter ;;
      "") break ;;
    esac
    printf '\r\e[%dA' "$((n + 1))"
  done
  printf '\n\n'
}

quitter() { echo "  ${GRIS}À bientôt !${NC}"; exit 0; }

etape() {
  local msg="$1" code=0 i=0 debut=$SECONDS
  local anim=(⠋ ⠙ ⠹ ⠸ ⠼ ⠴ ⠦ ⠧ ⠇ ⠏)
  shift
  printf '\n=== %s ===\n' "$msg" >> "$LOG_FILE"
  set -m
  ( set -e; "$@" ) < /dev/null >> "$LOG_FILE" 2>&1 9>&- &
  STEP_PID=$!
  set +m
  if [[ -t 1 ]]; then
    while kill -0 "$STEP_PID" 2>/dev/null; do
      printf '\r\e[K  %s%s%s %s %s%ds%s' "$ORANGE" "${anim[i++ % 10]}" "$NC" "$msg" "$GRIS" "$((SECONDS - debut))" "$NC"
      sleep 0.1
    done
    printf '\r\e[K'
  else
    log "$msg..."
  fi
  wait "$STEP_PID" || code=$?
  STEP_PID=""
  if [[ $code -ne 0 ]]; then
    echo "  ${ROUGE}[ERREUR] ${msg}${NC}" >&2
    echo "" >&2
    tail -n 20 "$LOG_FILE" | sed 's/^/    /' >&2
    echo "" >&2
    err "Échec (code ${code}). Détails : ${LOG_FILE}"
  fi
  ok "$msg ${GRIS}$((SECONDS - debut))s${NC}"
}

nettoyage() {
  local code=$?
  trap - EXIT
  if [[ "$UPDATE_OWNS_MAINTENANCE" == true ]]; then
    rm -f "${INSTALL_DIR}/data/maintenance.enabled" 2>/dev/null || true
  fi
  if [[ -n "$STEP_PID" ]]; then
    kill -- "-$STEP_PID" 2>/dev/null || true
    if [[ -t 1 ]]; then printf '\r\e[K'; fi
    echo "  ${ROUGE}[ERREUR] Interrompu. La version en service n'a pas été touchée.${NC}" >&2
  fi
  exit "$code"
}

parse_args() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --install|install) ACTION="install" ;;
      --update|update) ACTION="update" ;;
      --remove|remove|--uninstall|uninstall) ACTION="remove" ;;
      --version|version) ACTION="version" ;;
      --maintenance)
        MAINTENANCE_ACTION="${2:-}"
        [[ "$MAINTENANCE_ACTION" == "on" || "$MAINTENANCE_ACTION" == "off" ]] || err "Utilisation : --maintenance on|off"
        ACTION="maintenance"; shift
        ;;
      --port)
        PORT="${2:-}"
        if ! [[ "$PORT" =~ ^[1-9][0-9]{0,4}$ ]] || (( PORT > 65535 )); then
          err "Port invalide : '${PORT}' (1 à 65535)"
        fi
        PORT_SET=true; shift
        ;;
      --dir)
        INSTALL_DIR="${2:-}"
        INSTALL_DIR="${INSTALL_DIR%/}"
        if ! [[ "$INSTALL_DIR" =~ ^(/[A-Za-z0-9._-]+)+$ ]] || [[ "$INSTALL_DIR/" == *"/../"* ]]; then
          err "Répertoire invalide : '${2:-}' (chemin absolu, sans espace ni '..')"
        fi
        DIR_SET=true; shift
        ;;
      --force) FORCE=true ;;
      --keep-data) KEEP_DATA=true ;;
      -y|--yes) ASSUME_YES=true ;;
      -h|--help) usage; exit 0 ;;
      *) err "Option inconnue : $1 (utilisez --help)" ;;
    esac
    shift
  done
}

lire_config_existante() {
  [[ -r "$UNIT_FILE" ]] || return 0
  local dir port
  dir="$(sed -n 's|^WorkingDirectory=\(.*\)/publish$|\1|p' "$UNIT_FILE" | head -n 1)"
  port="$(sed -n 's/^Environment=PORT=//p' "$UNIT_FILE" | head -n 1)"
  if [[ $DIR_SET == false && -n "$dir" ]]; then INSTALL_DIR="$dir"; fi
  CURRENT_PORT="$port"
  if [[ $PORT_SET == false && -n "$port" ]]; then PORT="$port"; fi
}
CURRENT_PORT=""

est_installe() { [[ -f "${INSTALL_DIR}/publish/Linux-Monitor-API.dll" ]]; }

lire_version() { sed -n "s/^$1=//p" "${INSTALL_DIR}/versions.env" 2>/dev/null || true; }

systemd_actif() { command -v systemctl >/dev/null 2>&1 && [[ -d /run/systemd/system ]]; }

etat_service() {
  if systemd_actif && systemctl is-active --quiet "$SERVICE_NAME" 2>/dev/null; then
    echo "${VERT}en ligne${NC} ${GRIS}(port ${PORT})${NC}"
  else
    echo "${ROUGE}arrêté${NC}"
  fi
}

show_versions() {
  if ! est_installe; then
    echo "Linux-Monitor n'est pas installé."
    return
  fi
  local v
  titre "VERSIONS LINUX-MONITOR"
  v="$(lire_version API_VERSION)";       ligne "API         :" "${v:-inconnue}"
  v="$(lire_version DASHBOARD_VERSION)"; ligne "Panel       :" "${v:-inconnue}"
  v="$(lire_version UPDATED_AT)";        ligne "Mise à jour :" "${v:-inconnue}"
  ligne "Service     :" "$(etat_service)"
  echo ""
}

menu_principal() {
  echo ""
  banner
  if est_installe; then
    echo ""
    ligne "Service :" "$(etat_service)"
    ligne "API     :" "$(lire_version API_VERSION)"
    ligne "Panel   :" "$(lire_version DASHBOARD_VERSION)"
    MENU_SEL=1
  fi
  titre "QUE VOULEZ-VOUS FAIRE ?"
  choisir "Installer|dernière release GitHub (API & Panel)" \
          "Mettre à jour|dernière release GitHub (API & Panel)" \
          "Supprimer|retire Linux-Monitor" \
          "Quitter|ne rien faire"
  case "$MENU_SEL" in
    0) ACTION="install" ;;
    1) ACTION="update" ;;
    2) ACTION="remove" ;;
    *) quitter ;;
  esac
}

do_remove() {
  if [[ $ASSUME_YES == false ]] && has_tty; then
    titre "SUPPRIMER ${INSTALL_DIR} ?"
    MENU_SEL=0
    choisir "Annuler|ne rien supprimer" \
            "Supprimer, garder mes données|conserve ${INSTALL_DIR}/data" \
            "Tout supprimer|données comprises, irréversible"
    case "$MENU_SEL" in
      0) quitter ;;
      1) KEEP_DATA=true ;;
      2) KEEP_DATA=false ;;
    esac
  fi

  if command -v systemctl >/dev/null 2>&1; then
    systemctl disable --now "$SERVICE_NAME" >/dev/null 2>&1 || true
    rm -f "$UNIT_FILE"
    systemctl daemon-reload 2>/dev/null || true
  fi
  rm -f "$CLI_PATH"

  rm -rf "${INSTALL_DIR:?}"/{src,publish,publish.new,publish.old}
  rm -f "${INSTALL_DIR:?}"/{install.sh,versions.env,versions.env.old}
  if [[ $KEEP_DATA == false ]]; then rm -rf "${INSTALL_DIR:?}/data"; fi
  rmdir "$INSTALL_DIR" 2>/dev/null || true

  ok "Linux-Monitor a été supprimé."
  if [[ $KEEP_DATA == true && -d "$INSTALL_DIR/data" ]]; then
    ligne "Données conservées :" "${INSTALL_DIR}/data"
  fi
}

node_ok()   { command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1 && [[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 18 ]]; }
dotnet_ok() { command -v dotnet >/dev/null 2>&1 && dotnet --list-sdks 2>/dev/null | grep "^${DOTNET_CHANNEL%%.*}\." >/dev/null; }
outils_ok() { command -v git >/dev/null 2>&1 && command -v curl >/dev/null 2>&1; }

installer_node_apt() {
  local setup
  setup="$(mktemp)"
  curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" -o "$setup"
  bash "$setup"
  rm -f "$setup"
  apt-get install -y -qq nodejs
}

installer_dotnet() {
  local icu installer
  if command -v apt-get >/dev/null 2>&1; then
    if apt-cache show "dotnet-sdk-${DOTNET_CHANNEL}" >/dev/null 2>&1; then
      apt-get install -y -qq "dotnet-sdk-${DOTNET_CHANNEL}" || true
    fi
  else
    dnf install -y "dotnet-sdk-${DOTNET_CHANNEL}" || true
  fi
  hash -r
  if dotnet_ok; then return 0; fi

  # Paquet absent des dépôts : script Microsoft, qui n'installe pas libicu (requis par .NET)
  if command -v apt-get >/dev/null 2>&1; then
    icu="$(apt-cache search --names-only '^libicu[0-9]+$' | awk '{print $1}' | sort -V | tail -n 1)"
    if [[ -n "$icu" ]]; then apt-get install -y -qq "$icu"; fi
  else
    dnf install -y libicu
  fi
  installer="$(mktemp)"
  curl -fsSL https://dot.net/v1/dotnet-install.sh -o "$installer"
  bash "$installer" --channel "$DOTNET_CHANNEL" --install-dir /usr/share/dotnet
  ln -sf /usr/share/dotnet/dotnet /usr/local/bin/dotnet
  rm -f "$installer"
  hash -r
  dotnet_ok
}

# .NET 11 ne démarre pas sur un CPU x86_64 antérieur à x86-64-v2 (VM Proxmox en type « kvm64 »)
verifier_cpu() {
  [[ "$(uname -m)" == "x86_64" ]] || return 0
  local flag flags
  flags=" $(sed -n '/^flags/{s/.*: //p;q}' /proc/cpuinfo) "
  for flag in cx16 popcnt pni ssse3 sse4_1 sse4_2; do
    [[ "$flags" == *" $flag "* ]] || err "CPU incompatible avec .NET ${DOTNET_CHANNEL} (${flag} absent). Sur Proxmox, choisissez le type « x86-64-v2-AES » ou « host »."
  done
}

install_packages() {
  verifier_cpu
  if ! { outils_ok && node_ok && dotnet_ok; }; then
    if command -v apt-get >/dev/null 2>&1; then
      export DEBIAN_FRONTEND=noninteractive
      etape "Mise à jour de la liste des paquets" apt-get update -qq
      etape "Installation des outils de base" apt-get install -y -qq curl git ca-certificates gnupg
      node_ok   || etape "Installation de Node.js ${NODE_MAJOR}" installer_node_apt
      dotnet_ok || etape "Installation du SDK .NET ${DOTNET_CHANNEL}" installer_dotnet
    elif command -v dnf >/dev/null 2>&1; then
      etape "Installation des dépendances (dnf)" dnf install -y git curl nodejs npm
      dotnet_ok || etape "Installation du SDK .NET ${DOTNET_CHANNEL}" installer_dotnet
    fi
    hash -r
    outils_ok || err "git et curl sont requis."
    node_ok   || err "Node.js 18 ou plus récent (avec npm) est requis."
    dotnet_ok || err "Le SDK .NET ${DOTNET_CHANNEL} est requis."
  fi
  ok "Dépendances prêtes ${GRIS}node $(node -v), .NET ${DOTNET_CHANNEL}${NC}"
}

resolve_latest_release() {
  local gh_repo="$1" tag=""
  tag="$(curl -fsSL --connect-timeout 10 --max-time 20 \
    -H "Accept: application/vnd.github+json" \
    -H "User-Agent: Linux-Monitor-Installer" \
    "https://api.github.com/repos/${gh_repo}/releases/latest" 2>/dev/null \
    | grep -m1 '"tag_name"' \
    | sed -E 's/.*"tag_name"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/' || true)"

  if [[ -z "$tag" ]]; then
    tag="$(curl -fsSL --connect-timeout 10 --max-time 20 \
      -H "Accept: application/vnd.github+json" \
      -H "User-Agent: Linux-Monitor-Installer" \
      "https://api.github.com/repos/${gh_repo}/releases?per_page=10" 2>/dev/null \
      | grep -m1 '"tag_name"' \
      | sed -E 's/.*"tag_name"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/' || true)"
  fi

  if [[ -z "$tag" ]]; then
    tag="$(git ls-remote --tags --refs "https://github.com/${gh_repo}.git" 2>/dev/null \
      | awk '{print $2}' | sed 's|refs/tags/||' | sort -V | tail -n 1 || true)"
  fi

  if [[ -z "$tag" || ! "$tag" =~ ^[A-Za-z0-9._-]+$ ]]; then
    err "Impossible de déterminer la dernière release GitHub pour ${gh_repo}."
  fi
  echo "$tag"
}

sync_release() {
  local url="$1" dir="$2" tag="$3"
  if [[ ! -d "$dir/.git" ]]; then
    rm -rf "$dir"
    git clone --depth 1 --branch "$tag" "$url" "$dir"
  fi
  git -C "$dir" fetch --depth 1 --force origin "refs/tags/${tag}:refs/tags/${tag}"
  git -C "$dir" checkout --force "tags/${tag}"
}

build_dashboard() {
  cd "$INSTALL_DIR/src/dashboard"
  npm ci --no-audit --no-fund || npm install --no-audit --no-fund
  npm run build
  [[ -f dist/index.html ]]
}

build_api() {
  rm -rf "$INSTALL_DIR/publish.new"
  cd "$INSTALL_DIR/src/api"
  dotnet publish Linux-Monitor-API/Linux-Monitor-API.csproj \
    -c Release -p:UseSharedCompilation=false -o "$INSTALL_DIR/publish.new"
  rm -rf "$INSTALL_DIR/publish.new/wwwroot"
  cp -r "$INSTALL_DIR/src/dashboard/dist" "$INSTALL_DIR/publish.new/wwwroot"
  if [[ -f "$INSTALL_DIR/src/dashboard/maintenance.html" ]]; then
    cp -f "$INSTALL_DIR/src/dashboard/maintenance.html" "$INSTALL_DIR/publish.new/wwwroot/maintenance.html"
  elif [[ -f "$INSTALL_DIR/src/api/maintenance.html" ]]; then
    cp -f "$INSTALL_DIR/src/api/maintenance.html" "$INSTALL_DIR/publish.new/wwwroot/maintenance.html"
  fi
  printf '{\n  "version": "%s"\n}\n' "${DASH_VER#v}" > "$INSTALL_DIR/publish.new/wwwroot/version.json"
  [[ -f "$INSTALL_DIR/publish.new/Linux-Monitor-API.dll" ]]
}

install_cli_helper() {
  cat > "$CLI_PATH" <<EOF
#!/usr/bin/env bash
set -euo pipefail
INSTALL_DIR="${INSTALL_DIR}"
SERVICE_NAME="${SERVICE_NAME}"

root() { if [[ \$EUID -ne 0 ]]; then exec sudo "\$0" "\$@"; fi; }

case "\${1:-help}" in
  version|-v|--version)
    exec bash "\${INSTALL_DIR}/install.sh" --version --dir "\$INSTALL_DIR"
    ;;
  update)
    root "\$@"; shift
    exec bash "\${INSTALL_DIR}/install.sh" --update --dir "\$INSTALL_DIR" "\$@"
    ;;
  remove|uninstall)
    root "\$@"; shift
    exec bash "\${INSTALL_DIR}/install.sh" --remove --dir "\$INSTALL_DIR" "\$@"
    ;;
  maintenance)
    root "\$@"; shift
    case "\${1:-}" in
      on|off)
        exec bash "\${INSTALL_DIR}/install.sh" --maintenance "\$1" --dir "\$INSTALL_DIR"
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
  start|stop|restart)
    root "\$@"
    systemctl "\$1" "\$SERVICE_NAME"
    echo "Service \$SERVICE_NAME : \$1 OK."
    ;;
  logs)
    root "\$@"
    exec journalctl -u "\$SERVICE_NAME" -n 100 -f
    ;;
  code)
    root "\$@"
    cat "\${INSTALL_DIR}/data/setup-code" 2>/dev/null || echo "Aucun code en attente : le mot de passe est déjà créé."
    ;;
  *)
    echo "Linux-Monitor (Release GitHub) — Commandes disponibles :"
    echo "  linux-monitor version    Affiche les versions API & Panel"
    echo "  linux-monitor update       Met à jour l'API et le Panel"
    echo "  linux-monitor maintenance  Active ou désactive la page de maintenance (on|off)"
    echo "  linux-monitor remove       Supprime Linux-Monitor du serveur"
    echo "  linux-monitor status     Statut du service systemd"
    echo "  linux-monitor start      Démarre le service"
    echo "  linux-monitor stop       Arrête le service"
    echo "  linux-monitor restart    Redémarre le service"
    echo "  linux-monitor logs       Affiche les logs en direct"
    echo "  linux-monitor code       Affiche le code d'installation"
    ;;
esac
EOF
  chmod 755 "$CLI_PATH"
}

ecrire_service() {
  cat > "$UNIT_FILE" <<EOF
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
Environment=INSTALL_SCRIPT_PATH=${INSTALL_DIR}/install.sh

[Install]
WantedBy=multi-user.target
EOF
}

attendre_api() {
  local _
  for _ in {1..60}; do
    if curl -fsS --noproxy '*' --max-time 2 "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1 \
      && systemctl is-active --quiet "$SERVICE_NAME"; then
      return 0
    fi
    sleep 1
  done
  return 1
}

demarrer_service() {
  systemctl daemon-reload
  systemctl enable "$SERVICE_NAME" >/dev/null 2>&1
  systemctl restart "$SERVICE_NAME" 9>&-
  attendre_api
}

send_discord_maintenance() {
  local title="$1" description="$2" color="$3"
  local cfg="${INSTALL_DIR}/data/alerts.json"
  [[ -r "$cfg" ]] || return 0
  command -v jq >/dev/null 2>&1 || return 0
  local webhook payload
  webhook="$(jq -r '.discordWebhookUrl // empty' "$cfg" 2>/dev/null || true)"
  [[ -n "$webhook" ]] || return 0
  payload="$(jq -n --arg title "$title" --arg description "$description" --arg host "$(hostname)" --argjson color "$color" \
    '{username:"Linux-Monitor",embeds:[{title:$title,description:($description + " • " + $host),color:$color,timestamp:(now|todate)}]}')"
  curl -fsS --connect-timeout 5 --max-time 10 -H "Content-Type: application/json" -d "$payload" "$webhook" >/dev/null 2>&1 || true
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
    send_discord_maintenance "Maintenance activée" "Le panel Linux-Monitor est temporairement indisponible." 16096779
  else
    if [[ ! -e "$marker" ]]; then
      log "Le mode maintenance est déjà désactivé."
      return 0
    fi
    rm -f "$marker"
    ok "Mode maintenance désactivé."
    send_discord_maintenance "Maintenance terminée" "Le panel Linux-Monitor est de nouveau disponible." 1096065
  fi
}

verifier_port() {
  if [[ "$PORT" == "$CURRENT_PORT" ]] || ! command -v ss >/dev/null 2>&1; then return 0; fi
  if [[ -n "$(ss -Hltn "sport = :${PORT}" 2>/dev/null)" ]]; then
    err "Le port ${PORT} est déjà utilisé. Choisissez-en un autre avec --port."
  fi
}

verifier_disque() {
  local libre
  libre="$(df -Pm "$INSTALL_DIR" | awk 'NR==2 {print $4}')"
  if (( libre < 1500 )); then
    warn "Seulement ${libre} Mo libres : la compilation peut échouer (1500 Mo conseillés)."
  fi
}

do_install() {
  local old_api old_dash tmp script unit_old="" ancienne=false ip code=""

  if [[ "$ACTION" == "update" ]] && ! est_installe; then
    warn "Aucune installation dans ${INSTALL_DIR} : passage en mode installation."
    ACTION="install"
  fi

  if [[ "$ACTION" == "update" ]]; then titre "MISE À JOUR"; else titre "INSTALLATION"; fi
  verifier_port
  mkdir -p "$INSTALL_DIR/src" "$INSTALL_DIR/data"
  verifier_disque

  install_packages

  API_VER="$(resolve_latest_release "$API_GH_REPO")"
  DASH_VER="$(resolve_latest_release "$DASHBOARD_GH_REPO")"
  ok "Dernières releases détectées ${GRIS}API ${API_VER}, Panel ${DASH_VER}${NC}"

  old_api="$(lire_version API_VERSION)"
  old_dash="$(lire_version DASHBOARD_VERSION)"

  if [[ "$ACTION" == "update" && $FORCE == false && "$old_api" == "$API_VER" && "$old_dash" == "$DASH_VER" ]] \
    && [[ $PORT_SET == false || "$PORT" == "$CURRENT_PORT" ]] \
    && { ! systemd_actif || systemctl is-active --quiet "$SERVICE_NAME"; }; then
    install_cli_helper
    echo ""
    ok "Déjà à jour (API ${API_VER}, Panel ${DASH_VER}). Utilisez --force pour recompiler."
    return 0
  fi

  etape "Téléchargement de l'API (${API_VER})" sync_release "$API_REPO" "$INSTALL_DIR/src/api" "$API_VER"
  etape "Téléchargement du Panel (${DASH_VER})" sync_release "$DASHBOARD_REPO" "$INSTALL_DIR/src/dashboard" "$DASH_VER"

  script="$INSTALL_DIR/src/dashboard/install.sh"
  if [[ ! -f "$script" ]]; then script="${BASH_SOURCE[0]:-}"; fi
  if [[ -f "$script" ]]; then
    tmp="$(mktemp "${INSTALL_DIR}/install.sh.XXXXXX")"
    cp "$script" "$tmp"
    chmod 755 "$tmp"
    mv -f "$tmp" "$INSTALL_DIR/install.sh"
  fi

  if [[ "$ACTION" == "update" && ! -e "${INSTALL_DIR}/data/maintenance.enabled" ]]; then
    : > "${INSTALL_DIR}/data/maintenance.enabled"
    chmod 600 "${INSTALL_DIR}/data/maintenance.enabled"
    UPDATE_OWNS_MAINTENANCE=true
    send_discord_maintenance "Maintenance activée" "Linux-Monitor est en maintenance pendant une mise à jour." 16096779
  fi

  etape "Compilation du Panel" build_dashboard
  etape "Compilation de l'API" build_api

  rm -rf "$INSTALL_DIR/publish.old"
  if est_installe; then
    ancienne=true
    mv "$INSTALL_DIR/publish" "$INSTALL_DIR/publish.old"
    cp "$INSTALL_DIR/versions.env" "$INSTALL_DIR/versions.env.old" 2>/dev/null || true
  else
    rm -rf "$INSTALL_DIR/publish"
  fi
  mv "$INSTALL_DIR/publish.new" "$INSTALL_DIR/publish"

  cat > "$INSTALL_DIR/versions.env" <<EOF
API_VERSION=${API_VER}
DASHBOARD_VERSION=${DASH_VER}
UPDATED_AT=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
EOF
  install_cli_helper

  if systemd_actif; then
    if [[ -f "$UNIT_FILE" ]]; then unit_old="$(cat "$UNIT_FILE")"; fi
    ecrire_service
    log "Démarrage du service..."
    if ! demarrer_service; then
      echo "" >&2
      journalctl -u "$SERVICE_NAME" -n 20 --no-pager 2>/dev/null | sed 's/^/    /' >&2 || true
      echo "" >&2
      if [[ $ancienne == true && -n "$unit_old" ]]; then
        warn "La nouvelle version ne répond pas : retour à la précédente."
        rm -rf "$INSTALL_DIR/publish"
        mv "$INSTALL_DIR/publish.old" "$INSTALL_DIR/publish"
        mv -f "$INSTALL_DIR/versions.env.old" "$INSTALL_DIR/versions.env" 2>/dev/null || true
        printf '%s\n' "$unit_old" > "$UNIT_FILE"
        PORT="${CURRENT_PORT:-$PORT}"
        if demarrer_service; then
          err "Mise à jour annulée, l'ancienne version est de nouveau en ligne."
        fi
        err "Mise à jour annulée, mais l'ancienne version ne répond pas non plus : linux-monitor logs"
      fi
      err "Le service ne répond pas sur le port ${PORT} : linux-monitor logs"
    fi
    ok "Service en ligne"
    code="$(cat "$INSTALL_DIR/data/setup-code" 2>/dev/null || true)"
  else
    warn "systemd n'est pas actif ici. Lancement manuel :"
    echo "  PORT=${PORT} FRONTEND_DIST_PATH=${INSTALL_DIR}/publish/wwwroot DATA_DIR=${INSTALL_DIR}/data dotnet ${INSTALL_DIR}/publish/Linux-Monitor-API.dll"
  fi
  rm -rf "$INSTALL_DIR/publish.old" "$INSTALL_DIR/versions.env.old"
  if [[ "$UPDATE_OWNS_MAINTENANCE" == true ]]; then
    rm -f "${INSTALL_DIR}/data/maintenance.enabled"
    UPDATE_OWNS_MAINTENANCE=false
    send_discord_maintenance "Maintenance terminée" "Mise à jour Linux-Monitor terminée avec succès." 1096065
  fi

  ip="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
  if [[ "$ACTION" == "update" ]]; then titre "MIS À JOUR AVEC SUCCÈS"; else titre "INSTALLÉ AVEC SUCCÈS"; fi
  ligne "Panel & API :" "${JAUNE}${BOLD}http://${ip:-localhost}:${PORT}${NC}"
  if [[ -n "$code" ]]; then
    ligne "Code        :" "${JAUNE}${BOLD}${code}${NC} ${GRIS}(demandé à la première ouverture)${NC}"
  fi
  ligne "API         :" "$(resume_version "$old_api" "$API_VER")"
  ligne "Panel       :" "$(resume_version "$old_dash" "$DASH_VER")"
  ligne "Données     :" "${INSTALL_DIR}/data"
  ligne "Commandes   :" "linux-monitor help"
  if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q '^Status: active' \
    && ! ufw status 2>/dev/null | grep -qE "^${PORT}(/tcp)?[[:space:]]"; then
    echo ""
    warn "Pare-feu ufw actif. Pour ouvrir le panel : sudo ufw allow ${PORT}/tcp"
  fi
  echo ""
}

resume_version() {
  if [[ -n "$1" && "$1" != "$2" ]]; then echo "${GRIS}$1 →${NC} $2"; else echo "$2"; fi
}

main() {
  parse_args "$@"
  lire_config_existante

  if [[ "$ACTION" == "version" ]]; then show_versions; exit 0; fi

  if [[ "$EUID" -ne 0 ]]; then
    err "Ce script doit être exécuté en root (ex: sudo bash install.sh${ACTION:+ --$ACTION})."
  fi

  if [[ -z "$ACTION" ]]; then
    if ! has_tty; then
      usage
      err "Mode non-interactif : précisez --install, --update ou --remove."
    fi
    menu_principal
  fi

  if [[ "$ACTION" == "maintenance" ]]; then set_maintenance; exit 0; fi

  if command -v flock >/dev/null 2>&1; then
    mkdir -p "${LOCK_FILE%/*}"
    exec 9> "$LOCK_FILE"
    flock -n 9 || err "Une installation ou mise à jour est déjà en cours."
  fi

  if [[ "$ACTION" == "remove" ]]; then do_remove; exit 0; fi

  : > "$LOG_FILE"
  chmod 600 "$LOG_FILE"
  trap nettoyage EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  do_install
  exit 0
}

main "$@"
