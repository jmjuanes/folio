import classNames from "classnames";
import { Link } from "../../contexts/router.tsx";
import type { CSSProperties, JSX, PropsWithChildren } from "react";

export type ButtonLinkProps = PropsWithChildren<{
    to: string;
    className?: string;
    style?: CSSProperties;
}>;

// @description link to a module of the app, displayed as a big button
export const ButtonLink = (props: ButtonLinkProps): JSX.Element => {
    const buttonClass = classNames("inline-flex items-center gap-2 px-6 py-3 rounded-lg font-bold text-lg", props.className);
    return (
        <Link to={props.to} className={buttonClass} style={props.style}>
            {props.children}
        </Link>
    );
};
