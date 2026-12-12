import { jest, expect, describe, it } from "@jest/globals";

jest.unstable_mockModule("../utils/blob.js", () => ({
    blobToDataUrl: jest.fn((b: string) => {
        return jest.fn<() => Promise<string>>().mockResolvedValue("BLOB_" + b);
    }),
}));

globalThis.fetch = jest.fn(() => {
    return Promise.resolve({
        ok: true,
        text: jest.fn(() => {
            return Promise.resolve("@font-face { font-family: 'Roboto'; src: url('https://example.com/roboto.woff2'); }");
        }),
        blob: jest.fn(() => {
            return Promise.resolve("FILE_BLOB");
        }),
    });
}) as unknown as typeof fetch;

const { getFontsCss, loadFonts } = await import("../fonts.ts");
const { FONT_FACES } = await import("../../constants.ts");

describe("getFontsCss", () => {
    it("should return css with @import for external fonts when 'embed' option is set to false", async () => {
        const fonts = [
            "https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap",
            "https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;700&display=swap",
        ];
        const css = await getFontsCss(fonts, false);
        expect(css).toContain("@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap');");
        expect(css).toContain("@import url('https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;700&display=swap');");
    });

    it("should return css with embedded font data when 'embed' option is set to true", async () => {
        const fonts = [
            "https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap",
            "https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;700&display=swap",
        ];
        const css = await getFontsCss(fonts, true);
        expect(css).toContain("font-family: 'Roboto'");
    });
});

describe("loadFonts", () => {
    it("should request all the fonts of the editor", async () => {
        const load = jest.fn((font: string) => Promise.resolve([]));
        Object.defineProperty(document, "fonts", { configurable: true, value: { load: load } });
        await loadFonts();
        expect(load).toHaveBeenCalledTimes(Object.values(FONT_FACES).length);
        expect(load.mock.calls[0][0]).toBe(`16px ${FONT_FACES.DRAW}`);
    });

    it("should not fail if a font can not be loaded", async () => {
        Object.defineProperty(document, "fonts", { configurable: true, value: { load: () => Promise.reject(new Error("error")) } });
        await expect(loadFonts()).resolves.toBe(undefined);
    });

    it("should do nothing if the browser does not support the fonts api", async () => {
        Object.defineProperty(document, "fonts", { configurable: true, value: undefined });
        await expect(loadFonts()).resolves.toBe(undefined);
    });
});
