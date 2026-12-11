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
