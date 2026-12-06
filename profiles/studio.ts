import type { Profile } from "../lib/types/profile.ts";

// profile for the version served by the Folio server (see server/index.ts)
export default {
    name: "Folio",
    client: {
        type: "http",
        options: {
            host: "/_storage",
        },
    },
    modules: [
        {
            type: "files",
            path: "/",
        },
        {
            type: "board",
            path: "/board",
        },
    ],
    config: {
        "sidebar.links": [
            { path: "/", name: "Files", icon: "files" },
        ],
    },
} as Profile;
