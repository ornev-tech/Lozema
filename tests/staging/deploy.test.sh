#!/usr/bin/env bash
# Tries deploy/staging/lozema-staging with real builds: first deployment, second one, a build that breaks after changing the
# database, going back by hand, and wrong orders. The service is a stand-in for systemd; the database is thrown away.
#   LOZEMA_TEST_DATABASE=<connection of a user who may create databases> tests/staging/deploy.test.sh <published folder> <commit>
# shellcheck disable=SC2034 # the checks below use the variables inside quotes
set -euo pipefail
cd "$(dirname "$0")/../.."
package=$(realpath "$1")
first=$2
script=$PWD/deploy/staging/lozema-staging
value() { tr ';' '\n' <<<"$LOZEMA_TEST_DATABASE" | sed -n "s/^$1=//p"; }

work=$(mktemp -d)
export LOZEMA_BASE=$work/base LOZEMA_TRIES=40 LOZEMA_SERVICE=$work/service
export PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE
PGHOST=$(value Host) PGPORT=$(value Port) PGUSER=$(value Username) PGPASSWORD=$(value Password)
PGPORT=${PGPORT:-5432}
PGDATABASE=lozema_deploy_$$
LOZEMA_PORT=$(node -e 'const s=require("node:net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')
mkdir -p "$LOZEMA_BASE/config" "$LOZEMA_BASE/keys"

cat >"$LOZEMA_BASE/config/deploy.env" <<END
PGHOST=$PGHOST PGPORT=$PGPORT PGUSER=$PGUSER PGDATABASE=$PGDATABASE PGPASSFILE=/dev/null LOZEMA_PORT=$LOZEMA_PORT
END
cat >"$LOZEMA_BASE/config/app.env" <<END
ASPNETCORE_ENVIRONMENT=Staging
ASPNETCORE_URLS=http://127.0.0.1:$LOZEMA_PORT
ASPNETCORE_HTTPS_PORT=443
Lozema_UseForwardedHeaders=true
Lozema_Database__AllowDemoData=true
Lozema_DataProtection__FolderPath=$LOZEMA_BASE/keys
Lozema_Data__Default__ConnectionString="Host=$PGHOST;Port=$PGPORT;Database=$PGDATABASE;Username=$PGUSER;Password=$PGPASSWORD"
END
cat >"$LOZEMA_SERVICE" <<'END'
#!/usr/bin/env bash
pid=$LOZEMA_BASE/pid
if [ -f "$pid" ]; then kill "$(cat "$pid")" 2>/dev/null; while kill -0 "$(cat "$pid")" 2>/dev/null; do sleep 0.1; done; rm -f "$pid"; fi
[ "$1" = start ] || exit 0
set -a; . "$LOZEMA_BASE/config/app.env"; set +a
cd "$LOZEMA_BASE/current" && { setsid ./Lozema.Admin >>"$LOZEMA_BASE/app.log" 2>&1 </dev/null 9>&- & echo $! >"$pid"; }
END
chmod +x "$LOZEMA_SERVICE"

finish() {
  "$LOZEMA_SERVICE" stop || true
  psql -XAtq -d postgres -c "select datname from pg_database where datname like '$PGDATABASE%'" | while read -r name; do psql -Xq -d postgres -c "drop database \"$name\" with (force)"; done
  rm -rf "$work"
}
trap finish EXIT
psql -Xq -d postgres -c "create database $PGDATABASE"

failed=0
check() { if eval "$2"; then echo "ok   $1"; else echo "FAIL $1"; failed=$((failed + 1)); fi; }
running() { SSH_ORIGINAL_COMMAND=status "$script"; }
shows() { curl -fsS -H 'X-Forwarded-Proto: https' "http://127.0.0.1:$LOZEMA_PORT/account/sign-in" | grep "${1:0:12}" >/dev/null; }
send() { tar -czf - -C "$2" . | SSH_ORIGINAL_COMMAND="deploy $1" "$script" >>"$work/log" 2>&1; }
query() { psql -XAtq -c "$1"; }

