// available modules of the application
export type ModuleType = "board" | "files" | "configuration" | "landing";

// module enabled in a profile
export type ProfileModule = {
    type: ModuleType;
    // url of the module: "/" generates "index.html", "/board" generates "board.html"
    path: string;
    // specific options of the module
    options?: Record<string, any>;
};

export type Profile = {
    name?: string;
    client: {
        type: "http" | "local";
        options?: Record<string, any>;
    };
    modules: ProfileModule[];
};
