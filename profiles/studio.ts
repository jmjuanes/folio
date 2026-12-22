import type { Profile } from "../lib/types/profile.ts";

// profile for the version served by the Folio server (see studio.ts)
export default {
    name: "Folio",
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
    },
} as Profile;
