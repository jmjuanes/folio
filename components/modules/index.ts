import { lazy } from "react";
import type { ComponentType, LazyExoticComponent } from "react";
import type { ModuleType } from "../../lib/types/profile.ts";

// available modules of the app
// note: each module is loaded in a different chunk, so opening a module does not
// download the code of the other modules
export const modules: Partial<Record<ModuleType, LazyExoticComponent<ComponentType>>> = {
    home: lazy(() => {
        return import(/* webpackChunkName: "home" */ "./home.tsx").then(m => ({ default: m.HomeModule }));
    }),
    board: lazy(() => {
        return import(/* webpackChunkName: "board" */ "./board.tsx").then(m => ({ default: m.BoardModule }));
    }),
    files: lazy(() => {
        return import(/* webpackChunkName: "files" */ "./files.tsx").then(m => ({ default: m.FilesModule }));
    }),
    library: lazy(() => {
        return import(/* webpackChunkName: "library" */ "./library.tsx").then(m => ({ default: m.LibraryModule }));
    }),
    settings: lazy(() => {
        return import(/* webpackChunkName: "settings" */ "./settings.tsx").then(m => ({ default: m.SettingsModule }));
    }),
    landing: lazy(() => {
        return import(/* webpackChunkName: "landing" */ "./landing.tsx").then(m => ({ default: m.LandingModule }));
    }),
};
