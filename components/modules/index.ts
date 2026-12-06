import { lazy } from "react";
import type { ComponentType, LazyExoticComponent } from "react";
import type { ModuleType } from "../../lib/types/profile.ts";

export type ModuleDefinition = {
    // main component of the module, loaded only when the module is opened
    component: LazyExoticComponent<ComponentType>;
    // the module needs to read or save documents of the client of the profile
    storage?: boolean;
};

// available modules of the app
// note: each module is loaded in a different chunk, so opening a module does not
// download the code of the other modules
export const modules: Partial<Record<ModuleType, ModuleDefinition>> = {
    board: {
        component: lazy(() => {
            return import(/* webpackChunkName: "board" */ "./board.tsx").then(m => ({ default: m.BoardModule }));
        }),
        storage: true,
    },
    landing: {
        component: lazy(() => {
            return import(/* webpackChunkName: "landing" */ "./landing.tsx").then(m => ({ default: m.LandingModule }));
        }),
        storage: false,
    },
};
