#!/usr/bin/env bash
# One-time setup of the staging server, run once as root on Ubuntu 24.04 with CloudPanel:
#   ./setup.sh check <domain>      looks and changes nothing
#   ./setup.sh install <domain>    does what "check" announced
# Make the CloudPanel site first (reverse proxy to http://127.0.0.1:5180, site user lozema-staging), or let this script make it.
# It adds one Linux user, one CloudPanel site, PostgreSQL 18 from postgresql.org, one database, and the .NET runtime inside
# the user's home. It never edits, restarts or stops anything that exists. If PostgreSQL is already installed, it refuses.
set -euo pipefail

action=${1:-}
domain=${2:-}
here=$(cd "$(dirname "$0")" && pwd)
account=lozema-staging
database=lozema_staging
port=${LOZEMA_PORT:-5180}
database_port=${LOZEMA_DATABASE_PORT:-5433}
home=/home/$account
base=$home/lozema

say() { printf '\n== %s\n' "$*"; }
stop() { printf 'STOP: %s\n' "$*" >&2; exit 1; }
secret() { openssl rand -hex 24; }
as_user() { runuser -u "$account" -- env HOME="$home" XDG_RUNTIME_DIR="/run/user/$(id -u "$account")" bash -c "cd ~ && $1"; }
as_postgres() { runuser -u postgres -- psql -Xq -p "$database_port" -v ON_ERROR_STOP=1 "$@"; }

[[ $domain =~ ^[a-z0-9.-]+\.[a-z]+$ ]] || stop 'use: setup.sh check|install <domain>'
case $action in check | install) ;; *) stop 'use: setup.sh check|install <domain>' ;; esac
[ "$(id -u)" = 0 ] || stop 'run this as root'

say 'Checks'
. /etc/os-release
[ "$ID $VERSION_ID" = 'ubuntu 24.04' ] || stop "made for Ubuntu 24.04, this is $PRETTY_NAME"
command -v clpctl >/dev/null || stop 'CloudPanel is not here'
site=new
if id "$account" >/dev/null 2>&1; then
  [ -d "$home/htdocs/$domain" ] || stop "the user $account exists, but not as the owner of the site $domain"
  [ ! -e "$base" ] || stop "$base exists already; this script runs only once"
  site=there
fi
if dpkg -l 'postgresql-[0-9]*' 2>/dev/null | grep '^ii' >/dev/null; then stop 'PostgreSQL is installed already; another application may use it'; fi
for p in "$port" "$database_port"; do
  if ss -Hltn "sport = :$p" | grep . >/dev/null; then stop "port $p is taken; choose another with LOZEMA_PORT or LOZEMA_DATABASE_PORT"; fi
done
free_memory=$(awk '/MemAvailable/ { print int($2 / 1024) }' /proc/meminfo)
free_disk=$(df --output=avail -m / | tail -1 | tr -d ' ')
[ "$free_memory" -ge 2000 ] || stop "only $free_memory MB of memory is available, 2000 are needed"
[ "$free_disk" -ge 8000 ] || stop "only $free_disk MB of disk is free, 8000 are needed"
for f in lozema-staging lozema-staging.service; do [ -f "$here/$f" ] || stop "$f must lie beside this script"; done
address=$(getent ahostsv4 "$domain" | awk 'NR == 1 { print $1 }')
echo "memory $free_memory MB and disk $free_disk MB available, ports $port and $database_port free, $domain -> ${address:-no DNS entry yet}, CloudPanel site: $site"
if [ "$action" = check ]; then echo 'Nothing was changed. "install" would now do its work.'; exit 0; fi
[ -n "$address" ] || stop "$domain needs its DNS entry first, or the certificate cannot be made"

say 'PostgreSQL 18, on this machine only'
apt-get install -y -q curl ca-certificates postgresql-common >/dev/null
# No other cluster may appear by itself.
install -d /etc/postgresql-common/createcluster.d
echo 'create_main_cluster = false' >/etc/postgresql-common/createcluster.d/lozema.conf
/usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y -v 18 >/dev/null
apt-get install -y -q postgresql-18 >/dev/null
pg_createcluster 18 lozema -p "$database_port" -- --auth-local=peer --auth-host=scram-sha-256 --data-checksums >/dev/null
cat >/etc/postgresql/18/lozema/conf.d/lozema.conf <<END
listen_addresses = '127.0.0.1'
shared_buffers = 128MB
max_connections = 40
END
install -d /etc/systemd/system/postgresql@18-lozema.service.d
printf '[Service]\nMemoryMax=512M\n' >/etc/systemd/system/postgresql@18-lozema.service.d/limit.conf
systemctl daemon-reload
systemctl enable --now postgresql@18-lozema

