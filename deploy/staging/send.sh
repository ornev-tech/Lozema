#!/usr/bin/env bash
# Sends a package to the staging server: send.sh <commit> <package.tar.gz>
# Needs HOST, PORT, ACCOUNT, HOST_KEY (the "type key" line of the server) and KEY (the private key) in the environment.
set -euo pipefail
commit=$1
package=$2
: "${HOST:?}" "${PORT:?}" "${ACCOUNT:?}" "${HOST_KEY:?}" "${KEY:?}"

files=$(mktemp -d)
trap 'rm -rf "$files"' EXIT
(umask 077; printf '%s\n' "$KEY" >"$files/key")
printf '[%s]:%s %s\n%s %s\n' "$HOST" "$PORT" "$HOST_KEY" "$HOST" "$HOST_KEY" >"$files/known_hosts"
server() { ssh -i "$files/key" -p "$PORT" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$files/known_hosts" -o ConnectTimeout=20 -o ServerAliveInterval=15 "$ACCOUNT@$HOST" "$@"; }

running=$(server status </dev/null)
if [ -n "$running" ] && [ "$running" != "$commit" ] && git merge-base --is-ancestor "$commit" "$running" 2>/dev/null; then
  echo "Staging already runs the newer $running."
  exit 0
fi
server "deploy $commit" <"$package"
echo "Staging runs $commit."
