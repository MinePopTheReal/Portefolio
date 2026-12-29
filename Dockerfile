# The portfolio as an image, to host it elsewhere than on GitHub Pages.
# GitHub Pages does not use this file: it serves the repository as it is.

# Official image, caddy:2.11.9-alpine: a small web server
FROM caddy@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0

LABEL org.opencontainers.image.source=https://github.com/MinePopTheReal/Portefolio

# Caddy may normally use the ports below 1024. This one listens on 8080: it needs no privilege
RUN setcap -r /usr/bin/caddy

# Owned by root: the server can read the site, never change it
COPY container/Caddyfile /etc/caddy/Caddyfile
COPY index.html robots.txt sitemap.xml googlee3c38b7d8391eda0.html /srv/
COPY assets /srv/assets
COPY css /srv/css
COPY data /srv/data
COPY js /srv/js
COPY vendor /srv/vendor

# The public address of the site, for search engines and link previews.
# To move the site, change this line only. It ends with a slash
ARG SITE_ADDRESS=https://minepopthereal.github.io/Portefolio/
RUN case "$SITE_ADDRESS" in https://*/) ;; *) echo 'SITE_ADDRESS must start with https:// and end with /'; exit 1 ;; esac \
  && cd /srv \
  && sed -i "s#https://minepopthereal.github.io/Portefolio/#${SITE_ADDRESS}#g" index.html robots.txt sitemap.xml \
  && grep -qF "property=\"og:url\" content=\"${SITE_ADDRESS}\"" index.html \
  && grep -qF "Sitemap: ${SITE_ADDRESS}sitemap.xml" robots.txt \
  && grep -qF "<loc>${SITE_ADDRESS}</loc>" sitemap.xml

USER 1000:1000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]
