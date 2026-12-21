# Installation

**Folio Studio** runs as a Docker container and can be installed on Linux, macOS, or Windows.

> ⚠️ Folio Studio is **not designed to be exposed to public networks or the open internet**. It is intended for **local or internal use only**, such as on a personal machine or within a private LAN. If you choose to expose it externally, **you do so entirely at your own risk and responsibility**.

## Requirements

Before installing Folio Studio, make sure you have the following minimum requirements on your local computer:

- [Docker](https://www.docker.com/) installed and running.
- At least **512 MB of RAM**.
- Internet access to pull the container from GitHub Container Registry.

## Installation 

First, you have to pull Folio Studio using `docker pull`:

```bash
$ docker pull ghcr.io/jmjuanes/folio-studio
```

Then, you can launch a new docker container with `docker run`. We recommend to mount a volume in `/opt/folio/data` to keep your documents (see the [Persistence](./persistence.md) guide):

```bash
$ docker run -d --name folio-studio -p 8080:8080 -v folio-data:/opt/folio/data ghcr.io/jmjuanes/folio-studio
```

Folio Studio prints the access token in the logs (see the [Authentication](./authentication.md) guide):

```bash
$ docker logs folio-studio
```

Open a new browser window and type `localhost:8080` to start using **Folio**.
