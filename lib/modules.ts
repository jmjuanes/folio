import profile from "@profile";
import type { ModuleType, ProfileModule } from "./types/profile.ts";

// get the first module of the given type, or null if it is not enabled in the profile
// note: the same type can be used in more than one module (for example, two 'files' modules
// with different filters), in that case the first one is returned
export const getModule = (type: ModuleType): ProfileModule | null => {
    return profile.modules.find(module => module.type === type) || null;
};

// get the url of the given path of a module
// note: urls are relative, so the app also works when it is served under a subpath
export const getPathUrl = (path: string, hash?: string): string => {
    const url = "./" + path.replace(/^\//, "");
    return hash ? `${url}#${hash}` : url;
};

// get the url to open the first module of the given type, or null if the module is not enabled
export const getModuleUrl = (type: ModuleType, hash?: string): string | null => {
    const module = getModule(type);
    return module ? getPathUrl(module.path, hash) : null;
};

// get the module that handles the given pathname, using the last segment of the pathname:
// "/board" and "/board.html" -> "/board" module, "/" and "/index.html" -> "/" module
// note: only the last segment is used, so the app can also be served under a subpath
// (for example "/folio/board"). Pathnames that do not match any module return null
export const getModuleFromPathname = (pathname: string): ProfileModule | null => {
    const name = (pathname.split("/").pop() || "").replace(/\.html$/, "").replace(/^index$/, "");
    return profile.modules.find(module => module.path === "/" + name) || null;
};
