import type { Profile } from "../lib/types/profile.ts";

// profile used by the development server (yarn dev:app)
export default {
    name: "Folio Development",
    client: {
        type: "local",
        options: {
            // use a different database than lite, so both versions do not share documents
            dbName: "folio-development",
            storeName: "folio-store",
        },
    },
    modules: [
        {
            type: "landing",
            path: "/",
        },
        {
            type: "board",
            path: "/board",
        },
    ],
} as Profile;
