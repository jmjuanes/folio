import type { Profile } from "../lib/types/profile.ts";

// profile used by the development server (yarn dev)
export default {
    name: "Folio Development",
    // documents are served by the mock of the folio server included in the dev server (see scripts/__stubs/)
    client: {
        type: "http",
        options: {
            host: "/_api",
        },
    },
    config: {
        "routing.mode": "hash",
        "ui.sidebar.enabled": true,
        "ui.connection.description": "Enter the access token of your Folio Studio server to continue.",
        "site.title": "Folio",
        "site.description": "Sketch ideas, wireframe interfaces and map out flows on an infinite canvas. Free, open source and private: no sign-up, no install.",
    },
} as Profile;
