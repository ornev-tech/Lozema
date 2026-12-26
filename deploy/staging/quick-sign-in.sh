#!/usr/bin/env bash
# Puts the quick sign-in of the staging server into a package: quick-sign-in.sh <package.tar.gz>
# QUICK_PASSWORD comes from a secret of the repository. Without it the package stays as it is, and staging has no quick sign-in.
# Only the deployment calls this, after the package that everybody may download was stored.
set -euo pipefail
package=$(realpath "$1")
if [ -z "${QUICK_PASSWORD:-}" ]; then echo 'No quick sign-in: the secret STAGING_QUICK_PASSWORD is not set.'; exit 0; fi
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
(umask 077; jq -n '{ username: "admin", password: env.QUICK_PASSWORD }' >"$work/quick-sign-in.json")
gunzip -c "$package" >"$work/package.tar"
tar -rf "$work/package.tar" -C "$work" ./quick-sign-in.json
gzip -c "$work/package.tar" >"$package"
echo 'The package has the quick sign-in.'
