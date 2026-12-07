import { Suspense, useEffect } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { FullscreenLoading } from "./components/loading.jsx";
import { NotFound } from "./components/not-found.tsx";
import { SessionProvider } from "./contexts/session.tsx";
import { StorageProvider } from "./contexts/storage.tsx";
import { ToasterProvider } from "./contexts/toaster.tsx";
import { RouterProvider, usePathname } from "./contexts/router.tsx";
import { getModuleFromPathname, getModuleMetadata } from "./lib/modules.ts";
import { modules } from "./components/modules/index.ts";
import type { JSX } from "react";

// @description render the module of the current page
const AppContent = (): JSX.Element => {
    const module = getModuleFromPathname(usePathname());
    const ModuleComponent = module ? modules[module.type] : null;

    // update the title of the page when navigating to another module
    // note: the html file of each module already includes its title, this is only needed
    // when the module is changed without reloading the page
    useEffect(() => {
        document.title = getModuleMetadata(module).title;
    }, [module]);

    if (!ModuleComponent) {
        return (
            <NotFound />
        );
    }
    return (
        <Suspense fallback={<FullscreenLoading />}>
            <ModuleComponent />
        </Suspense>
    );
};

export type AppProps = {
    // render the app in the given location, without using the url of the browser
    // (used to prerender the html of each module at build time)
    location?: string;
};

// @description main app component
// note: the session and the storage are shared by all modules, so navigating between them does
// not connect the client again. The session is connected only when a module needs it (see ConnectionGuardian)
export const App = (props: AppProps): JSX.Element => {
    return (
        <ToasterProvider>
            <RouterProvider location={props.location}>
                <SessionProvider>
                    <StorageProvider>
                        <AppContent />
                    </StorageProvider>
                </SessionProvider>
            </RouterProvider>
        </ToasterProvider>
    );
};

// mount the app in the browser
// note: this file is also imported at build time to prerender the html of each module
if (typeof document !== "undefined") {
    const root = document.getElementById("root") as HTMLDivElement;
    // the html of the page was prerendered at build time, so react only needs to attach to it
    if (root.hasChildNodes()) {
        hydrateRoot(root, <App />);
    }
    else {
        createRoot(root).render(<App />);
    }
}