say "Site $domain and its Linux user"
if [ "$site" = new ]; then
  clpctl site:add:reverse-proxy --domainName="$domain" --reverseProxyUrl="http://127.0.0.1:$port" --siteUser="$account" --siteUserPassword="$(secret)"
  id "$account" >/dev/null || stop 'CloudPanel did not make the user'
  clpctl lets-encrypt:install:certificate --domainName="$domain"
fi
loginctl enable-linger "$account"
for _ in $(seq 1 20); do [ -d "/run/user/$(id -u "$account")" ] && break; sleep 1; done

say 'Database and its two users'
owner_password=$(secret)
app_password=$(secret)
as_postgres <<SQL
create role lozema_owner login createdb createrole password '$owner_password';
create role lozema_app login password '$app_password';
create database $database owner lozema_owner;
SQL
as_postgres -d "$database" <<SQL
alter schema public owner to lozema_owner;
grant usage on schema public to lozema_app;
alter default privileges for role lozema_owner in schema public grant select, insert, update, delete on tables to lozema_app;
alter default privileges for role lozema_owner in schema public grant usage, select on sequences to lozema_app;
SQL

say 'Application folder, settings and .NET runtime'
install -d -m 700 -o "$account" -g "$account" "$base" "$base"/{bin,config,keys,backups,releases} "$home/.ssh" "$home/.config" "$home/.config/systemd" "$home/.config/systemd/user"
install -m 700 -o "$account" -g "$account" "$here/lozema-staging" "$base/bin/"
install -m 600 -o "$account" -g "$account" "$here/lozema-staging.service" "$home/.config/systemd/user/"
connection="Host=127.0.0.1;Port=$database_port;Database=$database;Username"
(
  umask 077
  cat >"$base/config/app.env" <<END
ASPNETCORE_ENVIRONMENT=Staging
ASPNETCORE_URLS=http://127.0.0.1:$port
ASPNETCORE_HTTPS_PORT=443
DOTNET_ROOT=$base/dotnet
Lozema_UseForwardedHeaders=true
Lozema_DataProtection__FolderPath=$base/keys
Lozema_Database__AllowDemoData=true
Lozema_Data__Default__ConnectionString="$connection=lozema_app;Password=$app_password"
Lozema_Data__Migrations__ConnectionString="$connection=lozema_owner;Password=$owner_password"
END
  cat >"$base/config/deploy.env" <<END
PGHOST=127.0.0.1
PGPORT=$database_port
PGUSER=lozema_owner
PGDATABASE=$database
PGPASSFILE=$base/config/pgpass
LOZEMA_PORT=$port
END
  echo "127.0.0.1:$database_port:*:lozema_owner:$owner_password" >"$base/config/pgpass"
  ssh-keygen -q -t ed25519 -N '' -C lozema-staging-deploy -f "$base/config/deploy-key"
  echo "restrict,command=\"$base/bin/lozema-staging\" $(cat "$base/config/deploy-key.pub")" >>"$home/.ssh/authorized_keys"
)
chown -R "$account:$account" "$base/config" "$home/.ssh"
chmod 600 "$home/.ssh/authorized_keys"
as_user "curl -fsSL https://dot.net/v1/dotnet-install.sh -o lozema/bin/dotnet-install.sh && bash lozema/bin/dotnet-install.sh --runtime aspnetcore --channel 10.0 --install-dir lozema/dotnet >/dev/null"
as_user 'systemctl --user daemon-reload && systemctl --user enable --quiet lozema-staging.service'

say 'Done. Now, in this order:'
cat <<END
1. CloudPanel, site $domain: turn on Basic Auth, if it is not on yet.
2. GitHub, repository settings, Secrets and variables, Actions.
   Variables:
     STAGING_HOST      $address
     STAGING_PORT      $(sshd -T 2>/dev/null | awk '$1 == "port" { print $2; exit }')
     STAGING_USER      $account
     STAGING_HOST_KEY  $(cut -d' ' -f1,2 /etc/ssh/ssh_host_ed25519_key.pub)
   Secret STAGING_SSH_KEY: the whole text of $base/config/deploy-key
   Then delete that file here: rm $base/config/deploy-key
3. The next change of develop deploys by itself. After it, once:
     $base/bin/lozema-staging first-data
   prints the passwords of the administrator and of the test people, one time.
END
