![Folio logo](./resources/readme-cover.png)

> A minimalistic and infinite whiteboard. Sketch, Prototype, and Design with total freedom.

[Website](https://josemi.xyz/folio) · [Try it](https://folio.josemi.xyz) · [Documentation](https://josemi.xyz/folio/docs) · [Changelog](https://github.com/jmjuanes/folio/CHANGELOG.md) · [Report a bug](https://github.com/jmjuanes/folio/issues)

![](https://badgen.net/github/license/jmjuanes/folio?labelColor=1d2734&color=21bf81)
![](https://badgen.net/badge/PRs/welcome/codecake?labelColor=1d2734&color=21bf81)

## Note: Folio is still a Work in Progress

We are excited to share our drawing application with you, but please be aware that it is currently in active development. While the app is fully functional and offers a range of features, we are continuously working to enhance and expand its capabilities.

You might encounter occasional bugs or experience features that are still being refined. We appreciate your patience and understanding as we work to deliver the best possible drawing experience.

We encourage you to share your thoughts, suggestions, and any issues you encounter.

## About this Repository

This repository contains the core source code for [Folio](https://folio.josemi.xyz), a modular whiteboard built with React and TypeScript (mostly), designed for structured sketching and local-first workflows. It also includes the full codebase for [Folio Studio](https://josemi.xyz/folio/#studio) - a full-stack and self-hosted application combining a Node.js backend (GraphQL + SQLite) with the frontend editor — as well as the [landing page](https://josemi.xyz/folio) and [documentation](https://josemi.xyz/folio/docs) for the project.

## Repository Structure

Folio is organized as a monorepo with modular packages grouped by purpose:

### Core Packages

Shared building blocks used across Folio's applications.

- `folio-react`: core Folio whiteboard built with React.
- `folio-client`: Vanilla JS port of `folio-react` (not yet available).

### Applications Packages

Standalone apps built on top of Folio's core.

- `apps/studio`: frontend for Folio Studio (editor + UI).
- `apps/lite`: codebase for Folio Lite (browser-only version).
- `studio.ts`: server of Folio Studio (Node.js + SQLite, without dependencies).

### Website Packages

Public-facing sites for Folio's landing page and documentation.

- `apps/docs`: documentation site for Folio.

## Development

### Prerequisites

Make sure you have the following software installed on your computer: 

- [Node.js](https://nodejs.org) - preferably the latest version, or at least version 20.
- [Yarn](https://classic.yarnpkg.com/lang/en/) - recommended package manager for consistency across environments.
- [Git](https://git-scm.com) - to clone the repository.
- [Docker](https://www.docker.com/get-started) (optional) - to build and run the Folio Studio server image.

### Clone and Install Dependencies

Clone the repository in your local machine:

```bash
$ git clone https://github.com/jmjuanes/folio
```

Navigate into the cloned repository and install all dependencies:

```bash
$ yarn install
```

### Commands

#### Development Commands  

Used during active development to run Folio in watch mode, preview changes, or serve local builds.

- `yarn dev:lite`: start Folio Lite in development mode.
- `yarn dev:studio`: start Folio Studio in development mode. It uses a mock backend to simulate server interactions.

#### Build Commands  

Compile Folio's components for production.

- `yarn build:lite`: build Folio Lite (browser version).
- `yarn build:studio`: build Folio Studio (frontend).

#### Website Commands  

Build and serve the public-facing parts of Folio: Lite, landing page, and documentation.

- `yarn build:docs`: build the documentation site.
- `yarn build:website`: build all website assets (Lite + docs).
- `yarn copy:website`: copy all website builds to `www/` folder.

#### Other Commands  

Utility scripts for Docker, asset management, cleanup, and type checking.

- `yarn build:docker`: build the Docker image of Folio Studio.
- `yarn clean`: remove build output (`www/`).
- `yarn test`: run tests with Jest.
- `yarn typecheck`: type check Folio Server.
- `yarn typecheck:lite`: type check Folio Lite.
- `yarn typecheck:studio`: type check Folio Studio.

### Running Folio Studio

Folio Studio is distributed as a Docker image: nginx serves the app and forwards the api requests (`/_api/*`) to the server (`studio.ts`), that saves the documents in a SQLite database. To build and run the image:

```sh
$ yarn build:docker
$ docker run -p 8080:8080 -v folio-data:/opt/folio/data -e FOLIO_TOKEN=your-token folio-studio
```

The server can also be executed directly with Node.js (it has no dependencies), for example to try the api:

```sh
$ yarn start:studio --token your-token --database data/folio.db
```

The server is configured with a JSON file (`--config` or `FOLIO_CONFIG`, see `schema/studio.schema.json`), environment variables (`FOLIO_TOKEN`, `FOLIO_DATABASE`, `FOLIO_PORT`, `FOLIO_HOST`) or command line arguments. See the documentation in `docs/configuration.md`.

## Contributing

Pull requests are welcome. If you are planning to add a new feature or make a significant change, please open a [discussion or issue](https://github.com/jmjuanes/folio/issues) first - it helps keep the project aligned and avoids duplicated work.

Before submitting a PR:

- Make sure your code follows the existing style and structure.
- Prefer TypeScript and modular design when possible.
- Keep UI changes minimal unless they improve clarity or usability.
- If your change affects multiple packages (Lite, Studio, Docs), mention it clearly.

Bug fixes, documentation improvements, and small enhancements are always appreciated.

## License

Code is released under the [MIT](./LICENSE) license.
