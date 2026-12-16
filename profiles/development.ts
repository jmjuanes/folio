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
            title: "The minimal digital whiteboard",
        },
        {
            type: "home",
            path: "/app",
            title: "Home",
        },
        {
            type: "files",
            path: "/dashboard",
            title: "Home",
            options: {
                title: "Home",
            },
        },
        {
            type: "library",
            path: "/library",
            title: "Library",
        },
        {
            type: "settings",
            path: "/settings",
            title: "Settings",
        },
        {
            type: "board",
            path: "/board",
            title: "Board",
        },
    ],
    config: {
        "site.title": "Folio",
        "site.description": "Sketch ideas, wireframe interfaces and map out flows on an infinite canvas. Free, open source and private: no sign-up, no install.",
        "sidebar.links": [
            { path: "/dashboard", name: "Home", icon: "home" },
            { path: "/library", name: "Library", icon: "books" },
            { path: "/settings", name: "Settings", icon: "cog" },
        ],
    },
} as Profile;
