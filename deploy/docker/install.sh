#!/bin/sh
# Installs Lozema with one command on any computer that has Docker, or brings the newest state:
#   curl -fsSL https://raw.githubusercontent.com/Lozema/Lozema/develop/deploy/docker/install.sh | sh
# With options:  … | sh -s -- --demo --port 8000
#   --demo             invented people, products and orders
#   --port <number>    another port than 5000
#   --domain <name>    on a server: HTTPS under this name, with a free certificate
#   --folder <folder>  where the settings stand; default ~/lozema
#   --version <name>   another branch or tag than develop
#   --source <folder>  builds this copy of the repository
# Your data stays in volumes of Docker. Running it again keeps data, passwords and options.
set -eu

fail() { echo "lozema: $*" >&2; exit 1; }
say() { echo "==> $*"; }

folder=${LOZEMA_FOLDER:-$HOME/lozema} port='' domain='' demo='' source='' version=''
while [ $# -gt 0 ]; do
  case $1 in
    --demo) demo=true; shift; continue ;;
    --port | --domain | --folder | --version | --source) [ $# -gt 1 ] || fail "$1 needs a value" ;;
    *) fail "unknown option $1" ;;
  esac
  case $1 in
    --port) port=$2 ;;
    --domain) domain=$2 ;;
    --folder) folder=$2 ;;
    --version) version=$2 ;;
    --source) source=$(cd "$2" && pwd) ;;
  esac
  shift 2
done
case $port in *[!0-9]*) fail '--port is a number' ;; esac
case $version in *[!A-Za-z0-9._/-]*) fail '--version is a branch or a tag' ;; esac
case $domain in *[!A-Za-z0-9.-]*) fail '--domain is a name such as office.example.com' ;; esac

command -v docker >/dev/null || fail 'Docker is missing. Install it from https://docs.docker.com/get-docker/ and run this command again.'
docker info >/dev/null 2>&1 || fail 'Docker does not answer. Start it, or run this command as a user who may use it.'
docker compose version >/dev/null 2>&1 || fail 'This Docker has no "docker compose". Bring Docker up to date.'

umask 077
mkdir -p "$folder"
cd "$folder"

[ -n "$version" ] || version=$(sed -n 's/^LOZEMA_BRANCH=//p' .env 2>/dev/null || true)
version=${version:-develop}
if [ -n "$source" ]; then
  cp "$source/deploy/docker/compose.yaml" compose.yaml
else
  curl -fsSL "https://raw.githubusercontent.com/Lozema/Lozema/$version/deploy/docker/compose.yaml" -o compose.new
  mv compose.new compose.yaml
fi

secret() { od -An -N24 -tx1 /dev/urandom | tr -d ' \n'; }
# Puts one line into .env, instead of an older one with the same name.
set_line() {
  { grep -v "^$1=" .env || true; } >.env.new
  echo "$1=$2" >>.env.new
  mv .env.new .env
}
if [ ! -f .env ]; then
  # New passwords would not open an old database.
  if docker volume inspect lozema_database >/dev/null 2>&1; then
    fail "There is a database of Lozema already, but $folder/.env with its passwords is missing. Name the right folder with --folder."
  fi
  printf 'POSTGRES_PASSWORD=%s\nOWNER_PASSWORD=%s\nAPP_PASSWORD=%s\n' "$(secret)" "$(secret)" "$(secret)" >.env
fi
[ -z "$port" ] || set_line LOZEMA_PORT "$port"
[ -z "$demo" ] || set_line LOZEMA_DEMO true
set_line LOZEMA_BRANCH "$version"
set_line LOZEMA_VERSION "$(echo "$version" | tr / -)"
# The commit stands at the foot of every page. When GitHub does not say it, the newest one is built without its name.
if [ -n "$source" ]; then
  commit=$(git -C "$source" rev-parse HEAD 2>/dev/null || true)
  set_line LOZEMA_SOURCE "$source"
else
  commit=$(curl -fsSL -H 'Accept: application/vnd.github.sha' "https://api.github.com/repos/Lozema/Lozema/commits/$version" 2>/dev/null || true)
  set_line LOZEMA_SOURCE "https://github.com/Lozema/Lozema.git#${commit:-$version}"
fi
set_line LOZEMA_COMMIT "$commit"
if [ -n "$domain" ]; then
  set_line LOZEMA_DOMAIN "$domain"
  set_line LOZEMA_ENVIRONMENT Production
  set_line LOZEMA_BEHIND_PROXY true
  set_line COMPOSE_PROFILES domain
fi

# A ready image when there is one, otherwise it is built here.
[ -n "$source" ] || say 'Looking for a ready image'
if [ -n "$source" ] || ! docker compose pull --quiet lozema 2>/dev/null; then
  say 'Building Lozema. The first time takes some minutes.'
  docker compose build lozema
fi
say 'Starting'
docker compose up --detach --wait --quiet-pull || { docker compose logs --tail 30 lozema >&2; fail 'It did not start. The reason stands above.'; }

if [ ! -f .installed ]; then
  say 'The first administrator'
  docker compose exec -T lozema ./Lozema.Admin create-admin admin
  touch .installed
fi
if [ -n "$demo" ] && [ ! -f .demo ]; then
  docker compose exec -T lozema ./Lozema.Admin demo-data
  touch .demo
fi

domain=$(sed -n 's/^LOZEMA_DOMAIN=//p' .env)
port=$(sed -n 's/^LOZEMA_PORT=//p' .env)
if [ -n "$domain" ]; then address=https://$domain; else address=http://localhost:${port:-5000}; fi
say "Lozema is ready: $address"
[ -z "$domain" ] || echo "The certificate can take a minute the first time. When it does not come: docker compose --project-directory $folder logs web"
