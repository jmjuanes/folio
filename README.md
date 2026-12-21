![Folio logo](./resources/readme-cover.png)

> A minimalistic and infinite whiteboard. Sketch, Prototype, and Design with total freedom.

[Try it](https://folio.josemi.xyz) · [Website](https://josemi.xyz/folio) · [Documentation](./docs/index.md) · [Changelog](./CHANGELOG.md) · [Report a bug](https://github.com/jmjuanes/folio/issues)

![](https://badgen.net/github/license/jmjuanes/folio?labelColor=1d2734&color=21bf81)
![](https://badgen.net/badge/PRs/welcome/codecake?labelColor=1d2734&color=21bf81)

## Note: Folio is still a Work in Progress

Folio is in active development. The app is fully functional, but you might encounter occasional bugs or features that are still being refined. Feedback, suggestions and bug reports are very welcome.

## About this Repository

This repository contains the source code of **Folio**, a minimal digital whiteboard built with React and TypeScript. The same codebase produces two versions, selected at build time with a **profile** (`profiles/`):

- **Folio Lite**: the web version available at [folio.josemi.xyz](https://folio.josemi.xyz). Boards are saved in the browser (IndexedDB).
- **Folio Studio**: the self-hosted version, distributed as a Docker image. It includes a small server (`studio.ts`, Node.js + SQLite, without dependencies) that saves multiple boards.

The documentation lives in the [docs](./docs/index.md) folder.

## Development

### Prerequisites

- [Node.js](https://nodejs.org) 26 or newer.
- [Yarn](https://classic.yarnpkg.com/lang/en/).
- [Git](https://git-scm.com).
- [Docker](https://www.docker.com/get-started) (optional): to build and run the Folio Studio image.

### Clone and install dependencies

```bash
$ git clone https://github.com/jmjuanes/folio
$ cd folio
$ yarn install
```

### Commands

- `yarn dev`: start the development server with the development profile in `http://localhost:8080` (the access token of the mocked server is `12345`).
- `yarn dev:lite`: start the development server with the Folio Lite profile.
- `yarn dev:studio`: start the development server with the Folio Studio profile (the server api is mocked).
- `yarn build:lite`: build Folio Lite into `www/`.
- `yarn build:studio`: build the frontend of Folio Studio into `www/`.
- `yarn build:docker`: build the Docker image of Folio Studio.
- `yarn start:studio`: run the Folio Studio server.
- `yarn test`: run the tests with Jest.
- `yarn typecheck`: type check the code.
- `yarn clean`: remove the build output (`www/`).

### Running Folio Studio

Folio Studio is distributed as a Docker image: nginx serves the app and forwards the api requests (`/_api/*`) to the server (`studio.ts`), that saves the documents in a SQLite database. To build and run the image:

```bash
$ yarn build:docker
$ docker run -p 8080:8080 -v folio-data:/opt/folio/data -e FOLIO_TOKEN=your-token folio-studio
```

The server can also be executed directly with Node.js (it has no dependencies), for example to try the api:

```bash
$ yarn start:studio --token your-token --database data/folio.db
```

The server is configured with a JSON file (`--config` or `FOLIO_CONFIG`, see `schema/studio.schema.json`), environment variables (`FOLIO_TOKEN`, `FOLIO_DATABASE`, `FOLIO_PORT`, `FOLIO_HOST`) or command line arguments. See the [configuration guide](./docs/configuration.md).

## Contributing

Pull requests are welcome. If you are planning to add a new feature or make a significant change, please open a [discussion or issue](https://github.com/jmjuanes/folio/issues) first: it helps keep the project aligned and avoids duplicated work.

Before submitting a PR:

- Make sure your code follows the existing style and structure.
- Prefer TypeScript and small, simple functions.
- Keep UI changes minimal unless they improve clarity or usability.
- If your change affects only one version (Lite or Studio), mention it clearly.

Bug fixes, documentation improvements, and small enhancements are always appreciated.

## License

Code is released under the [MIT](./LICENSE) license.
