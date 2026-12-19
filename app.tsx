import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Board } from "./components/board.tsx";
import { ConnectionGuardian } from "./components/connection.tsx";
import { Loading } from "./components/loading.jsx";
import { Sidebar } from "./components/sidebar.tsx";
import { Welcome } from "./components/welcome.tsx";
import { SessionProvider } from "./contexts/session.tsx";
import { StorageProvider, useStorage } from "./contexts/storage.tsx";
import { ToasterProvider } from "./contexts/toaster.tsx";
import { RouterProvider, useLocation } from "./contexts/router.tsx";
import { SurfaceProvider, SurfaceOutlet } from "./contexts/surface.tsx";
import { useApp } from "./hooks/use-app.ts";
import { getConfig } from "./lib/config.ts";
import type { JSX } from "react";

// @description content of the app: the board of the document of the current location
// without a location, it opens the last edited document (or a new one if there are no documents)
const Content = (): JSX.Element => {
    const id = useLocation();
    const storage = useStorage();
    const app = useApp();

    useEffect(() => {
        // note: documents are not available until the storage is ready
        if (storage.ready && !id) {
            app.openLastEditedDocument();
        }
    }, [storage.ready, id]);

    // wait until the documents of the storage are loaded, and we are redirected
    // to the last edited document
    if (!storage.ready || !id) {
        return (
            <Loading className="w-full h-full" />
        );
    }

    return (
        <Board key={id} id={id} />
    );
};

// @description main app component: the sidebar (if it is enabled in the config) and the board,
// that use the full screen
// note: the surface provides the dialogs (for example, useConfirm or usePrompt) to the sidebar
// note: the app is hidden in small screens, where a warning is displayed instead (see template.html)
export const App = (): JSX.Element => {
    // note: the welcome is displayed every time that the app is opened
    const [welcome, setWelcome] = useState<boolean>(() => getConfig("ui.welcome.enabled"));
    return (
        <ToasterProvider>
            <RouterProvider mode={getConfig("routing.mode")}>
                <SessionProvider>
                    <StorageProvider>
                        <div className="fixed top-0 left-0 h-full w-full text-gray-800">
                            <ConnectionGuardian>
                                <SurfaceProvider>
                                    <div className="flex w-full h-full">
                                        {getConfig("ui.sidebar.enabled") && (
                                            <Sidebar />
                                        )}
                                        <div className="relative grow-1 h-full min-w-0">
                                            <Content />
                                        </div>
                                    </div>
                                    <SurfaceOutlet />
                                    {welcome && (
                                        <Welcome onClose={() => setWelcome(false)} />
                                    )}
                                </SurfaceProvider>
                            </ConnectionGuardian>
                        </div>
                    </StorageProvider>
                </SessionProvider>
            </RouterProvider>
        </ToasterProvider>
    );
};

createRoot(document.getElementById("root") as HTMLDivElement).render(<App />);
