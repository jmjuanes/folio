// available modules of the application
export type ModuleType = "board" | "files" | "library" | "settings" | "landing";

// module enabled in a profile
export type ProfileModule = {
    type: ModuleType;
    // url of the module: "/" generates "index.html", "/board" generates "board.html"
    // note: the same type can be used in more than one module, with different paths and options
    path: string;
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
