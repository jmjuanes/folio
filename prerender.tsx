import { prerender } from "react-dom/static";
import { App } from "./app.tsx";
import { getModuleFromPathname, getModuleMetadata } from "./lib/modules.ts";
import type { ModuleMetadata } from "./lib/modules.ts";

// render the html of the module served in the given path
// note: this file is bundled for node and executed at build time, so each html file of the
// app includes the content of its module (useful for SEO), and react only hydrates it
export const render = async (path: string): Promise<string> => {
    // prerender waits until all lazy modules are loaded, instead of rendering the fallback
    const { prelude } = await prerender(<App location={path} />);
    return new Response(prelude).text();
};

// get the metadata of the module served in the given path, to include it in the <head> of the html file
export const getMetadata = (path: string): ModuleMetadata => {
    return getModuleMetadata(getModuleFromPathname(path));
};
