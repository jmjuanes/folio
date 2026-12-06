import type { Profile } from "../lib/types/profile.ts";

// profile used by the development server (yarn dev)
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
            type: "files",
            path: "/files",
            options: {
                title: "Home",
            },
        },
        {
            type: "library",
            path: "/library",
        },
        {
            type: "settings",
            path: "/settings",
        },
        {
            type: "board",
            path: "/board",
        },
    ],
    config: {
        "sidebar.links": [
            { path: "/files", name: "Home", icon: "home" },
            { path: "/library", name: "Library", icon: "books" },
            { path: "/settings", name: "Settings", icon: "cog" },
        ],
    },
} as Profile;
