# Folio

Folio is a minimal digital whiteboard built with React and TypeScript. The same codebase produces two installations, selected at build time with a **profile**:

- **Folio Lite** (`profiles/lite.ts`): public version hosted at folio.josemi.xyz. Documents live in the IndexedDB of the browser.
- **Folio Studio** (`profiles/studio.ts`): self-hosted with Docker, with a small Node.js backend (`studio.ts`) that stores multiple documents.

## Rules

- **Never commit** (or push, or open PRs) unless explicitly asked. All changes are reviewed manually before committing.
- **Code, comments and documentation are always written in English.**
- **Keep the existing code style.** Prefer small and simple functions over abstractions. Read nearby code before writing new code.
- Ignore the legacy folder `ai/`: it is old code and it is excluded from the build and the typecheck. Do not import from it.

## Code style

- 4 spaces, double quotes, semicolons, trailing commas in multiline literals.
- Arrow functions with `export const`; React components return `JSX.Element` and receive a `props` object (`props.foo`, no destructuring in the signature).
- Imports always include the file extension (`./foo.tsx`, `../lib/bar.ts`). Use `import type` for types.
- Lowercase `//` comments explaining the intent; `// @description ...` before hooks and components.
- New code in TypeScript (`.ts` / `.tsx`). Some old files are still `.js` / `.jsx`.
- Styling uses [lowcss](https://github.com/jmjuanes/lowcss) utility classes (`className="flex items-center gap-2"`), no CSS files.
- Icons come from `mochicons/react`.

## Commands

```bash
yarn dev              # dev server (webpack) with the development profile, http://localhost:8080 (access token of the mock: 12345)
yarn dev:lite         # dev server with the lite profile
yarn dev:studio       # dev server with the studio profile (server api mocked in scripts/__stubs/)
yarn build:studio     # production build of Folio Studio into www/
yarn start:studio     # run the Folio Studio server (studio.ts)
yarn build:docker     # build the Docker image of Folio Studio (folio-studio)
yarn build:lite       # production build of Folio Lite into www/
yarn test             # jest tests (files in __tests__ folders)
yarn typecheck        # tsc --noEmit
```

Node.js 26 is used everywhere: the workflows (`node-version: 26` in `.github/workflows/test.yml` and `deploy.yml`) and the `Dockerfile` (`node:26-alpine`). Change them together, so the tests run with the same version that runs Folio Studio.

The profile is selected with the `FOLIO_PROFILE` env variable (default: `development`). It is exposed to the code through the `@profile` alias (webpack alias + tsconfig `paths`).

## Architecture

### App

The app has one single screen: the **board** (the editor of a document). Everything else lives around it (the sidebar, dialogs and menus).

- `app.tsx` is the single webpack entry: it mounts the providers (toaster, router, session, storage) and renders `<ConnectionGuardian>` (`components/connection.tsx`, connects the client before rendering the content, or displays the connection form with the fields requested by the client and the texts of the `ui.connection.*` keys) → the sidebar (if it is enabled) and `<Content>`, inside a `SurfaceProvider` that provides the dialogs (`useConfirm`, `usePrompt`) to the components outside the editor. Note: the guardian only waits for the session: code that reads documents must also wait until `storage.ready` is true.
- `Content` (`app.tsx`) decides which document is opened, and renders its `<Board>` (`components/board.tsx`, the editor of one document). It opens the document of the current location. Without a location, it opens the last edited document, or creates a new one if there are no documents (`openLastEditedDocument()` of `hooks/use-app.ts`, that also has the actions to create, import, rename, duplicate, download and delete documents).
- The sidebar (`components/sidebar.tsx`, enabled with `ui.sidebar.enabled`) lists the documents grouped by the date of the last edition, with the actions to create, import (always as a new document), rename, duplicate, download and delete them, and the disconnect button (only when the client needs credentials). It can be collapsed to a column of icons. Note: the settings of the app (quotas, export all the content, language...) will be a dialog opened from the sidebar in the future; they are different from the preferences (configuration of the editor, in the menu of the board). The canvas observes its own size, so the board is resized when the sidebar changes.
- Quotas: `quotas.maxDocuments` (`null` by default) limits the number of documents (Folio Lite: 1). It is only a limit of the ui (`canCreateDocument` of `useApp()`): when it is reached, creating, importing and duplicating documents in the sidebar is disabled ("Open..." in the menu of the board still replaces the content of the current board), and deleting the opened document opens the last edited one (or creates a new one if there are no more documents).
- Routing (`contexts/router.tsx`) is very simple: the location is only the id of the opened document. `useLocation()` returns it and `useNavigate()` changes it (`navigate(id)`). The mode is selected with `routing.mode` in the config: `hash` saves it in the hash of the url (`#<documentId>`, used by Folio Studio), and `memory` keeps it in memory, so the user can not change the opened document from the url (used by Folio Lite, that only has one board).
- The welcome dialog (`components/welcome.tsx`) is displayed by the app over the board every time the app is opened when `ui.welcome.enabled` is true, with one single "Start drawing" button that closes it. Its texts and features are configured with the `ui.welcome.*` keys. The board does not know anything about it.
- There is one single HTML file (`index.html`, from `template.html`). The editor is not optimized for small screens: the template hides the app and displays a warning instead (only with CSS). Its `<title>` and meta tags (description, open graph, canonical) are generated by `webpack.config.js` from the `site.*` keys of the config.

### Profiles

`profiles/*.ts` export a `Profile` (see `lib/types/profile.ts`):

- `client`: storage client used to list / read / save documents (`local` → IndexedDB, `http` → Folio server). Clients live in `lib/clients/` and implement the `Client` interface of `lib/types/client.ts`.
- `config`: configuration of the app, using flat keys like VS Code (`routing.mode`, `ui.welcome.enabled`, `site.title`...). The default value of each key is in `DEFAULT_CONFIG` (`lib/config.ts`) and the types in `Config` (`lib/types/profile.ts`): profiles only include the keys that change. Read them with `getConfig(key)`.

Profiles are also imported by `webpack.config.js` with the native TypeScript support of Node (strip-only mode): they (and everything they import) must not use `enum` or other non-erasable syntax, and must not import code that touches `window` at load time.

### Other folders

- `components/`, `contexts/`, `hooks/`, `lib/`: core of the editor (canvas, elements, tools, actions...) and shared UI. `components/editor.tsx` exports the `Editor` component used by the board.
- `contexts/session.tsx`: creates the client from the profile and manages the connection. `contexts/storage.tsx`: documents and preferences of the connected client.
- `components/ui/`: generic UI components (button, dropdown, dialog...).
- `scripts/`: build helpers, and the mock of the server api used by the dev server (`scripts/__stubs/`, served by `scripts/webpack-server.js` in `/_api`).
- `_redirects`: redirects of Folio Lite in Cloudflare Pages, copied to `www/` only when building the `lite` profile. `.github/workflows/deploy.yml` deploys `www/` (Lite) to Cloudflare. The marketing page of Folio lives in another repository (josemi.xyz/folio), and GitHub Pages is not used.
- `docs/`: user documentation, plain markdown files (there is no documentation site; `/docs` of Folio Lite redirects to the folder in GitHub).

### Document format

All document types (boards now, presentations later) share the same format, defined in `lib/document.ts` (`FolioDocument`, version `VERSION` in `constants.ts`): `{ version, pages, elements, assets, background }`.

- The saved format is minimal and can be written by hand (or by an AI): ids, pages, the page of the elements and most fields are optional. `normalizeDocument()` converts a saved document to the state of the editor (fills default values, measures texts without size, assigns the order from the position in the list), and `serializeDocument()` converts the state back (removes ui state like `selected`, neutral values like `rotation: 0`, and sorts the elements by page and order). `editor.toJSON()` and `getEditorStateFromInitialData()` use them.
- Position of the elements: `x1,y1` is the top-left corner and `x2,y2` the bottom-right corner of the box **without rotation** (`normalizeDocument()` fixes inverted boxes; arrows are the exception: `x1,y1` is the start point and `x2,y2` the end point). `rotation` is an angle in degrees (clockwise, `0`-`360`) applied around the center of the box. The geometry of the boxes lives in `lib/box.ts`: `getBoxCorners()` (corners with the rotation), `resizeBox()` (change the size keeping an anchor point fixed on the screen) and `resizeBoxFromHandler()` (used by the resize tool). Rotating an element only changes `rotation`.
- Texts (like other whiteboards): the size of the texts (`textWidth`, `textHeight`) is never saved, it is measured when the document is opened (the editor loads the fonts first, `loadFonts()` in `lib/fonts.ts`). A text element only needs `x1,y1`: without `x2` the width grows with the content (`autoWidth` in the editor, texts are not wrapped and they grow following `textAlign`), and with `x2` the width is fixed and the text is wrapped. The height (`y2`) is always calculated from the content, so it is not saved. Like other whiteboards, clicking with the text tool creates a text with an automatic width and dragging creates a text with a fixed width; resizing a text from a corner scales the font size, resizing it from the left or right edge fixes the width, and double clicking the left or right edge handler makes the width automatic again (`onHandlerDoubleClick` in the element config). `updateTextElementSize()` (`lib/elements.ts`) measures a text element and updates its box.
- The order of the elements is their position in the list, also in the editor (`editor.elements`): there is no `order` field. Reordering changes are saved in the history as `CHANGES.ORDER` entries (ids of the page before and after), and an entry can contain several changes (for example, removing elements restores their position with an order change).
- Arrows: `x1,y1` is the start and `x2,y2` the end; curved arrows save `bend` (distance from the middle of the line to the middle of the curve, positive to the right of the direction of the arrow). The ends of an arrow can be bound to other elements (`startElement`, `endElement`, ids of elements of the same page; not arrows or drawings): a bound end points to the center of the element and ends at its outline (connectors end in the middle of a side). The position of the bound ends is derived data: `updateArrowBindings()` (`lib/arrows.ts`) recalculates it before each render (`editor.update()` in `contexts/editor.tsx`), when the document is opened and when it is saved, so the code that moves elements does not need to update the arrows and it is not saved in the history (only binding or unbinding an end is). The ends are bound when they are dropped over an element (creating the arrow or moving its handlers; the alt key disables it), and moving an arrow without its bound elements unbinds it. A hand-written document only needs the bindings: the position of the bound ends is calculated.
- Groups: an element can belong to one group (`group` field, a random id; groups can not be nested and they are defined by page). The elements of a group are always consecutive in the list and a group has at least two elements: `normalizeDocument()` fixes groups written by hand, and the editor keeps both rules when grouping, ungrouping (always the full group), removing and importing elements. Double clicking a grouped element enters the group (`editor.enterGroup()`, `page.activeGroup`), so its elements can be selected individually; `editor.exitGroup()` leaves it. Use `editor.getGroupElements(element)` to get the elements that are selected together with an element.
- The name, the dates and other metadata of the document live in the metadata of the storage, not in the document. `.folio` files include the `title` next to the document (`lib/json.ts`).
- Editor settings (`editor.grid`, `editor.snapToElements`, `editor.objectDimensions`) are not part of the document: they are user preferences. Preferences are defined in `lib/preferences.ts`: `DEFAULT_PREFERENCES` has the default value of each key (flat keys like VS Code, the same keys saved in the storage) and the types come from it (`Preferences`, `PreferenceKey`, `UserPreferences` for the saved ones), so they are always accessed with literal keys (`preferences["editor.grid"]`). Components read them with `usePreferences()` and change them with `useUpdatePreferences()` (`contexts/preferences.tsx`); the tools read `editor.preferences` (the default preferences until the editor context sets them).
- Documents saved with older versions are migrated with `migrate()` (`lib/migrate.ts`) when they are opened or imported. Add a new case there when the format changes.
- JSON schemas of the saved format live in `schema/`: `document.schema.json` (the full document) references `element.schema.json` and `asset.schema.json`, that are kept as separate files because the AI service only needs the schema of the elements. Update them when the format changes: `__tests__/schema.test.ts` checks that they use the same element types, enum values and version than the code, and that the documents saved by the editor only use their fields.

### Mermaid

`lib/mermaid/` converts the code of a mermaid diagram to elements of a document (`convertMermaid()`), without the official library of mermaid. `getElementsFromMermaid()` also prepares them to be imported in the editor (used by the dialog of `components/mermaid.tsx`).

- Only `flowchart` (or `graph`) and `sequenceDiagram` are supported. Other diagrams and invalid code throw a `MermaidError`, with a message that is displayed to the user (it includes the line of the error).
- Flowcharts: `flowchart-parser.ts` parses the code and `flowchart.ts` places the nodes with `@dagrejs/dagre`. The arrows are bound to the nodes, and they are straight except when they cross a node or there are more arrows between the same nodes. Shapes that do not exist in Folio are converted to the most similar one, and only hex colors of `style` and `classDef` are used. `linkStyle`, `click` and the direction of the subgraphs are ignored.
- Sequence diagrams (`sequence.ts`) are placed in columns and rows, without dagre. Activations are ignored.
- The size of the texts is measured in the DOM, so it only works in the browser.

### Server

`studio.ts` is the Folio Studio server, in one single file with **zero dependencies** (only `node:*` modules), executed directly with `node studio.ts` (native TypeScript, strip-only mode: no enums or other non-erasable syntax). Tests in `__tests__/studio.test.ts`.

- Configuration: a JSON file (`--config` or `FOLIO_CONFIG`; schema in `schema/studio.schema.json`, keep it in sync with `DEFAULT_CONFIG`), env variables (`FOLIO_PORT`, `FOLIO_HOST`, `FOLIO_TOKEN`, `FOLIO_DATABASE`) or command line arguments, in that order of precedence (arguments win). Unknown fields or invalid values stop the server with an error.

- Authentication: one access token (`token` field, `--token` or `FOLIO_TOKEN`; a random one is generated and printed if not provided). There is no login: the token is sent in the `X-Folio-Token` header of every request (like the API mode of Jupyter Server). The server also accepts `Authorization: Bearer <token>` (for scripts), but the app does not use it: proxies like the web preview of Google Cloud Shell or Google IAP use the authorization header for their own authentication and reject the request. `GET /auth` only checks that the token is valid (used by the client to connect and to resume the session), and the storage API requires the token. `GET /status` is public (health check). The `http` client saves the token in `localStorage` to resume the session, and only removes it when the server rejects it (401), not when the server can not be reached. Errors of the api client (`lib/api.ts`) include the http `status` (`0` when the server can not be reached) and a readable message, also for responses that are not JSON (for example, the html page of a proxy).
- Storage: `/storage` API (`GET /`, `POST /`, `GET|PATCH|DELETE /:id`), saved in a SQLite database using the built-in `node:sqlite` module (`database` field, `--database` or `FOLIO_DATABASE`, default `data/folio.db`; `:memory:` for an in-memory database), in a `documents` table with `id`, `value` and `metadata` (JSON text) columns. `PATCH` replaces the value (it always contains the full document), merges the metadata, and creates the document if it does not exist (like the local client).
- It does not serve the static files of the app: nginx serves `www/` and forwards `/_api/*` to the server (so the app uses `/_api/auth` and `/_api/storage`).
- Docker (`Dockerfile`, `docker/`): one image with nginx and the server, without `node_modules`. The build stage runs `yarn build:studio` (`yarn.lock` is not saved in the repository, so it must not be required by the image or the CI); the final image runs as the `node` user. `docker/entrypoint.sh` starts the server (always in `127.0.0.1:3000`, passed as arguments so the user can not change them) and nginx (port `8080`, `docker/nginx.conf`: `client_max_body_size 50m`, hashed js cached forever), and the container stops when one of them exits. The data volume is `/opt/folio/data` (database and optional `config.json`).
- The webpack dev server does not run `studio.ts`: it uses the mock of `scripts/__stubs/` (static responses, the access token is `12345`). Keep the mock in sync with the routes of the server.
