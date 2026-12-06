import { Fragment, Suspense } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { Loading } from "./components/loading.jsx";
import { Connection } from "./components/connection.tsx";
import { NotFound } from "./components/not-found.tsx";
import { SessionProvider, useSession } from "./contexts/session.tsx";
import { StorageProvider, useStorage } from "./contexts/storage.tsx";
import { ToasterProvider } from "./contexts/toaster.tsx";
import { RouterProvider, usePathname } from "./contexts/router.tsx";
import { getModuleFromPathname } from "./lib/modules.ts";
import { modules } from "./components/modules/index.ts";
import type { JSX, PropsWithChildren } from "react";

// loading state displayed in the full screen, while the module or the storage are loading
const FullscreenLoading = (): JSX.Element => {
    return (
        <Loading className="fixed top-0 left-0 w-full h-full" />
    );
};

// @description wait until the session is connected and the storage is ready
const StorageGate = (props: PropsWithChildren): JSX.Element => {
    const session = useSession();
    const storage = useStorage();

    // the client requests some credentials to connect, or it could not be connected
    if (session.status !== "connected") {
        return (
            <Connection />
        );
    }

    // wait until the documents of the storage are loaded
    if (!storage.ready) {
        return (
            <FullscreenLoading />
        );
    }

    return (
        <Fragment>
            {props.children}
        </Fragment>
    );
};

// @description render the module of the current page
// note: modules that need the storage share the same session and storage providers, so
// navigating between them does not connect the client again
const AppContent = (): JSX.Element => {
    const module = getModuleFromPathname(usePathname());
    const definition = module ? modules[module.type] : null;
    if (!definition) {
        return (
            <NotFound />
        );
    }
    const ModuleComponent = definition.component;
    const content = (
        <Suspense fallback={<FullscreenLoading />}>
            <ModuleComponent />
        </Suspense>
    );
    // modules that do not need the storage are rendered directly
    if (!definition.storage) {
        return content;
    }
    return (
        <SessionProvider>
            <StorageProvider>
                <StorageGate>
                    {content}
                </StorageGate>
            </StorageProvider>
        </SessionProvider>
    );
};

export type AppProps = {
    // render the app in the given location, without using the url of the browser
    // (used to prerender the html of each module at build time)
    location?: string;
};

// @description main app component
export const App = (props: AppProps): JSX.Element => {
    return (
        <ToasterProvider>
            <RouterProvider location={props.location}>
                <AppContent />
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
