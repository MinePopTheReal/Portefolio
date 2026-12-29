#!/usr/bin/env bash
# Checks a built image the way it is meant to run. Needs docker, curl, perl and openssl.
# Usage: bash .github/scripts/check-image.sh IMAGE
set -euo pipefail

image=$1
cd "$(dirname "$0")/../.."
name=portfolio-check-$$

cleanup() {
  status=$?
  if [ "$status" -ne 0 ]; then docker logs "$name" >&2 || true; fi
  docker rm -f "$name" >/dev/null 2>&1 || true
  exit "$status"
}
trap cleanup EXIT

fail() {
  echo "Image check failed: $*" >&2
  exit 1
}

# The import map is the only script written in the page: the server must allow exactly that one
map=$(perl -0777 -ne 'print $1 if /<script type="importmap">(.*?)<\/script>/s' index.html \
  | openssl dgst -sha256 -binary | base64)
grep -qF "'sha256-$map'" container/Caddyfile \
  || fail "the import map of index.html changed: put sha256-$map in container/Caddyfile"

user=$(docker image inspect --format '{{.Config.User}}' "$image")
[ "$user" = 1000:1000 ] || fail "the user is '$user'"

docker run -d --name "$name" --read-only --cap-drop=ALL --security-opt no-new-privileges \
  --health-interval=1s -p 127.0.0.1::8080 "$image" >/dev/null
for _ in $(seq 60); do
  health=$(docker inspect --format '{{.State.Health.Status}}' "$name")
  [ "$health" != healthy ] || break
  [ "$(docker inspect --format '{{.State.Running}}' "$name")" = true ] || fail 'the server stopped'
  sleep 1
done
[ "$health" = healthy ] || fail 'the server never became healthy'

docker exec "$name" sh -euc '
  for need in "^Uid:[[:space:]]*1000[[:space:]]" "^CapEff:[[:space:]]*0*$" "^CapBnd:[[:space:]]*0*$" "^NoNewPrivs:[[:space:]]*1$"; do
    grep -q "$need" /proc/1/status || { echo "missing: $need"; exit 1; }
  done
  strangers=$(find /srv /etc/caddy ! -user root)
  [ -z "$strangers" ] || { echo "not owned by root: $strangers"; exit 1; }
  for folder in / /srv /tmp /data /config; do
    if touch "$folder/probe" 2>/dev/null; then echo "$folder is writable"; exit 1; fi
  done
' || fail 'the container is not locked down'

url=http://$(docker port "$name" 8080/tcp | head -1)

# get CODE PATH: the answer must have this status
get() {
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$url$2")
  [ "$code" = "$1" ] || fail "$2 answers $code, expected $1"
}

# Every file of the site is served, and nothing else of the repository
while IFS= read -r file; do get 200 "/$file"; done \
  < <(git ls-files robots.txt sitemap.xml 'google*.html' assets css data js vendor)
get 200 /
for path in /CLAUDE.md /README.md /Dockerfile /container/Caddyfile /.git/config /missing; do get 404 "$path"; done

# protected PATH CACHE: the answer, even an error, has the security headers and this cache rule
protected() {
  headers=$(curl -s -o /dev/null -D - --max-time 10 "$url$1" | tr -d '\r')
  for need in "^content-security-policy: default-src 'none';" '^x-content-type-options: nosniff$' "^cache-control: $2"; do
    grep -qi "$need" <<<"$headers" || fail "$1 lacks the header: $need"
  done
  if grep -qi '^server:' <<<"$headers"; then fail "$1 tells the name of the server"; fi
}
protected / public
protected /missing no-store

docker stop "$name" >/dev/null
code=$(docker inspect --format '{{.State.ExitCode}}' "$name")
[ "$code" = 0 ] || fail "docker stop gave exit code $code"

echo "Image checks passed"
