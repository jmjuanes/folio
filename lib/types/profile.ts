import type { RouterMode } from "../../contexts/router.tsx";

// feature displayed in the welcome dialog
export type WelcomeFeature = {
    // name of the icon (from mochicons)
    icon: string;
    title: string;
    description: string;
};

// configuration of the app, using flat keys like VS Code (for example "routing.mode")
// note: the default values are defined in lib/config.ts
export type Config = {
    // routing mode: "hash" saves the opened document in the url, "memory" does not allow
    // to change the opened document from the url
    "routing.mode": RouterMode;
    // display a welcome dialog when the app is opened
    "ui.welcome.enabled": boolean;
    "ui.welcome.title": string;
    "ui.welcome.description": string;
    "ui.welcome.features": WelcomeFeature[];
    // display the sidebar with the list of documents and the actions to manage them
    "ui.sidebar.enabled": boolean;
    // texts of the connection form, displayed when the client requests credentials (for example, the
    // access token of folio studio);
    "ui.connection.title": string;
    "ui.connection.description": string;
    // maximum number of documents that the user can have (null: no limit)
    // note: it is only a limit of the ui, the storage does not check it
    "quotas.maxDocuments": number | null;
    // metadata of the site, used in the <title> and meta tags of the page
    "site.title": string;
    "site.description"?: string;
    // public url of the site (for example "https://folio.josemi.xyz"), used in the open graph tags
    "site.url"?: string;
    // image displayed when sharing a link of the site, relative to "site.url"
    "site.image"?: string;
};

export type ConfigKey = keyof Config;

export type Profile = {
    name?: string;
    client: {
        type: "http" | "local";
        options?: Record<string, any>;
    };
    // only the keys that change the default configuration
    config?: Partial<Config>;
};
