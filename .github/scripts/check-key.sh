#!/usr/bin/env bash
# Signs a dummy file and verifies it with cosign.pub: a wrong password or a key
# that does not match stops the release before anything is published.
set -euo pipefail

folder=$(mktemp -d)
trap 'rm -rf "$folder"' EXIT
echo check >"$folder/file"
cosign signing-config create --out "$folder/signing-config.json"
cosign sign-blob --key env://COSIGN_PRIVATE_KEY --signing-config "$folder/signing-config.json" \
  --bundle "$folder/bundle.json" --yes "$folder/file" >/dev/null
cosign verify-blob --key cosign.pub --bundle "$folder/bundle.json" --rekor-threshold=0 "$folder/file"
