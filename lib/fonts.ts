import { FONT_FACES } from "../constants.ts";
import { blobToDataUrl } from "./utils/blob.js";

// @description load the fonts of the editor, so texts are measured with the right font
// note: the browser only downloads a font when it is used, so we must request them before measuring texts
export const loadFonts = (): Promise<void> => {
    if (typeof document === "undefined" || !document.fonts?.load) {
        return Promise.resolve();
    }
    const fonts = Object.values(FONT_FACES).map(font => document.fonts.load(`16px ${font}`));
    return Promise.all(fonts).then(() => undefined).catch(() => undefined);
};

// we keep a cache of the imported fonts to avoid fetching them multiple times
const fontsCache: Record<string, string> = {};

const loadFontFromUrl = async (fontUrl: string): Promise<string> => {
    if (!fontsCache[fontUrl]) {
        const response = await fetch(fontUrl)
        const cssText = await response.text()
        fontsCache[fontUrl] = await importFontsFromCss(cssText)
    }
    return fontsCache[fontUrl];
};

const importFontsFromCss = (cssText: string): Promise<string> => {
    const output = {
        css: cssText,
    };
    const fontFilesToImport = cssText.match(/https:\/\/[^)]+/g);
    const fontFilesPromises = (fontFilesToImport || []).map(fileUrl => {
        return fetch(fileUrl)
            .then(response => response.blob())
            .then(blob => blobToDataUrl(blob))
            .then(data => {
                output.css = output.css.replace(fileUrl, data);
                return true;
            });
    });
    return Promise.all(fontFilesPromises).then(() => output.css);
};

// get CSS to embed fonts as <style> tag
export const getFontsCss = (fonts: string[], embedFonts: boolean = true): Promise<string> => {
    if (!embedFonts) {
        const fontsImports = fonts.map(font => `@import url('${font}');`);
        return Promise.resolve(fontsImports.join("\n"))
    }
    const fontsPromises = fonts.map(fontUrl => {
        return loadFontFromUrl(fontUrl);
    });
    return Promise.all(fontsPromises).then(result => {
        return result.join("\n");
    });
};
