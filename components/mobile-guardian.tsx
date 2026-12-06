import { Fragment } from "react";
import type { JSX, PropsWithChildren } from "react";

// @description message displayed in small screens
export const MobileWarning = (): JSX.Element => {
    return (
        <div className="flex md:hidden items-center justify-center w-full h-full">
            <div className="p-4 select-none">
                <div className="text-lg font-bold">Folio is not optimized for this device :(</div>
                <div className="mt-2 text-sm">
                    Please switch to a desktop or tablet browser for using <b>Folio</b>.
                    Mobile devices may exhibit unexpected behaviours.
                </div>
            </div>
        </div>
    );
};

// @description display a warning instead of the content in small screens
// usage: wrap the content that is not optimized for mobile devices, for example the editor
export const MobileGuardian = (props: PropsWithChildren): JSX.Element => {
    return (
        <Fragment>
            <MobileWarning />
            <div className="hidden md:block w-full h-full">
                {props.children}
            </div>
        </Fragment>
    );
};
