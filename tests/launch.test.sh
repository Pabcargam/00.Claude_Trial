#!/usr/bin/env bash
# Tests for launch.sh. Run with: tests/launch.test.sh
#
# Every test runs the script in its own temporary folder with fake docker and curl commands, so real
# containers and the real .env.prod are never touched. python3 is only used to pick and hold a port.

# Tests run through run_test "$name", which ShellCheck can't follow.
# shellcheck disable=SC2317,SC2329

set -uo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
readonly ROOT
# Everything launch.sh may use. A tool missing here fails the tests, so new dependencies get noticed.
readonly TOOLS="bash base64 cat cut dirname head mktemp mv rm sleep tr"

# --- Helpers ---

setup() {
  WORK=$(mktemp -d)
  mkdir "$WORK/bin" "$WORK/app"
  local tool
  for tool in $TOOLS; do ln -s "$(command -v "$tool")" "$WORK/bin/$tool"; done
  cp "$ROOT/launch.sh" "$ROOT/.env.prod.example" "$WORK/app/"

  # The fake Docker logs each call. Files in $WORK switch its behaviour:
  #   docker-off, volume, up-fails, up-slow (see real_sleep), down-fails,
  #   web-port (what the web container publishes), holder (the container using a port)
  cat >"$WORK/bin/docker" <<'EOF'
#!/usr/bin/env bash
echo "$*" >>"$FAKE/docker.log"
case "$*" in
  info) [[ ! -e $FAKE/docker-off ]] ;;
  "volume inspect "*) [[ -e $FAKE/volume ]] ;;
  "ps --filter "*) [[ ! -e $FAKE/holder ]] || cat "$FAKE/holder" ;;
  *" port web 80") [[ -e $FAKE/web-port ]] && echo "0.0.0.0:$(cat "$FAKE/web-port")" ;;
  *" up "*)
    [[ ! -e $FAKE/up-slow ]] || "$FAKE/up-slow" 3
    [[ ! -e $FAKE/up-fails ]]
    ;;
  *" down") [[ ! -e $FAKE/down-fails ]] ;;
esac
EOF
  # The app "answers" unless $WORK/no-answer exists. With answer-slow (see real_sleep), each
  # try takes a moment.
  cat >"$WORK/bin/curl" <<'EOF'
#!/usr/bin/env bash
echo "$*" >>"$FAKE/curl.log"
[[ ! -e $FAKE/answer-slow ]] || "$FAKE/answer-slow" 0.1
[[ ! -e $FAKE/no-answer ]]
EOF
  chmod +x "$WORK/bin/docker" "$WORK/bin/curl"
  : >"$WORK/docker.log"
  PORT=$(free_port)
  HOLDER_PID=''
}

teardown() {
  if [[ -n $HOLDER_PID ]]; then
    kill "$HOLDER_PID"
    wait "$HOLDER_PID"
  fi 2>/dev/null
  rm -rf "$WORK"
}

free_port() {
  python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])'
}

# Makes the script's own sleeps return at once.
skip_sleeps() {
  rm "$WORK/bin/sleep"
  printf '#!/usr/bin/env bash\nexit 0\n' >"$WORK/bin/sleep"
  chmod +x "$WORK/bin/sleep"
}

# Creates $WORK/$1, which really sleeps. Not a link: some Linux tools refuse to run under another name.
real_sleep() {
  printf '#!/usr/bin/env bash\nexec "%s" "$@"\n' "$(type -P sleep)" >"$WORK/$1"
  chmod +x "$WORK/$1"
}

hold_port() {
  python3 -c '
import socket, sys, time
s = socket.socket()
s.bind(("127.0.0.1", int(sys.argv[1])))
s.listen()
open(sys.argv[2], "w").close()
time.sleep(60)' "$PORT" "$WORK/held" &
  HOLDER_PID=$!
  local i
  for ((i = 0; i < 100; i++)); do
    [[ ! -e $WORK/held ]] || return 0
    sleep 0.1
  done
  fail "the test could not hold port $PORT"
}

# Runs launch.sh and keeps its output in OUT and its exit code in CODE.
launch() {
  OUT=$(cd / && env -i PATH="$WORK/bin" HOME="$WORK" FAKE="$WORK" WEB_HOST_PORT="$PORT" \
    "$WORK/app/launch.sh" "$@" 2>&1 </dev/null)
  CODE=$?
}

write_env() {
  printf 'DJANGO_SECRET_KEY=%s\nPOSTGRES_PASSWORD=%s\n' "$1" "$2" >"$WORK/app/.env.prod"
}

