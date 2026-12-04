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

const { getFontsCss } = await import("../fonts.ts");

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
