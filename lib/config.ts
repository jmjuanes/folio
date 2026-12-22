import profile from "@profile";
import type { Config, ConfigKey } from "./types/profile.ts";

// default configuration of the app
export const DEFAULT_CONFIG: Config = {
    "routing.mode": "hash",
    "ui.welcome.enabled": false,
    "ui.welcome.title": "Welcome to Folio",
    "ui.welcome.description": "A minimal digital whiteboard to sketch ideas, wireframe interfaces and map out flows.",
    "ui.welcome.features": [],
    "ui.sidebar.enabled": false,
    "ui.connection.title": "folio.",
    "ui.connection.description": "",
    "quotas.maxDocuments": null,
    "site.title": "Folio",
};

// get the value of the given key of the configuration, using the default value if the
// profile does not change it
export const getConfig = <K extends ConfigKey>(key: K): Config[K] => {
    return (profile.config?.[key] ?? DEFAULT_CONFIG[key]) as Config[K];
};
