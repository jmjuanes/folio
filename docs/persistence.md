---
title: "Persistence"
description: "Persist data across sessions."
permalink: "/docs/studio/persistence.html"
prevPage: "docs/configuration.md"
nextPage: "docs/authentication.md"
---

Folio Studio saves all the documents in a SQLite database. In the Docker image, the database is saved in `/opt/folio/data/folio.db` (you can change it with the `database` field of the configuration file or the `FOLIO_DATABASE` environment variable).

The filesystem of a container is ephemeral: if the container is deleted or rebuilt, any data stored inside it will be lost unless a volume is mounted.

## Persist data using a volume

To keep your documents between container restarts or image updates, mount a volume in `/opt/folio/data`. The same folder can also contain the configuration file (`config.json`, see the Configuration guide).

```bash icon="terminal" label="Terminal"
$ docker run -d \
  --name folio-studio \
  -p 8080:8080 \
  -v $(pwd)/folio-data:/opt/folio/data \
  ghcr.io/jmjuanes/folio-studio
```

In this example, the local folder `folio-data` stores the SQLite database. This approach is highly recommended for long-term usage.

## Memory storage

If you prefer not to persist data, you can use an in-memory database, that is cleared when the container stops. This is useful for testing or temporary sessions:

```bash icon="terminal" label="Terminal"
$ docker run -d -p 8080:8080 -e FOLIO_DATABASE=:memory: ghcr.io/jmjuanes/folio-studio
```