env_value() { sed -n "s/^$1=//p" "$WORK/app/.env.prod"; }
last_line() { printf '%s\n' "$OUT" | tail -n 1; }

fail() {
  printf '    %s\n' "$*"
  exit 1
}

expect_code() { [[ $CODE == "$1" ]] || fail "expected exit code $1, got $CODE. Output: $OUT"; }
expect_out() { [[ $OUT == *"$1"* ]] || fail "expected \"$1\" in the output: $OUT"; }
expect_docker() { grep -qF -- "$1" "$WORK/docker.log" || fail "docker was not called with \"$1\": $(cat "$WORK/docker.log")"; }
expect_no_docker() { ! grep -qF -- "$1" "$WORK/docker.log" || fail "docker was called with \"$1\""; }

# Programs that run the script show its last line as the reason.
expect_error() {
  expect_code 1
  [[ $(last_line) == "Error: "*"$1"* ]] || fail "expected a last line \"Error: ...$1...\", got: $(last_line)"
}

# --- Creating .env.prod ---

test_creates_the_env_file_and_starts() {
  launch
  expect_code 0
  expect_out "Created .env.prod"
  expect_docker "compose -p todo-weather-prod -f docker-compose.prod.yml --env-file .env.prod up -d --build --wait"
  [[ $(last_line) == "Ready: http://localhost:$PORT" ]] || fail "unexpected last line: $(last_line)"
}

test_generates_strong_url_safe_secrets() {
  launch start
  [[ $(env_value DJANGO_SECRET_KEY) =~ ^[A-Za-z0-9]{64}$ ]] || fail "unexpected DJANGO_SECRET_KEY format"
  [[ $(env_value POSTGRES_PASSWORD) =~ ^[A-Za-z0-9]{32}$ ]] || fail "unexpected POSTGRES_PASSWORD format"
}

test_every_env_file_gets_different_secrets() {
  launch
  local first
  first=$(env_value DJANGO_SECRET_KEY)$(env_value POSTGRES_PASSWORD)
  rm "$WORK/app/.env.prod"
  launch
  [[ $first != "$(env_value DJANGO_SECRET_KEY)$(env_value POSTGRES_PASSWORD)" ]] || fail "the secrets repeat"
}

test_keeps_the_rest_of_the_template() {
  launch
  local pattern='^(DJANGO_SECRET_KEY|POSTGRES_PASSWORD)='
  diff <(grep -vE "$pattern" "$ROOT/.env.prod.example") <(grep -vE "$pattern" "$WORK/app/.env.prod") ||
    fail "other lines changed"
}

test_env_file_is_private_and_leaves_no_copies() {
  launch
  [[ $(ls -l "$WORK/app/.env.prod") == -rw-------* ]] || fail "others can read .env.prod"
  [[ $(find "$WORK/app" -name '.env.prod*' | wc -l | tr -d ' ') == 2 ]] || fail "a temporary file was left behind"
}

test_never_shows_the_secrets() {
  launch
  [[ $OUT != *"$(env_value DJANGO_SECRET_KEY)"* ]] || fail "DJANGO_SECRET_KEY was printed"
  [[ $OUT != *"$(env_value POSTGRES_PASSWORD)"* ]] || fail "POSTGRES_PASSWORD was printed"
}

test_never_changes_an_existing_env_file() {
  write_env my-key my-password
  touch "$WORK/volume"
  launch
  expect_code 0
  [[ $(cat "$WORK/app/.env.prod") == $'DJANGO_SECRET_KEY=my-key\nPOSTGRES_PASSWORD=my-password' ]] || fail "the file changed"
}

test_refuses_new_secrets_for_an_existing_database() {
  touch "$WORK/volume"
  launch
  expect_error "its database still exists"
  [[ ! -e $WORK/app/.env.prod ]] || fail ".env.prod was created"
  expect_no_docker " up "
}

test_missing_template() {
  rm "$WORK/app/.env.prod.example"
  launch
  expect_error ".env.prod.example is missing"
}

# --- Checks before starting ---

test_rejects_placeholder_secrets() {
  write_env a-real-key change-me
  launch
  expect_error "POSTGRES_PASSWORD is still"
  expect_no_docker " up "
}

test_rejects_quoted_placeholder_secrets() {
  write_env '"change-me"' a-real-password
  launch
  expect_error "DJANGO_SECRET_KEY is still"
}

