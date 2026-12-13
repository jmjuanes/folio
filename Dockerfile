# =============================================================================
# Folio Studio Docker image
# =============================================================================
# nginx serves the app and forwards the api requests (/_api/*) to the folio
# studio server (studio.ts), that saves the documents in a sqlite database.
#
# Build: docker build -t folio-studio .
# Run:   docker run -p 8080:8080 -v folio-data:/opt/folio/data folio-studio
# =============================================================================

# -----------------------------------------------------------------------------
# build the app with the studio profile
# -----------------------------------------------------------------------------
FROM node:26-alpine AS build
WORKDIR /build
RUN command -v yarn >/dev/null || npm install -g yarn
# note: yarn.lock is not saved in the repository, so dependencies are resolved from package.json
COPY package.json ./
RUN yarn install --network-timeout 300000
COPY . .
RUN yarn build:studio

# -----------------------------------------------------------------------------
# final image: nginx + studio.ts
# note: the server has no dependencies (only node:* modules), so node_modules is not needed
# -----------------------------------------------------------------------------
FROM node:26-alpine

RUN apk add --no-cache nginx tini

WORKDIR /opt/folio

# documents are saved in the data volume
# note: a configuration file saved in /opt/folio/data/config.json is used if it exists
ENV FOLIO_DATABASE=/opt/folio/data/folio.db

COPY docker/nginx.conf /etc/nginx/nginx.conf
COPY --chmod=755 docker/entrypoint.sh ./entrypoint.sh
COPY studio.ts ./studio.ts
COPY --from=build /build/www ./www

# nginx and the server run as the node user
RUN mkdir -p data /tmp/nginx && \
    chown -R node:node data /tmp/nginx /var/lib/nginx /var/log/nginx
USER node

VOLUME ["/opt/folio/data"]
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://127.0.0.1:8080/_api/status >/dev/null || exit 1

LABEL maintainer="Josemi Juanes <hello@josemi.xyz>"
LABEL org.opencontainers.image.title="Folio Studio"
LABEL org.opencontainers.image.description="A minimalistic digital whiteboard for sketching and prototyping"
LABEL org.opencontainers.image.url="https://folio.josemi.xyz"
LABEL org.opencontainers.image.source="https://github.com/jmjuanes/folio"
LABEL org.opencontainers.image.licenses="MIT"

ENTRYPOINT ["/sbin/tini", "-g", "--", "/opt/folio/entrypoint.sh"]
