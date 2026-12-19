import { useContext, createContext, useMemo, useSyncExternalStore } from "react";
import type { JSX, PropsWithChildren } from "react";

// hash: the location is saved in the hash of the url (for example "#<documentId>")
// memory: the location lives in memory, so the user can not change it from the url
export type RouterMode = "hash" | "memory";

type History = {
    get: () => string;
    push: (to: string) => void;
    subscribe: (listener: () => void) => () => void;
};

// @description history based on the hash fragment of the url
const createHashHistory = (): History => {
    return {
        get: () => window.location.hash.replace(/^#/, ""),
        push: to => {
            window.location.hash = to || "";
        },
        subscribe: listener => {
            window.addEventListener("hashchange", listener);
            return () => {
                window.removeEventListener("hashchange", listener);
            };
        },
    };
};

// @description history that lives in memory
const createMemoryHistory = (initialLocation: string = ""): History => {
    const listeners = new Set<() => void>();
    let location = initialLocation;
    return {
        get: () => location,
        push: to => {
            location = to || "";
            listeners.forEach(listener => listener());
        },
        subscribe: listener => {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
    };
};

// navigate method for the router
type RouterNavigate = (to: string) => void;

// router context value
type RouterContextValue = {
    location: string;
    navigate: RouterNavigate;
};

// internal router context
export const RouterContext = createContext<RouterContextValue>({} as RouterContextValue);

// @description hook to access to the current location (for example, the id of the opened document)
export const useLocation = (): string => {
    return useContext(RouterContext).location;
};

// @description hook to get the function to navigate to a new location
export const useNavigate = (): RouterNavigate => {
    return useContext(RouterContext).navigate;
};

export type RouterProviderProps = PropsWithChildren<{
    // routing mode (default: hash)
    mode?: RouterMode;
    // initial location, only used in memory mode
    initialLocation?: string;
}>;

// @description router provider
export const RouterProvider = (props: RouterProviderProps): JSX.Element => {
    const history = useMemo<History>(() => {
        if (props.mode === "memory") {
            return createMemoryHistory(props.initialLocation);
        }
        return createHashHistory();
    }, [props.mode, props.initialLocation]);
    const location = useSyncExternalStore(history.subscribe, history.get);

    const value = useMemo<RouterContextValue>(() => {
        return { location: location, navigate: history.push };
    }, [location, history]);

    return (
        <RouterContext.Provider value={value}>
            {props.children}
        </RouterContext.Provider>
    );
};