check 'the first build runs and shows its commit' 'send $first "$package" && [ "$(running)" = "$first" ] && shows $first'
check 'the first administrator and the test people get passwords' '[ "$("$script" first-data 2>/dev/null | grep -c "only this once")" = 2 ]'
check 'GitHub cannot ask for those passwords' '! SSH_ORIGINAL_COMMAND=first-data "$script" 2>/dev/null'
check 'there is nothing to go back to yet' '! SSH_ORIGINAL_COMMAND=rollback "$script" 2>/dev/null && [ "$(running)" = "$first" ]'

# The same program with another commit in it, as the next change of develop would bring.
second=$(printf 'b%.0s' {1..40})
dotnet publish examples/Lozema.Admin -c Release --no-restore -o "$work/second" -p:SourceRevisionId=$second -p:Version=0.2.0 >"$work/publish.log" || { tail -20 "$work/publish.log"; exit 1; }
check 'the next build replaces it' 'send $second "$work/second" && [ "$(running)" = "$second" ] && shows $second'
check 'the same build again changes nothing' 'send $second "$work/second" && [ "$(running)" = "$second" ]'

# A build that changes the tables and then does not start.
third=$(printf 'c%.0s' {1..40})
mkdir "$work/third"
cat >"$work/third/Lozema.Admin" <<'END'
#!/usr/bin/env bash
[ "$1" = migrate ] || exit 1
psql -Xq -c 'create table "Broken" ("Id" int); insert into "VersionInfo" ("Version") values (999912312359)'
END
chmod +x "$work/third/Lozema.Admin"
query 'create table "Kept" ("Id" int); insert into "Kept" values (7)'
export LOZEMA_TRIES=5
check 'a build that does not start is refused' '! send $third "$work/third"'
export LOZEMA_TRIES=40
check 'the build before it runs again' '[ "$(running)" = "$second" ] && shows $second'
check 'its change of the tables is gone and earlier data is there' '[ "$(query "select to_regclass('"'"'\"Broken\"'"'"') is null")" = t ] && [ "$(query "select \"Id\" from \"Kept\"")" = 7 ]'
check 'the other database is kept, not dropped' '[ "$(query "select count(*) from pg_database where datname like '"'"'${PGDATABASE}_failed_%'"'"'")" = 1 ]'

check 'going back by hand brings the first build' 'SSH_ORIGINAL_COMMAND=rollback "$script" 2>/dev/null && [ "$(running)" = "$first" ] && shows $first'
check 'other orders are refused' '! SSH_ORIGINAL_COMMAND="deploy ../x" "$script" 2>/dev/null && ! SSH_ORIGINAL_COMMAND="bash -i" "$script" 2>/dev/null && ! SSH_ORIGINAL_COMMAND="status ; id" "$script" 2>/dev/null'

# The same second build again, this time as a signed release that the server finds by itself.
export LOZEMA_DEPLOY=$script
update=$PWD/deploy/server/lozema-update
mkdir "$work/releases" "$work/changes"
printf '# Changes\n\n## 0.2.0\n\n- Better.\n' >"$work/changes/CHANGELOG.md"
tar -czf "$work/releases/lozema-0.2.0.tar.gz" -C "$work/second" .
module() { dotnet run --project src/Lozema.Modules.Cli -c Release --no-build -- "$@" >>"$work/log" 2>&1; }
module keys core --out "$work"
module keys stranger --out "$work"
release() { rm -f "$work/releases/releases.json"; module release "$work/releases/lozema-0.2.0.tar.gz" --version 0.2.0 --commit "$second" --changes "$work/changes" --key "$work/$1.private.pem"; }
node -e 'const fs=require("node:fs"),path=require("node:path");const s=require("node:http").createServer((q,a)=>{const f=path.join(process.argv[1],path.basename(q.url));fs.existsSync(f)?fs.createReadStream(f).pipe(a):a.writeHead(404).end()}).listen(0,"127.0.0.1",()=>fs.writeFileSync(process.argv[2],String(s.address().port)))' "$work/releases" "$work/web" &
web=$!
for _ in $(seq 50); do [ -s "$work/web" ] && break; sleep 0.1; done
check 'without an address nobody is asked' '! "$update" check >>"$work/log" 2>&1'
cat >>"$LOZEMA_BASE/config/app.env" <<END
Lozema_Updates__CoreAddress=http://127.0.0.1:$(cat "$work/web")/releases.json
Lozema_Updates__CoreKey="$(tr '\n' ' ' <"$work/core.public.pem")"
END
release stranger
check 'a release of a stranger is refused' '! "$update" apply >>"$work/log" 2>&1 && [ "$(running)" = "$first" ]'
release core
check 'looking changes nothing' '"$update" check 2>>"$work/log" | grep -q "0.2.0" && [ "$(running)" = "$first" ]'
printf x >>"$work/releases/lozema-0.2.0.tar.gz"
check 'a file that was changed is refused' '! "$update" apply >>"$work/log" 2>&1 && [ "$(running)" = "$first" ]'
truncate -s -1 "$work/releases/lozema-0.2.0.tar.gz"
check 'the signed release replaces the running build' '"$update" apply >>"$work/log" 2>&1 && [ "$(running)" = "$second" ] && shows $second'
check 'then this is the newest version' '[ -z "$("$update" apply 2>>"$work/log")" ] && [ "$(running)" = "$second" ] && [ -z "$(find "$LOZEMA_BASE" -maxdepth 1 -name "update.*")" ]'
check 'the history knows both versions' '[ "$(query "select string_agg(\"ToVersion\", '"'"' '"'"' order by \"UpdateId\") from \"Updates\" where \"Target\" = '"'"'core'"'"'")" = "0.1.0 0.2.0 0.1.0 0.2.0" ]'
kill $web

