#!/usr/bin/env bash
# Starts, stops or checks the production stack (docker-compose.prod.yml). See usage() below.
#
# It never asks questions and never deletes data, so other programs can run it too. A failure exits
# with a non-zero code and "Error: <reason>" as the last line.
# Written for Bash 3.2, the version macOS ships.

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

readonly PROJECT=todo-weather-prod
readonly COMPOSE_FILE=docker-compose.prod.yml
readonly ENV_FILE=.env.prod
readonly ENV_TEMPLATE=.env.prod.example
readonly DATA_VOLUME=${PROJECT}_postgres-data
readonly PLACEHOLDER=change-me
readonly HEALTH_PATH=/api/v1/health/
readonly HEALTH_TRIES=30

usage() {
  cat <<'EOF'
Usage: ./launch.sh [start|stop|status]

  start    Create .env.prod if it is missing, build the images and start the app (default)
  stop     Stop the app and remove its containers. The data is kept
  status   Show the containers and whether the app answers (exit code 0 if it does)
EOF
}

say() { printf '%s\n' "$*"; }

die() {
  printf 'Error: %s\n' "$*" >&2
  exit 1
}

# --- Docker ---

require_docker() {
  command -v docker >/dev/null || die "Docker is not installed. Get it from https://docs.docker.com/get-docker/"
  docker compose version >/dev/null 2>&1 || die "Docker Compose v2 is missing. Update Docker, then try again."
  docker info >/dev/null 2>&1 || die "Docker is not running. Start it, then try again."
}

compose() {
  docker compose -p "$PROJECT" -f "$COMPOSE_FILE" --env-file "$ENV_FILE" "$@"
}

# For commands that only look at or remove containers. Compose wants the secrets for those too, although
# it doesn't use them: with stand-ins, they work even when .env.prod is missing.
compose_without_secrets() {
  DJANGO_SECRET_KEY=unused POSTGRES_PASSWORD=unused docker compose -p "$PROJECT" -f "$COMPOSE_FILE" "$@"
}

# The port the running web container is published on. Empty when it isn't running.
published_port() {
  local address
  address=$(compose_without_secrets port web 80 2>/dev/null) || return 0
  printf '%s' "${address##*:}"
}

# --- .env.prod ---

# Letters and digits only: the database password becomes part of a URL (DATABASE_URL).
random_secret() {
  head -c 512 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | cut -c "1-$1"
}

# A setting as Compose sees it: an exported variable wins over the file.
setting() {
  local name=$1 line value=''
  if [[ -n ${!name:-} ]]; then
    printf '%s' "${!name}"
    return
  fi
  while IFS= read -r line || [[ -n $line ]]; do
    line=${line%$'\r'}
    [[ $line == "$name="* ]] && value=${line#*=}
  done <"$ENV_FILE"
  value=${value#[\"\']}
  printf '%s' "${value%[\"\']}"
}

create_env_file() {
  [[ -f $ENV_TEMPLATE ]] || die "$ENV_TEMPLATE is missing, so $ENV_FILE can't be created."
  # PostgreSQL keeps the password it was created with: a new one would lock the app out of its data.
  if docker volume inspect "$DATA_VOLUME" >/dev/null 2>&1; then
    say "$ENV_FILE holds the password of the database in the Docker volume $DATA_VOLUME."
    say "If you don't need that data, delete it (all accounts and tasks), then try again:"
    say "  ./launch.sh stop && docker volume rm $DATA_VOLUME"
    die "$ENV_FILE is missing, but its database still exists. Restore the file, or delete the old data."
  fi

  local line temp
  # Written aside and then moved, so a failure can't leave half a file. mktemp makes it private (0600).
  temp=$(mktemp "$ENV_FILE.XXXXXX")
  # shellcheck disable=SC2064  # expand now: temp is local
  trap "rm -f '$temp'" EXIT
  while IFS= read -r line || [[ -n $line ]]; do
    case $line in
      DJANGO_SECRET_KEY=*) line="DJANGO_SECRET_KEY=$(random_secret 64)" ;;
      POSTGRES_PASSWORD=*) line="POSTGRES_PASSWORD=$(random_secret 32)" ;;
    esac
    printf '%s\n' "$line"
  done <"$ENV_TEMPLATE" >"$temp"
  mv "$temp" "$ENV_FILE"
  trap - EXIT
  say "Created $ENV_FILE with new secrets. Keep it: the database can't be opened without its password."
}

