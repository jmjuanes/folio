import { Link } from "../contexts/router.tsx";
import { getModuleUrl } from "../lib/modules.ts";
import type { JSX, PropsWithChildren } from "react";

// @description navbar of the app
export const Navbar = (): JSX.Element => {
    // link to open the app: the files module if it is enabled, or the board
    const appUrl = getModuleUrl("files") || getModuleUrl("board");
    return (
        <div className="w-full flex items-center justify-between px-6 py-4 shrink-0">
            <Link to="./" className="font-bold text-2xl leading-none select-none text-gray-950">
                <span>folio.</span>
            </Link>
            {appUrl && (
                <Link to={appUrl} className="text-sm font-medium text-gray-700 hover:text-gray-950">
                    <span>Open app</span>
                </Link>
            )}
        </div>
    );
};

// @description layout of the pages with the navbar of the app
// usage: wrap the content of the module that needs it, for example <Layout>...</Layout>
export const Layout = (props: PropsWithChildren): JSX.Element => {
    return (
        <div className="w-full minh-screen flex flex-col text-gray-800">
            <Navbar />
            <div className="relative w-full">
                {props.children}
            </div>
        </div>
    );
};
