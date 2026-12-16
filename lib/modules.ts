import profile from "@profile";
import { getConfig } from "./config.ts";
import type { ModuleType, ProfileModule } from "./types/profile.ts";

// metadata of the page of a module, used in the <title> and meta tags
export type ModuleMetadata = {
    title: string;
    description?: string;
    // absolute url of the page and of the image to share (only if "site.url" is defined)
    url?: string;
    image?: string;
};

// get the first module of the given type, or null if it is not enabled in the profile
// note: the same type can be used in more than one module (for example, two 'files' modules
// with different filters), in that case the first one is returned
export const getModule = (type: ModuleType): ProfileModule | null => {
    return profile.modules.find(module => module.type === type) || null;
};

// get all the modules of the given type, in the order of the profile
export const getModules = (type: ModuleType): ProfileModule[] => {
    return profile.modules.filter(module => module.type === type);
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

// get the url to open the app from the public pages (like the landing): the home module if it is
// enabled, or the list of documents, or the board
export const getAppUrl = (): string => {
    return getModuleUrl("home") || getModuleUrl("files") || getModuleUrl("board") || "./";
};

// get the module that handles the given pathname, using the last segment of the pathname:
// "/board" and "/board.html" -> "/board" module, "/" and "/index.html" -> "/" module
// note: only the last segment is used, so the app can also be served under a subpath
// (for example "/folio/board"). Pathnames that do not match any module return null
export const getModuleFromPathname = (pathname: string): ProfileModule | null => {
    const name = (pathname.split("/").pop() || "").replace(/\.html$/, "").replace(/^index$/, "");
    return profile.modules.find(module => module.path === "/" + name) || null;
};

// get the metadata of the page of the given module, using the "site.*" keys of the config as defaults
// example: { title: "Board" } with "site.title": "Folio" -> "Board - Folio"
export const getModuleMetadata = (module?: ProfileModule | null): ModuleMetadata => {
    const siteTitle = getConfig("site.title") || "Folio";
    // note: make sure that the url ends with a slash, so relative paths are resolved inside it
    const siteUrl = getConfig("site.url")?.replace(/\/?$/, "/");
    const siteImage = getConfig("site.image");
    return {
        title: module?.title ? `${module.title} - ${siteTitle}` : siteTitle,
        description: module?.description || getConfig("site.description"),
        url: siteUrl && module ? new URL("." + module.path, siteUrl).href : undefined,
        image: siteUrl && siteImage ? new URL(siteImage, siteUrl).href : undefined,
    };
};
