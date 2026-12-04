# Folio

Folio is a minimal digital whiteboard built with React and TypeScript. The same codebase produces two installations, selected at build time with a **profile**:

- **Folio Lite** (`profiles/lite.ts`): public version hosted at folio.josemi.xyz. Documents live in the IndexedDB of the browser.
- **Folio Studio** (`profiles/server.ts`): self-hosted with Docker, with a small Node.js backend that stores multiple documents.

## Rules

- **Never commit** (or push, or open PRs) unless explicitly asked. All changes are reviewed manually before committing.
- **Code, comments and documentation are always written in English.**
- **Keep the existing code style.** Prefer small and simple functions over abstractions. Read nearby code before writing new code.
- Ignore the legacy folders `apps/`, `workers/` and `ai/`: they are old code and are excluded from the build and the typecheck. Do not import from them.
- Do not touch `Dockerfile`, `docker/` or the server side unless asked: Studio deployment will be reworked separately.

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
yarn dev:app          # dev server (webpack) with the development profile, http://localhost:8080
yarn build:lite       # production build of Folio Lite into www/
yarn test             # jest tests (files in __tests__ folders)
yarn typecheck        # tsc --noEmit
```

The profile is selected with the `FOLIO_PROFILE` env variable (default: `development`). It is exposed to the code through the `@profile` alias (webpack alias + tsconfig `paths`).

## Architecture

### Modules

The application is split into **modules**. Each module is a separate page with its own HTML file and webpack entry:

| Module | Folder | Status |
|--------|--------|--------|
| `board` | `modules/board/` | available |
| `files` | `modules/files/` | planned |
| `configuration` | `modules/configuration/` | planned |
| `landing` | `modules/landing/` | planned (pure static HTML, for SEO) |
| `presentations`, `draw`, `library`, `designer` | — | future |

- Each module has an entry `modules/<type>/index.tsx` that calls `bootstrap()` from `modules/bootstrap.tsx`, which mounts the shared providers (toaster, session, storage, hash router).
- The profile decides which modules are built and the URL of each one (`modules: [{ type, path, options }]`). `webpack.config.js` reads the profile and generates one entry + one HTML file per module: `path: "/"` → `index.html`, `path: "/board"` → `board.html`. Modules not listed in the profile are not built.
- Inside a module, the state lives in the URL hash (for example `board#<documentId>`), using the router in `contexts/router.tsx`.
- Navigation between modules uses plain links. Use `getModuleUrl(type, hash)` from `lib/modules.ts`: it returns `null` if the module is not enabled in the profile, so the UI can hide the link. Module options are read with `getModuleOptions(type)`.

### Profiles

`profiles/*.ts` export a `Profile` (see `lib/types/profile.ts`):

- `client`: storage client used to list / read / save documents (`local` → IndexedDB, `http` → Folio server). Clients live in `lib/clients/` and implement the `Client` interface of `lib/types/client.ts`.
- `modules`: list of enabled modules, with their path and options.

Profiles are also imported by `webpack.config.js` with the native TypeScript support of Node (strip-only mode): they (and everything they import) must not use `enum` or other non-erasable syntax, and must not import code that touches `window` at load time.

### Other folders

- `components/`, `contexts/`, `hooks/`, `lib/`: core of the editor (canvas, elements, tools, actions...) and shared UI. `components/editor.tsx` exports the `Editor` component used by the board module.
- `contexts/session.tsx`: creates the client from the profile and manages the connection. `contexts/storage.tsx`: documents and preferences of the connected client.
- `components/ui/`: generic UI components (button, dropdown, dialog...).
- `scripts/`: build helpers, and the dev server stubs (`scripts/__stubs/`).
