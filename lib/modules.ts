import profile from "@profile";
import type { ModuleType, ProfileModule } from "./types/profile.ts";

// get the module of the given type, or null if it is not enabled in the profile
export const getModule = (type: ModuleType): ProfileModule | null => {
    return profile.modules.find(module => module.type === type) || null;
};

// get the options of the given module
export const getModuleOptions = <T extends object>(type: ModuleType): T => {
    return (getModule(type)?.options || {}) as T;
};

// get the url to open the given module, or null if the module is not enabled
// note: urls are relative, so the app also works when it is served under a subpath
export const getModuleUrl = (type: ModuleType, hash?: string): string | null => {
    const module = getModule(type);
    if (!module) {
        return null;
    }
    const url = "./" + module.path.replace(/^\//, "");
    return hash ? `${url}#${hash}` : url;
};

// get the module that handles the given pathname, using the last segment of the pathname:
// "/board" and "/board.html" -> "/board" module, "/" and "/index.html" -> "/" module
// note: only the last segment is used, so the app can also be served under a subpath
// (for example "/folio/board"). Pathnames that do not match any module return null
export const getModuleFromPathname = (pathname: string): ProfileModule | null => {
    const name = (pathname.split("/").pop() || "").replace(/\.html$/, "").replace(/^index$/, "");
    return profile.modules.find(module => module.path === "/" + name) || null;
};