test_rejects_empty_secrets() {
  write_env "" a-real-password
  launch
  expect_error "DJANGO_SECRET_KEY is empty"
}

test_docker_not_installed() {
  rm "$WORK/bin/docker"
  launch
  expect_error "Docker is not installed"
}

test_docker_not_running() {
  touch "$WORK/docker-off"
  launch
  expect_error "Docker is not running"
  [[ ! -e $WORK/app/.env.prod ]] || fail ".env.prod was created although nothing could start"
}

test_curl_not_installed() {
  rm "$WORK/bin/curl"
  launch
  expect_error "curl is not installed"
}

test_port_taken_by_another_program() {
  hold_port
  launch
  expect_error "Port $PORT is already in use by another program"
  expect_no_docker " up "
}

test_port_taken_by_a_container() {
  hold_port
  echo some-container >"$WORK/holder"
  launch
  expect_error "in use by the container some-container"
}

test_starting_again_while_running() {
  hold_port
  echo "$PORT" >"$WORK/web-port"
  launch
  expect_code 0
  expect_docker " up -d --build --wait"
}

test_port_comes_from_the_env_file() {
  write_env a-real-key a-real-password
  echo "WEB_HOST_PORT=$PORT" >>"$WORK/app/.env.prod"
  local expected=$PORT
  PORT='' launch
  expect_code 0
  expect_out "Ready: http://localhost:$expected"
}

test_rejects_an_invalid_port() {
  PORT=abc launch
  expect_error "WEB_HOST_PORT must be a port number"
}

# --- When the app doesn't come up ---

test_failed_start_shows_the_logs() {
  touch "$WORK/up-fails"
  launch
  expect_error "The app couldn't start"
  expect_docker " logs --no-color --tail 30"
}

test_containers_up_but_no_answer() {
  skip_sleeps
  touch "$WORK/no-answer"
  launch
  expect_error "doesn't answer"
  [[ $(wc -l <"$WORK/curl.log" | tr -d ' ') == 30 ]] || fail "expected 30 tries"
}

test_slow_start_reports_progress() {
  # The script's minute passes at once, while the fake start really takes 3 seconds.
  real_sleep up-slow
  skip_sleeps
  launch
  expect_code 0
  expect_out "Still working..."
  [[ $(last_line) == "Ready: "* ]] || fail "unexpected last line: $(last_line)"
}

test_health_wait_reports_progress() {
  # The script's minute passes at once, while the 30 tries really take 3 seconds.
  real_sleep answer-slow
  touch "$WORK/no-answer"
  skip_sleeps
  launch
  expect_out "Still working..."
  expect_error "doesn't answer"
}

# --- stop and status ---

test_failed_stop() {
  touch "$WORK/down-fails"
  launch stop
  expect_error "couldn't be stopped"
}

test_stop_keeps_the_data() {
  launch stop
  expect_code 0
  expect_out "The data is kept"
  [[ $(tail -n 1 "$WORK/docker.log") == "compose -p todo-weather-prod -f docker-compose.prod.yml down" ]] ||
    fail "unexpected command: $(tail -n 1 "$WORK/docker.log")"
}

test_status_running() {
  echo "$PORT" >"$WORK/web-port"
  launch status
  expect_code 0
  [[ $(last_line) == "Running: http://localhost:$PORT" ]] || fail "unexpected last line: $(last_line)"
}

test_status_stopped() {
  launch status
  expect_code 1
  expect_out "Stopped."
}

test_status_not_answering() {
  echo "$PORT" >"$WORK/web-port"
  touch "$WORK/no-answer"
  launch status
  expect_error "doesn't answer"
}

# --- Usage ---

test_help_needs_no_docker() {
  rm "$WORK/bin/docker"
  launch --help
  expect_code 0
  expect_out "Usage: ./launch.sh"
}

test_unknown_command() {
  launch restart
  expect_error "Unknown command: restart"
}

test_too_many_arguments() {
  launch stop status
  expect_error "Only one command"
}

# --- Runner ---

run_test() (
  setup
  trap teardown EXIT
  "$1"
)

passed=0
failed=0
for name in $(compgen -A function test_); do
  if output=$(run_test "$name" 2>&1); then
    passed=$((passed + 1))
    printf 'ok    %s\n' "$name"
  else
    failed=$((failed + 1))
    printf 'FAIL  %s\n%s\n' "$name" "$output"
  fi
done
printf '\n%d passed, %d failed\n' "$passed" "$failed"
((failed == 0))
