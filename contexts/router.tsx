import { useContext, createContext, useEffect, useMemo, useState, startTransition } from "react";
import type { AnchorHTMLAttributes, JSX, MouseEvent, PropsWithChildren } from "react";

// listeners to notify when the url changes
// note: pushState does not trigger any event, so we have to notify them manually
const listeners = new Set<() => void>();

// get the current url of the browser: pathname + hash (for example "/board#abc")
const getCurrentUrl = (): string => {
    return window.location.pathname + window.location.hash;
};

// subscribe to the changes of the url
const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    window.addEventListener("popstate", listener);
    window.addEventListener("hashchange", listener);
    return () => {
        listeners.delete(listener);
        window.removeEventListener("popstate", listener);
        window.removeEventListener("hashchange", listener);
    };
};

// navigate to the given url, relative to the current one ("#abc", "./board#abc")
const navigate = (to: string): void => {
    const url = new URL(to, window.location.href);
    if (url.href !== window.location.href) {
        window.history.pushState(null, "", url.href);
        listeners.forEach(listener => listener());
    }
};

// router context value
type RouterContextValue = {
    pathname: string;
    hash: string;
    navigate: (to: string) => void;
};

// internal router context
export const RouterContext = createContext<RouterContextValue>({} as RouterContextValue);

// @description hook to access to the current hash, without the '#' character
export const useLocation = (): string => {
    return useContext(RouterContext).hash;
};

// @description hook to access to the current pathname
export const usePathname = (): string => {
    return useContext(RouterContext).pathname;
};

// @description hook to get the function to navigate to a new url
// examples: navigate("#abc") changes only the hash, navigate("./board#abc") changes the page
export const useNavigate = (): ((to: string) => void) => {
    return useContext(RouterContext).navigate;
};

export type RouterProviderProps = PropsWithChildren<{
    // url to render when the browser is not available (used to prerender each page at build time)
    location?: string;
}>;

// @description router provider, based on the url of the browser
export const RouterProvider = (props: RouterProviderProps): JSX.Element => {
    // note: when prerendering, the provided location is used instead of the url of the browser
    const [currentUrl, setCurrentUrl] = useState<string>(() => props.location || getCurrentUrl());
    const [pathname, hash = ""] = currentUrl.split("#");

    // update the current url when it changes
    // note: the update is marked as a transition, so react keeps the current page visible while
    // the module of the new url is loaded, instead of displaying the loading fallback
    useEffect(() => {
        return subscribe(() => {
            startTransition(() => {
                setCurrentUrl(getCurrentUrl());
            });
        });
    }, []);

    const value = useMemo(() => {
        return { pathname: pathname, hash: hash, navigate: navigate };
    }, [pathname, hash]);

    return (
        <RouterContext.Provider value={value}>
            {props.children}
        </RouterContext.Provider>
    );
};

export type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    // url to navigate, relative to the current one ("./board#abc")
    to: string;
};

// @description link to a page of the app, opened without reloading the page
export const Link = (props: LinkProps): JSX.Element => {
    const navigate = useNavigate();
    const { to, ...anchorProps } = props;

    const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
        props.onClick?.(event);
        // let the browser handle the links opened in a new tab or window
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return;
        }
        if (props.target && props.target !== "_self") {
            return;
        }
        event.preventDefault();
        navigate(to);
    };

    return (
        <a {...anchorProps} href={to} onClick={handleClick} />
    );
};
