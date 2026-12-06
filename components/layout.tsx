import { Link } from "../contexts/router.tsx";
import { getModuleUrl } from "../lib/modules.ts";
import type { JSX, PropsWithChildren } from "react";
import type { ModuleType } from "../lib/types/profile.ts";

// modules that are displayed in the navbar, if they are enabled in the profile
const NAVBAR_LINKS: { type: ModuleType; text: string; }[] = [
    { type: "files", text: "Files" },
    { type: "configuration", text: "Configuration" },
];

// @description navbar of the app
export const Navbar = (): JSX.Element => {
    return (
        <div className="w-full flex items-center justify-between px-6 py-4 shrink-0">
            <Link to="./" className="font-bold text-2xl leading-none select-none text-gray-950">
                <span>folio.</span>
            </Link>
            <div className="flex items-center gap-4">
                {NAVBAR_LINKS.filter(link => !!getModuleUrl(link.type)).map(link => (
                    <Link key={link.type} to={getModuleUrl(link.type) as string} className="text-sm font-medium text-gray-700 hover:text-gray-950">
                        <span>{link.text}</span>
                    </Link>
                ))}
            </div>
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
