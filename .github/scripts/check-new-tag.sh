#!/usr/bin/env bash
# Refuses a version that is already published. Usage: check-new-tag.sh HOST/NAME:TAG
# Needs GITHUB_ACTOR and GITHUB_TOKEN. Asks the registry itself: "docker manifest
# inspect" also answers "no such manifest" when it was merely refused.
# Goes on only when the registry says it does not exist: anything else stops.
set -euo pipefail

reference=$1
tag=${reference##*:}
repository=${reference%:*}
host=${repository%%/*}
name=${repository#*/}
url=${REGISTRY_URL:-https://$host}   # REGISTRY_URL: for the tests

# The credentials go through standard input: not in "ps", nor in a file
request() {
  curl -q --silent --show-error --connect-timeout 10 --max-time 30 --config - --write-out '\n%{http_code}' "$@"
}

stop() {
  local text=$1
  if [ -n "${token:-}" ]; then text=${text//"$token"/***}; fi
  echo "Cannot tell whether $reference exists: ${text//"$GITHUB_TOKEN"/***}" >&2
  exit 1
}

answer=$(printf 'user = "%s:%s"\n' "$GITHUB_ACTOR" "$GITHUB_TOKEN" \
  | request "$url/token?service=$host&scope=repository:$name:pull,push") || stop 'no answer for the token'
status=${answer##*$'\n'}
body=${answer%$'\n'*}
[ "$status" = 200 ] || stop "HTTP $status for the token: $body"
token=$(sed -n 's/.*"token"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' <<<"$body")
[ -n "$token" ] || stop 'no token in the answer'

accept='application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json'
accept+=', application/vnd.docker.distribution.manifest.list.v2+json, application/vnd.docker.distribution.manifest.v2+json'
answer=$(printf 'header = "Authorization: Bearer %s"\n' "$token" \
  | request --header "Accept: $accept" "$url/v2/$name/manifests/$tag") || stop 'no answer for the manifest'
status=${answer##*$'\n'}
body=${answer%$'\n'*}

if [ "$status" = 200 ]; then
  echo "$reference already exists: use a new version number" >&2
  exit 1
fi
[ "$status" = 404 ] && grep -Eq '"code"[[:space:]]*:[[:space:]]*"(MANIFEST_UNKNOWN|NAME_UNKNOWN)"' <<<"$body" \
  || stop "HTTP $status: $body"
