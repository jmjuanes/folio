import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import { createElement } from "react";

// @description read the content of the provided blob (Blob.text is not available in jsdom)
const readBlob = (blob: Blob): Promise<string> => {
    return new Promise(resolve => {
        const reader = new FileReader();
        reader.addEventListener("load", () => resolve(reader.result as string));
        reader.readAsText(blob);
    });
};

const blobToFile = jest.fn((blob: Blob, filename: string) => Promise.resolve(true));
const blobToClipboard = jest.fn((blob: Blob) => Promise.resolve(true));
const getFontsCss = jest.fn((fonts: string[], embed: boolean) => Promise.resolve("/* fonts */"));

jest.unstable_mockModule("../../components/elements/index.jsx", () => ({
    renderStaticElement: (element: any) => createElement("rect", { "data-id": element.id }),
}));
// note: the browser build of react-dom/server needs MessageChannel, that is not available in jsdom
jest.unstable_mockModule("react-dom/server", () => import("react-dom/server.node"));
jest.unstable_mockModule("../fonts.ts", () => ({
    getFontsCss: getFontsCss,
}));
jest.unstable_mockModule("../utils/blob.js", () => ({
    blobToFile: blobToFile,
    blobToClipboard: blobToClipboard,
    blobToDataUrl: (blob: Blob) => readBlob(blob).then(text => `data:${blob.type},${text}`),
}));

const { EXPORT_FORMATS, EXPORT_OFFSET, FONT_SOURCES } = await import("../../constants.ts");
const { getSvgImage, getPngLayout, exportToBlob, exportToDataURL, exportToFile, exportToClipboard } = await import("../export.ts");

// @description create a shape element in the provided position
const createShape = (id: string, x1: number, y1: number, x2: number, y2: number): any => {
    return { id, type: "shape", x1, y1, x2, y2, rotation: 0 };
};

// @description parse the content of the provided svg blob
const parseSvg = async (blob: Blob): Promise<SVGSVGElement> => {
    const content = await readBlob(blob);
    return new DOMParser().parseFromString(content, "image/svg+xml").documentElement as unknown as SVGSVGElement;
};

const elements = [
    createShape("a", 10, 20, 110, 70),
    createShape("b", 50, 50, 210, 120),
];

beforeEach(() => {
    blobToFile.mockClear();
    blobToClipboard.mockClear();
    getFontsCss.mockClear();
});

describe("getSvgImage", () => {
    it("should generate a svg image with the size of the elements and the padding", async () => {
        const blob = await getSvgImage(elements, { padding: 10 });
        const svg = await parseSvg(blob);
        expect(blob.type).toBe("image/svg+xml;charset=utf-8");
        expect(svg.getAttribute("width")).toBe("220");
        expect(svg.getAttribute("height")).toBe("120");
    });

    it("should move the elements to the top left corner of the image", async () => {
        const svg = await parseSvg(await getSvgImage(elements, { padding: 10 }));
        expect(svg.querySelector("g")?.getAttribute("transform")).toBe("translate(0 -10)");
    });

    it("should render all the elements in their order", async () => {
        const svg = await parseSvg(await getSvgImage(elements));
        const ids = Array.from(svg.querySelectorAll("rect")).map(rect => rect.getAttribute("data-id"));
        expect(ids).toEqual(["a", "b"]);
    });

    it("should include the fonts and the background", async () => {
        const svg = await parseSvg(await getSvgImage(elements, { background: "#123456", embedFonts: true }));
        expect(svg.querySelector("style")?.textContent).toBe("/* fonts */");
        expect(svg.getAttribute("style")).toContain("background-color");
        expect(getFontsCss).toHaveBeenCalledWith(Object.values(FONT_SOURCES), true);
    });
});

describe("getPngLayout", () => {
    it("should use the size of the image by default", () => {
        expect(getPngLayout(200, 100, elements, {})).toEqual({
            width: 200,
            height: 100,
            x: 0,
            y: 0,
            imageWidth: null,
            imageHeight: null,
        });
    });

    it("should scale and center a wide image to fit the provided size", () => {
        expect(getPngLayout(200, 100, elements, { width: 100, height: 100 })).toEqual({
            width: 100,
            height: 100,
            x: 0,
            y: 25,
            imageWidth: 100,
            imageHeight: 50,
        });
    });

    it("should scale and center a tall image to fit the provided size", () => {
        expect(getPngLayout(100, 200, elements, { width: 100, height: 100 })).toEqual({
            width: 100,
            height: 100,
            x: 25,
            y: 0,
            imageWidth: 50,
            imageHeight: 100,
        });
    });

    it("should use the same width and height if only one is provided", () => {
        const layout = getPngLayout(100, 100, elements, { width: 80 });
        expect(layout.width).toBe(80);
        expect(layout.height).toBe(80);
    });

    it("should use the size of the region when cropping", () => {
        const layout = getPngLayout(200, 100, elements, { padding: 0, crop: { x1: 100, y1: 0, x2: 0, y2: 50 } });
        expect(layout.width).toBe(100);
        expect(layout.height).toBe(50);
        expect(layout.x).toBe(10 - EXPORT_OFFSET);
        expect(layout.y).toBe(20 - EXPORT_OFFSET);
    });
});

describe("exportToBlob", () => {
    it("should not embed the fonts in svg images", async () => {
        await exportToBlob(elements, { format: EXPORT_FORMATS.SVG });
        expect(getFontsCss.mock.calls[0][1]).toBe(false);
    });

    it("should reject cropping a svg image", async () => {
        const crop = { x1: 0, y1: 0, x2: 10, y2: 10 };
        await expect(exportToBlob(elements, { format: EXPORT_FORMATS.SVG, crop })).rejects.toThrow("Can not crop a SVG export");
    });
});

describe("exportToDataURL", () => {
    it("should convert the image to a data url", async () => {
        const url = await exportToDataURL(elements, { format: EXPORT_FORMATS.SVG });
        expect(url.startsWith("data:image/svg+xml")).toBe(true);
    });
});

describe("exportToFile", () => {
    it("should download the image with the provided name and the extension of the format", async () => {
        await exportToFile(elements, { format: EXPORT_FORMATS.SVG, filename: "board" });
        expect(blobToFile.mock.calls[0][1]).toBe("board.svg");
    });

    it("should use a default name", async () => {
        await exportToFile(elements, { format: EXPORT_FORMATS.SVG });
        expect(blobToFile.mock.calls[0][1]).toBe("untitled.svg");
    });
});

describe("exportToClipboard", () => {
    it("should copy the image to the clipboard", async () => {
        await exportToClipboard(elements, { format: EXPORT_FORMATS.SVG });
        expect(blobToClipboard).toHaveBeenCalledTimes(1);
        expect((blobToClipboard.mock.calls[0][0] as Blob).type).toBe("image/svg+xml;charset=utf-8");
    });
});
