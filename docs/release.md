# Host the portfolio elsewhere than on GitHub Pages

[Français](release.fr.md)

The public site stays on GitHub Pages, which serves the `master` branch as it is. Next to it, GitHub can make an **image** of the site: a box ready to start, with its small web server, that the Raspberry Pi downloads and runs. This guide explains how to publish it, and what to do the day you leave GitHub Pages.

## 1. Once: the signing key

The signature proves to the Pi that the image comes from you. On your computer, **never on the Pi**, with cosign already installed:

```bash
mkdir ~/portfolio-key && cd ~/portfolio-key
umask 077
cosign generate-key-pair
```

1. Choose a long password, kept in your password manager.
2. On the repository page, **Settings > Secrets and variables > Actions > New repository secret**: `COSIGN_PRIVATE_KEY` (the whole content of `cosign.key`), then `COSIGN_PASSWORD` (the password).
3. Keep `cosign.key` in your password manager, then delete the file.
4. On the `develop` branch, **Add file > Upload files**: add `cosign.pub` at the root.

This repository is public. Its secrets are not given to pull requests from other accounts, but read any change under `.github/` before merging it: it could read the key.

## 2. Publish a version

The code to publish must be in `develop` or `master`. To publish `develop`:

```bash
git fetch origin
git tag v1.0.0 origin/develop
git push origin v1.0.0
```

In the **Actions** tab, once `publish` is green, its summary shows `ghcr.io/minepopthereal/portefolio@sha256:…`: this is the image to install. For the next one, take a new number. Never use a published number again.

## 3. Install it on the Pi

In the `server` repository, write this digest in `apps/portfolio/compose.yaml`, with a copy of `cosign.pub` beside it, then run `make update APP=portfolio`. The signature is checked first. To turn it off: `make stop APP=portfolio`. The portfolio keeps no data: there is nothing to back up.

## 4. Leave GitHub Pages

In this order. The Pi must first be open to the internet, with a domain name: see the `server` repository.

1. In `Dockerfile`, change the line `ARG SITE_ADDRESS=`: the new address, ending with a slash `/`. It is the only place to change for the image.
2. Publish a version and install it. Check the site at its new address, on your phone over 4G.
3. Leave GitHub Pages running for a while, with a link to the new address: `minepopthereal.github.io` cannot lead to the Pi, and old links keep arriving there.
4. In Google Search Console, add the new address and its `sitemap.xml`.
5. Only then, turn GitHub Pages off: **Settings > Pages**. To go back, turn it on again in the same place.

## If something goes wrong

| Message | What to do |
|---|---|
| "Cannot publish: …" | Do what each line says. If `cosign.pub` was missing, add it to `develop`, then publish the next number |
| "the import map of index.html changed" | Replace the `sha256-…` value in `container/Caddyfile` with the one in the message |
| "already exists: use a new version number" | Take the next number |
| "Cannot tell whether … exists" | Wait, then **Re-run failed jobs** |
| The image is published but not signed | Do not install it, publish the next number |