check_env_file() {
  local name value
  for name in DJANGO_SECRET_KEY POSTGRES_PASSWORD; do
    value=$(setting "$name")
    [[ -n $value ]] || die "$name is empty in $ENV_FILE. Set it, then try again."
    [[ $value != "$PLACEHOLDER" ]] || die "$name is still \"$PLACEHOLDER\" in $ENV_FILE. Set a real secret, then try again."
  done
}

# --- Ports and health ---

port_in_use() {
  (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null
}

check_port() {
  local port=$1 holder
  [[ $port =~ ^[0-9]+$ ]] || die "WEB_HOST_PORT must be a port number, not \"$port\"."
  # Our own web container may hold it already: starting again is fine.
  [[ $(published_port) != "$port" ]] || return 0
  port_in_use "$port" || return 0
  holder=$(docker ps --filter "publish=$port" --format '{{.Names}}' | head -n 1)
  say "To use another port, change WEB_HOST_PORT and DJANGO_CSRF_TRUSTED_ORIGINS in $ENV_FILE."
  die "Port $port is already in use by ${holder:+the container }${holder:-another program}."
}

# Asks through Nginx, like a browser does.
answers() {
  curl -fs -o /dev/null -m 3 --noproxy '*' "http://localhost:$1$HEALTH_PATH"
}

wait_until_it_answers() {
  local try
  for ((try = 0; try < HEALTH_TRIES; try++)); do
    if answers "$1"; then return 0; fi
    sleep 1
  done
  return 1
}

# Prints a line every minute while a slow command says nothing. App Launcher Manager gives up on a start
# that stays silent for 2 minutes. Not in a terminal: Compose shows live progress there.
start_progress() {
  [[ ! -t 1 ]] || return 0
  (
    # Short sleeps: one that outlives this loop would keep the output open.
    seconds=0
    while sleep 1; do
      seconds=$((seconds + 1))
      ((seconds % 60)) || say "Still working..."
    done
  ) &
  PROGRESS_PID=$!
  trap stop_progress EXIT
}

stop_progress() {
  if [[ -n ${PROGRESS_PID:-} ]]; then
    kill "$PROGRESS_PID" || true
    wait "$PROGRESS_PID" || true
    PROGRESS_PID=''
  fi 2>/dev/null
}

show_problem() {
  compose ps --all || true
  compose logs --no-color --tail 30 || true
}

# --- Commands ---

start() {
  command -v curl >/dev/null || die "curl is not installed. It is needed to check that the app answers."
  require_docker
  if [[ -e $ENV_FILE ]]; then
    say "Using the existing $ENV_FILE."
  else
    create_env_file
  fi
  check_env_file

  local port
  port=$(setting WEB_HOST_PORT)
  port=${port:-8080}
  check_port "$port"

  say "Building and starting the app. The first time takes a few minutes."
  local started=yes
  start_progress
  compose up -d --build --wait || started=no
  stop_progress
  if [[ $started == no ]]; then
    show_problem
    die "The app couldn't start. The output above says why."
  fi
  if ! wait_until_it_answers "$port"; then
    show_problem
    die "The containers are up, but http://localhost:$port$HEALTH_PATH doesn't answer."
  fi
  say "Ready: http://localhost:$port"
}

stop() {
  require_docker
  compose_without_secrets down || die "The app couldn't be stopped. The output above says why."
  say "Stopped. The data is kept."
}

status() {
  command -v curl >/dev/null || die "curl is not installed. It is needed to check that the app answers."
  require_docker
  local port
  port=$(published_port)
  if [[ -z $port ]]; then
    say "Stopped."
    return 1
  fi
  compose_without_secrets ps --all
  if answers "$port"; then
    say "Running: http://localhost:$port"
  else
    die "The containers are up, but http://localhost:$port$HEALTH_PATH doesn't answer."
  fi
}

if (($# > 1)); then
  usage >&2
  die "Only one command at a time."
fi
case ${1:-start} in
  start) start ;;
  stop) stop ;;
  status) status ;;
  -h | --help | help) usage ;;
  *)
    usage >&2
    die "Unknown command: $1"
    ;;
esac
