#!/usr/bin/env bash
# Stops a release that must not or cannot be published, saying why.
# Needs TAG, COSIGN_PRIVATE_KEY, COSIGN_PASSWORD, and a clone with its whole history.
set -euo pipefail

problems=()
[[ "${TAG:-}" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || problems+=("the tag '${TAG:-}' is not vX.Y.Z")
git merge-base --is-ancestor HEAD origin/master 2>/dev/null \
  || git merge-base --is-ancestor HEAD origin/develop 2>/dev/null \
  || problems+=('the tagged commit is neither on master nor on develop')
[ -f cosign.pub ] || problems+=('cosign.pub is missing at the root of the repository')
[ -n "${COSIGN_PRIVATE_KEY:-}" ] || problems+=('the secret COSIGN_PRIVATE_KEY is missing')
[ -n "${COSIGN_PASSWORD:-}" ] || problems+=('the secret COSIGN_PASSWORD is missing')

if [ "${#problems[@]}" -gt 0 ]; then
  printf 'Cannot publish: %s\n' "${problems[@]}" >&2
  echo 'See docs/release.md' >&2
  exit 1
fi
