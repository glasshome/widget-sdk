#!/usr/bin/env bash
set -euo pipefail

fail() {
  echo "refuse-open-majors: $1" >&2
  exit 1
}

[ -r package.json ] || fail "package.json is missing or unreadable"
[ -r majors.json ] || fail "majors.json is missing or unreadable"

name=$(jq -er '.name' package.json) || fail "package.json has no readable name"
version=$(jq -er '.version' package.json) || fail "package.json has no readable version"
pkg=${name##*/}
core=${version%%[-+]*}
[[ $core =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "version $version has no x.y.z core"

ids=$(jq -er --arg target "$pkg@$core" \
  '[.open[] | select(.targets | index($target)) | .id] | join(", ")' majors.json) ||
  fail "majors.json is not a readable ledger copy"

if [ -n "$ids" ]; then
  echo "$pkg@$core has open major-ledger rows: $ids"
  exit 1
fi