# Encrypted copies: made while the application runs, tried at once, and opened with the key that the server does not have.
copies=$PWD/deploy/server/lozema-backup
sealed=$LOZEMA_BASE/backups/sealed
databases() { query "select count(*) from pg_database where datname like '${PGDATABASE}%'"; }
mkdir "$work/owner" "$work/thief"
check 'without a key nothing is copied' '! "$copies" make >>"$work/log" 2>&1 && [ ! -e "$sealed" ]'
LOZEMA_KEY_WITHOUT_PASSWORD=1 "$copies" key "$work/owner" >>"$work/log" 2>&1
LOZEMA_KEY_WITHOUT_PASSWORD=1 "$copies" key "$work/thief" >>"$work/log" 2>&1
check 'a key is never written over' '! LOZEMA_KEY_WITHOUT_PASSWORD=1 "$copies" key "$work/owner" >>"$work/log" 2>&1'
cp "$work/owner/backup.pem" "$LOZEMA_BASE/config/"
before=$(databases)
check 'a copy is made, and nothing else is left behind' 'copy=$(LOZEMA_BACKUP_PART=100K "$copies" make 2>>"$work/log") && [ -d "$copy" ] && [ "$(ls "$copy" | wc -l)" -gt 3 ] && [ "$(databases)" = "$before" ] && [ -z "$(find "$LOZEMA_BASE" -maxdepth 1 -name "backup.*")" ]'
check 'the application still runs' 'shows $second'
check 'a copy shows nothing readable' '! grep -rqaE "PGDMP|ConnectionString|BEGIN" "$copy"'
check 'another key does not open it' '! "$copies" open "$copy" "$work/thief/backup.private.pem" >>"$work/log" 2>&1 && [ "$(databases)" = "$before" ]'
query 'update "Kept" set "Id" = 8'
check 'the key of the owner brings back what was there, beside the present database' 'opened=$("$copies" open "$copy" "$work/owner/backup.private.pem" "$work/opened" 2>>"$work/log") && [ "$(PGDATABASE=$opened query "select \"Id\" from \"Kept\"")" = 7 ] && [ "$(query "select \"Id\" from \"Kept\"")" = 8 ]'
check 'keys and settings are in it' 'diff -r "$LOZEMA_BASE/keys" "$work/opened/keys" && cmp "$LOZEMA_BASE/config/app.env" "$work/opened/config/app.env" && [ "$(cat "$work/opened/build.txt")" = "$second" ]'
printf x >>"$copy/aaab"
check 'a damaged copy is refused' '! "$copies" open "$copy" "$work/owner/backup.private.pem" "$work/again" >>"$work/log" 2>&1 && [ ! -e "$work/again" ]'
check 'only the newest copies stay' 'sleep 1; LOZEMA_BACKUPS_KEPT=1 "$copies" make >>"$work/log" 2>&1 && [ "$(ls "$sealed" | wc -l)" = 1 ] && [ ! -e "$copy" ]'

echo "staging deployment: $failed failed"
if [ "$failed" -gt 0 ]; then tail -40 "$work/log"; exit 1; fi
