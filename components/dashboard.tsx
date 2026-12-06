import classNames from "classnames";
import { FilesIcon, BooksIcon, CogIcon } from "mochicons/react";
import { Link, usePathname } from "../contexts/router.tsx";
import { SurfaceProvider, SurfaceOutlet } from "../contexts/surface.tsx";
import { getModule, getModuleFromPathname, getModuleUrl } from "../lib/modules.ts";
import type { JSX, PropsWithChildren } from "react";
import type { ModuleType } from "../lib/types/profile.ts";

// modules displayed in the sidebar of the dashboard, if they are enabled in the profile
// note: the name of each module can be changed in the profile with the 'displayName' field
const DASHBOARD_MODULES: { type: ModuleType; icon: JSX.Element; displayName: string; }[] = [
    { type: "files", icon: <FilesIcon />, displayName: "Files" },
    { type: "library", icon: <BooksIcon />, displayName: "Library" },
    { type: "settings", icon: <CogIcon />, displayName: "Settings" },
];

// get the name of the given module, displayed in the sidebar and in the title of the dashboard
export const getDashboardModuleName = (type: ModuleType): string => {
    const defaultName = DASHBOARD_MODULES.find(item => item.type === type)?.displayName || "";
    return getModule(type)?.displayName || defaultName;
};

type SidebarLinkProps = {
    to: string;
    icon: JSX.Element;
    text: string;
    active: boolean;
};

// @description link to a module in the sidebar of the dashboard
const SidebarLink = (props: SidebarLinkProps): JSX.Element => {
    const linkClass = classNames({
        "flex items-center gap-2 h-8 px-2 rounded-md text-sm font-medium": true,
        "bg-gray-200 text-gray-950": props.active,
        "text-gray-700 hover:bg-gray-200 hover:text-gray-950": !props.active,
    });
    return (
        <Link to={props.to} className={linkClass}>
            <div className="flex items-center text-lg">
                {props.icon}
            </div>
            <div className="truncate">{props.text}</div>
        </Link>
    );
};

// @description sidebar of the dashboard, with the links to the enabled modules
export const DashboardSidebar = (): JSX.Element => {
    const currentModule = getModuleFromPathname(usePathname());
    return (
        <div className="w-64 h-full shrink-0 flex flex-col gap-1 p-3 border-r-1 border-gray-200 bg-gray-50">
            <div className="px-2 py-3 mb-2 font-bold text-2xl leading-none select-none text-gray-950">
                <span>folio.</span>
            </div>
            {DASHBOARD_MODULES.filter(item => !!getModuleUrl(item.type)).map(item => (
                <SidebarLink
                    key={item.type}
                    to={getModuleUrl(item.type) as string}
                    icon={item.icon}
                    text={getDashboardModuleName(item.type)}
                    active={currentModule?.type === item.type}
                />
            ))}
        </div>
    );
};

// @description layout of the dashboard modules (files, library, settings), with the sidebar
// usage: wrap the content of the module, for example <Dashboard>...</Dashboard>
// note: it also provides the surface to display dialogs (for example, with useConfirm or usePrompt)
export const Dashboard = (props: PropsWithChildren): JSX.Element => {
    return (
        <SurfaceProvider>
            <div className="fixed top-0 left-0 w-full h-full flex text-gray-800">
                <DashboardSidebar />
                <div className="relative grow-1 h-full overflow-y-auto">
                    {props.children}
                </div>
            </div>
            <SurfaceOutlet />
        </SurfaceProvider>
    );
};
