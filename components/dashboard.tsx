import classNames from "classnames";
import { renderIcon } from "mochicons/react";
import { Link, usePathname } from "../contexts/router.tsx";
import { SurfaceProvider, SurfaceOutlet } from "../contexts/surface.tsx";
import { getModuleFromPathname, getPathUrl } from "../lib/modules.ts";
import { getConfig } from "../lib/config.ts";
import type { JSX, PropsWithChildren } from "react";

type SidebarLinkProps = {
    to: string;
    icon?: string;
    name: string;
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
            {props.icon && (
                <div className="flex items-center text-lg">
                    {renderIcon(props.icon)}
                </div>
            )}
            <div className="truncate">{props.name}</div>
        </Link>
    );
};

// @description sidebar of the dashboard, with the links defined in the profile ("sidebar.links")
export const DashboardSidebar = (): JSX.Element => {
    const currentModule = getModuleFromPathname(usePathname());
    const links = getConfig("sidebar.links") || [];
    return (
        <div className="w-64 h-full shrink-0 flex flex-col gap-1 p-3 border-r-1 border-gray-200 bg-gray-50">
            <div className="px-2 py-3 mb-2 font-bold text-2xl leading-none select-none text-gray-950">
                <span>folio.</span>
            </div>
            {links.map(link => (
                <SidebarLink
                    key={link.path}
                    to={getPathUrl(link.path)}
                    icon={link.icon}
                    name={link.name}
                    active={currentModule?.path === link.path}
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
