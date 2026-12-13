---
title: "Configuration"
description: "Setting up all necessary configuration to run folio studio."
permalink: "/docs/studio/configuration.html"
prevPage: "docs/installation.md"
nextPage: "docs/persistence.md"
---

Folio Studio can be configured with a JSON configuration file, with environment variables or with command line arguments. Command line arguments take precedence over environment variables, and environment variables take precedence over the configuration file.

## Configuration file

When running Folio Studio with Docker, the configuration file is read from `/opt/folio/data/config.json`, inside the data volume (see the Persistence guide). You can also provide a different path with the `FOLIO_CONFIG` environment variable.

This is an example of configuration file, with the default values:

```json icon="code" label="JSON"
{
    "$schema": "https://raw.githubusercontent.com/jmjuanes/folio/main/schema/studio.schema.json",
    "token": "",
    "database": "data/folio.db"
}
```

The `$schema` field is optional: it allows code editors like VS Code to validate the file and to autocomplete the available fields. Unknown fields or invalid values are reported in the logs and the server does not start.

### Access token

The `token` field defines a fixed access token to use Folio Studio. If it is empty, a new token is generated and printed in the logs every time the server starts. See the Authentication guide.

```json icon="code" label="JSON"
{
    "token": "your-access-token"
}
```

### Database

The `database` field defines the path to the SQLite database where the documents are saved. Relative paths are resolved from the working directory (`/opt/folio` in the Docker image). The special value `:memory:` uses an in-memory database, that is cleared when the server stops.

```json icon="code" label="JSON"
{
    "database": "data/folio.db"
}
```

### Port and host

The `port` (default `8080`) and `host` fields define where the server listens, and they are only useful when running the server without Docker. In the Docker image, the server always listens in an internal port and nginx is exposed in the port `8080` of the container: use the `-p` option of `docker run` to change the port in your computer.

## Environment variables

| Variable | Description |
|----------|-------------|
| `FOLIO_CONFIG` | Path to the configuration file. |
| `FOLIO_TOKEN` | Access token. |
| `FOLIO_DATABASE` | Path to the SQLite database. |
| `FOLIO_PORT` | Port where the server listens (not used in Docker). |
| `FOLIO_HOST` | Host where the server listens (not used in Docker). |

## Command line arguments

When running the server directly with Node.js (`node studio.ts`), the same options can be provided as arguments: `--config`, `--token`, `--database`, `--port` and `--host`.
