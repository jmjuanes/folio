// available modules of the application
export type ModuleType = "home" | "board" | "files" | "library" | "settings" | "landing";

// module enabled in a profile
export type ProfileModule = {
    type: ModuleType;
    // url of the module: "/" generates "index.html", "/board" generates "board.html"
    // note: the same type can be used in more than one module, with different paths and options
    path: string;
    // title and description of the page of the module (used in the <title> and meta tags)
    // note: the title is displayed as "<title> - <site.title>", and the description
    // replaces the "site.description" of the config
    title?: string;
    description?: string;
    // specific options of the module
    options?: Record<string, any>;
};

// link displayed in the sidebar of the dashboard
export type SidebarLink = {
    // path of the module to open, as defined in the modules of the profile
    path: string;
    name: string;
    // name of the icon (from mochicons)
    icon?: string;
};

// configuration of the ui, using flat keys (for example "sidebar.links")
export type ProfileConfig = {
    "sidebar.links"?: SidebarLink[];
    // metadata of the site, used in the <title> and meta tags of all pages
    "site.title"?: string;
    "site.description"?: string;
    // public url of the site (for example "https://folio.josemi.xyz"), used in the open graph tags
    "site.url"?: string;
    // image displayed when sharing a link of the site, relative to "site.url"
    "site.image"?: string;
};

export type Profile = {
    name?: string;
    client: {
        type: "http" | "local";
        options?: Record<string, any>;
    };
    modules: ProfileModule[];
    config?: ProfileConfig;
};
