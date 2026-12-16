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

### Modules

The application is split into **modules**. Each module is a separate page with its own HTML file and webpack entry:

| Module | File | Status |
|--------|--------|--------|
| `home` | `components/modules/home.tsx` | available (start page of Folio Lite: one card for each kind of document, and the latest changes of `CHANGELOG.md`) |
| `board` | `components/modules/board.tsx` | available |
| `files` | `components/modules/files.tsx` | available (list of documents) |
| `library` | `components/modules/library.tsx` | placeholder |
| `settings` | `components/modules/settings.tsx` | placeholder |
| `landing` | `components/modules/landing.tsx` | available (public page, light design) |
| `presentations`, `draw`, `designer` | — | future |

- The app has a **single webpack entry** (`app.tsx`). It mounts the shared providers (toaster, router, session, storage) and renders the module of the current url.
- Each module is a single file `components/modules/<type>.tsx`. Modules are declared in `components/modules/index.ts`: each one is loaded with `lazy()` in its own chunk.
- Each module declares what it needs by wrapping its content: `<Dashboard>` (`components/dashboard.tsx`, layout of the `files`, `library` and `settings` modules, with a sidebar whose links are defined in the profile; it also provides the surface for dialogs like `useConfirm` and `usePrompt`), `<MobileGuardian>` (`components/mobile-guardian.tsx`, displays a warning in small screens) or `<ConnectionGuardian>` (`components/connection.tsx`, connects the client before rendering the content, or displays the connection form). See the landing and the board. Note: the guardian only waits for the session: modules that read documents must also wait until `storage.ready` is true.
- The session and storage providers are mounted once in `app.tsx` for all modules, but the session starts `idle`: the client is only connected the first time that a `<ConnectionGuardian>` is rendered. So pages without it (the landing) never connect the client, and navigating between modules does not connect it again.
- The profile decides which modules are enabled and the URL of each one (`modules: [{ type, path, options }]`). `webpack.config.js` generates one HTML file per module (`path: "/"` → `index.html`, `path: "/board"` → `board.html`), all loading the same app, so every module can be opened directly.
- Routing (`contexts/router.tsx`) is based on the url of the browser: it uses the pathname to select the module and the hash for the state inside the module (for example `board#<documentId>`). `useLocation()` returns the hash, `usePathname()` the pathname and `useNavigate()` navigates to a url relative to the current one (`"#abc"`, `"./board#abc"`). Url changes are applied inside a React transition, so the current page stays visible while the chunk of the next module is loaded.
- Navigation between modules uses the `<Link to>` component of `contexts/router.tsx`: it renders a plain `<a>` and navigates without reloading the page (a plain `<a>` also works, but reloads the page). Links that only change the hash (`#id`) can be plain `<a>`. Use `getModuleUrl(type, hash)` from `lib/modules.ts` to build the urls: it returns the url of the first module of that type, or `null` if the module is not enabled in the profile, so the UI can hide the link.
- The same module type can be enabled more than once with different paths and options (for example, two `files` modules for "Recents" and "Drafts"). So modules read their options with the `useModule()` hook (`hooks/use-module.ts`), that returns the module of the profile rendered in the current page.

### Prerendering

The HTML file of each module is **prerendered at build time**, so it includes the real content of the page (important for the SEO of the landing), and React only hydrates it in the browser (`app.tsx` uses `hydrateRoot` when the root element is not empty).

- `webpack.config.js` exports two builds: `prerender` bundles `prerender.tsx` for Node in one single file (`.cache/prerender/prerender.cjs`), and `app` (the browser build) uses it to render each module into the `#root` element of `template.html`.
- Modules wrapped with `<ConnectionGuardian>` are prerendered in their loading state (the session is connected in the browser).
- When prerendering, `RouterProvider` receives the `location` to render instead of reading the url of the browser.
- Do not update state or context while the app is hydrating (for example, resetting a state in a `useEffect` on mount): React would discard the prerendered content and display the loading fallback.
- Code imported by the app **must not touch `window`, `document`, `localStorage`... at load time or during the render** of the prerendered tree: use them inside `useEffect` or event handlers. Other case, the build fails or React reports hydration errors.
- The HTML files are not minified: the minifier would remove the comments that React needs to hydrate.
- The `<title>` and the meta tags (description, open graph, canonical) of each HTML file are generated from the metadata of its module (`getModuleMetadata()` in `lib/modules.ts`, exported by `prerender.tsx` as `getMetadata`). `app.tsx` also updates `document.title` when navigating between modules.

### Profiles

`profiles/*.ts` export a `Profile` (see `lib/types/profile.ts`):

- `client`: storage client used to list / read / save documents (`local` → IndexedDB, `http` → Folio server). Clients live in `lib/clients/` and implement the `Client` interface of `lib/types/client.ts`.
- `modules`: list of enabled modules, with their `path` (unique), `options`, and the optional `title` and `description` of the page (the title is displayed as `<title> - <site.title>`).
- `config`: configuration of the ui, using flat keys like VS Code (`"sidebar.links": [{ path, name, icon }]`), read with `getConfig(key)` from `lib/config.ts`. The `site.*` keys (`site.title`, `site.description`, `site.url`, `site.image`) are the default metadata of all pages. The links of the sidebar of the dashboard are defined here, not by the modules. `webpack.config.js` checks that each link points to the path of a module.

