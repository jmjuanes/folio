---
title: "Authentication"
description: "How authentication works in folio studio."
permalink: "/docs/studio/authentication.html"
prevPage: "docs/persistence.md"
---

Folio Studio is protected with an **access token**: you have to enter it in the login page to use the application.

By default, when Folio Studio starts, it generates a random access token and prints it in the logs, so only the person who launched the container has access to it:

```bash icon="terminal" label="Terminal"
$ docker logs folio-studio
[folio] access token: f6320010d6af1ddf096ec52e0ec569a48151f9660f3bbc6f
```

A new token is generated every time the container is restarted.

## Customize the access token

You can define a fixed access token with the `token` field of the configuration file:

```json icon="code" label="JSON"
{
    "token": "your-access-token"
}
```

Or with the `FOLIO_TOKEN` environment variable, that takes precedence over the configuration file:

```bash icon="terminal" label="Terminal"
$ docker run -d -p 8080:8080 -e FOLIO_TOKEN=your-access-token ghcr.io/jmjuanes/folio-studio
```

## Using the API

The API of Folio Studio is available in `/_api`. Scripts can send the access token in the `X-Folio-Token` header or in the `Authorization: Bearer <token>` header.
