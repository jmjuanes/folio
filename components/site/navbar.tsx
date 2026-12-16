import { Link } from "../../contexts/router.tsx";
import { getModuleUrl } from "../../lib/modules.ts";
import type { JSX, ReactNode } from "react";

// @description logo of folio
// note: it uses the color of the text of the parent, so it can be displayed over dark backgrounds
export const Logo = (): JSX.Element => {
    return (
        <div className="font-bold text-3xl leading-none tracking-tight select-none">
            <span>Folio.</span>
        </div>
    );
};

export type NavbarProps = {
    // content displayed in the center of the navbar (hidden in small screens)
    center?: ReactNode;
    // content displayed in the right side of the navbar
    right?: ReactNode;
};

// @description navbar of the public pages, with the logo in the left side
export const Navbar = (props: NavbarProps): JSX.Element => {
    return (
        <div className="sticky top-0 z-40 w-full bg-white glass" style={{backgroundColor: "rgba(255,255,255,0.85)"}}>
            <div className="w-full max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-6">
                <Link to={getModuleUrl("landing") || "./"} className="flex items-center">
                    <Logo />
                </Link>
                {props.center && (
                    <div className="hidden md:flex items-center gap-8 font-medium text-gray-700">
                        {props.center}
                    </div>
                )}
                <div className="flex items-center gap-6">
                    {props.right}
                </div>
            </div>
        </div>
    );
};
