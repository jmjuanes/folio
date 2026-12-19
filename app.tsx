import { createRoot } from "react-dom/client";
import { BoardDocument } from "./components/board.tsx";
import { ConnectionGuardian } from "./components/connection.tsx";
import { SessionProvider } from "./contexts/session.tsx";
import { StorageProvider } from "./contexts/storage.tsx";
import { ToasterProvider } from "./contexts/toaster.tsx";
import { RouterProvider } from "./contexts/router.tsx";
import { getConfig } from "./lib/config.ts";
import type { JSX } from "react";

// @description main app component: the board, that uses the full screen
// note: the app is hidden in small screens, where a warning is displayed instead (see template.html)
export const App = (): JSX.Element => {
    return (
        <ToasterProvider>
            <RouterProvider mode={getConfig("routing.mode")}>
                <SessionProvider>
                    <StorageProvider>
                        <div className="fixed top-0 left-0 h-full w-full text-gray-800">
                            <ConnectionGuardian>
                                <BoardDocument />
                            </ConnectionGuardian>
                        </div>
                    </StorageProvider>
                </SessionProvider>
            </RouterProvider>
        </ToasterProvider>
    );
};

createRoot(document.getElementById("root") as HTMLDivElement).render(<App />);