Profiles are also imported by `webpack.config.js` with the native TypeScript support of Node (strip-only mode): they (and everything they import) must not use `enum` or other non-erasable syntax, and must not import code that touches `window` at load time.

### Other folders

- `components/`, `contexts/`, `hooks/`, `lib/`: core of the editor (canvas, elements, tools, actions...) and shared UI. `components/editor.tsx` exports the `Editor` component used by the board module.
- `contexts/session.tsx`: creates the client from the profile and manages the connection. `contexts/storage.tsx`: documents and preferences of the connected client.
- `components/ui/`: generic UI components (button, dropdown, dialog...).
- `components/site/`: components of the public pages (landing and home), that use their own design (Geist font, black and white with colored illustrations), different from the editor: `SitePage`, `Navbar` (logo with `center` and `right` slots), `Footer`, `Section`, `SectionHeading`, `IllustrationFrame` and `ButtonLink`. The palette of folio (the green of the brand and pastel colors, each one with a dark tone) is in `lib/palette.ts`, and the identity of each product (the kind of document opened by a module: `title`, `description`, `icon`, `iconBackground`, `iconForeground`) is in `PRODUCTS` (`lib/products.ts`), not in the profiles, so it is the same in all the installations. The links that open the app use `getAppUrl()` (`lib/modules.ts`): the home if it is enabled, or the files, or the board.
- `CHANGELOG.md` is displayed in the home (imported as text, markdown files use the `asset/source` loader of webpack) and parsed with `parseChangelog()` (`lib/changelog.ts`), that only supports the markdown used in the changelog (`## version (date) - title`, `###` sections, paragraphs, lists, bold, italic, code and links).
- `scripts/`: build helpers, and the mock of the server api used by the dev server (`scripts/__stubs/`, served by `scripts/webpack-server.js` in `/_api`).
- `_redirects`: redirects of Folio Lite in Cloudflare Pages, copied to `www/` only when building the `lite` profile. `.github/workflows/deploy.yml` deploys `www/` (Lite) to Cloudflare and the website (docs + landing) to GitHub Pages.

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

### Server

`studio.ts` is the Folio Studio server, in one single file with **zero dependencies** (only `node:*` modules), executed directly with `node studio.ts` (native TypeScript, strip-only mode: no enums or other non-erasable syntax). Tests in `__tests__/studio.test.ts`.

- Configuration: a JSON file (`--config` or `FOLIO_CONFIG`; schema in `schema/studio.schema.json`, keep it in sync with `DEFAULT_CONFIG`), env variables (`FOLIO_PORT`, `FOLIO_HOST`, `FOLIO_TOKEN`, `FOLIO_DATABASE`) or command line arguments, in that order of precedence (arguments win). Unknown fields or invalid values stop the server with an error.

- Authentication: one access token (`token` field, `--token` or `FOLIO_TOKEN`; a random one is generated and printed if not provided). There is no login: the token is sent in the `X-Folio-Token` header of every request (like the API mode of Jupyter Server). The server also accepts `Authorization: Bearer <token>` (for scripts), but the app does not use it: proxies like the web preview of Google Cloud Shell or Google IAP use the authorization header for their own authentication and reject the request. `GET /auth` only checks that the token is valid (used by the client to connect and to resume the session), and the storage API requires the token. `GET /status` is public (health check). The `http` client saves the token in `localStorage` to resume the session.
- Storage: `/storage` API (`GET /`, `POST /`, `GET|PATCH|DELETE /:id`), saved in a SQLite database using the built-in `node:sqlite` module (`database` field, `--database` or `FOLIO_DATABASE`, default `data/folio.db`; `:memory:` for an in-memory database), in a `documents` table with `id`, `value` and `metadata` (JSON text) columns. `PATCH` replaces the value (it always contains the full document), merges the metadata, and creates the document if it does not exist (like the local client).
- It does not serve the static files of the app: nginx serves `www/` and forwards `/_api/*` to the server (so the app uses `/_api/auth` and `/_api/storage`).
- Docker (`Dockerfile`, `docker/`): one image with nginx and the server, without `node_modules`. The build stage runs `yarn build:studio` (`yarn.lock` is not saved in the repository, so it must not be required by the image or the CI); the final image runs as the `node` user. `docker/entrypoint.sh` starts the server (always in `127.0.0.1:3000`, passed as arguments so the user can not change them) and nginx (port `8080`, `docker/nginx.conf`: `client_max_body_size 50m`, module pages with `try_files $uri $uri.html`, hashed js cached forever), and the container stops when one of them exits. The data volume is `/opt/folio/data` (database and optional `config.json`).
- The webpack dev server does not run `studio.ts`: it uses the mock of `scripts/__stubs/` (static responses, the access token is `12345`). Keep the mock in sync with the routes of the server.
