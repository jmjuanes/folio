import { SITE_FONT } from "./styles.ts";
import type { JSX, PropsWithChildren } from "react";

// @description page with the style of the public pages (landing, home)
export const SitePage = (props: PropsWithChildren): JSX.Element => {
    return (
        <div className="w-full min-h-screen bg-white text-gray-950" style={SITE_FONT}>
            {props.children}
        </div>
    );
};
