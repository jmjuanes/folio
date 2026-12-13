import { describe, it, expect, beforeAll } from "@jest/globals";
import { FONT_FACES, GRID_SIZE, NOTE_MIN_WIDTH, NOTE_MIN_HEIGHT, STICKER_WIDTH, BOOKMARK_WIDTH, VERSION } from "../../constants.ts";
import { BACKGROUND_COLORS } from "../utils/colors.ts";
import {
    getFontFace,
    getFontKey,
    normalizeDocument,
    normalizeElement,
    serializeDocument,
    serializeElement,
} from "../document.ts";

// jsdom does not calculate the layout, so we fake the size of the elements used to measure texts
beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 120 });
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get: () => 30 });
});

describe("fonts", () => {
    it("should convert font keys to font faces", () => {
        expect(getFontFace("draw")).toBe(FONT_FACES.DRAW);
        expect(getFontFace("mono")).toBe(FONT_FACES.MONO);
    });

    it("should keep font faces and unknown fonts", () => {
        expect(getFontFace(FONT_FACES.SANS)).toBe(FONT_FACES.SANS);
        expect(getFontFace("Comic Sans")).toBe("Comic Sans");
    });

    it("should convert font faces to font keys", () => {
        expect(getFontKey(FONT_FACES.SERIF)).toBe("serif");
        expect(getFontKey("Comic Sans")).toBe("Comic Sans");
    });
});

describe("normalizeDocument", () => {
    it("should create an empty document with one page", () => {
        const state = normalizeDocument({});
        expect(state.version).toBe(VERSION);
        expect(state.pages).toHaveLength(1);
        expect(state.pages[0].id).toBeTruthy();
        expect(state.elements).toEqual([]);
        expect(state.assets).toEqual({});
        expect(state.background).toBe(BACKGROUND_COLORS.gray);
        expect(state).not.toHaveProperty("grid");
    });

    it("should keep the pages and the background", () => {
        const state = normalizeDocument({
            pages: [{ id: "p1", title: "First" }, { id: "p2", title: "Second", readonly: true }],
            background: "#ffffff",
        });
        expect(state.pages).toEqual([
            { id: "p1", title: "First", readonly: false },
            { id: "p2", title: "Second", readonly: true },
        ]);
        expect(state.background).toBe("#ffffff");
    });

    it("should ignore the grid of the documents (it is a preference of the user)", () => {
        const state = normalizeDocument({ grid: true } as any);
        expect(state).not.toHaveProperty("grid");
    });

    it("should fill the missing fields of the elements", () => {
        const state = normalizeDocument({
            elements: [{ type: "shape", x1: 0, y1: 0, x2: 100, y2: 50 }],
        });
        const element = state.elements[0];
        expect(element.id).toBeTruthy();
        expect(element.page).toBe(state.pages[0].id);
        expect(element.name).toBe("Shape");
        expect(element.shape).toBe("rectangle");
        expect(element.rotation).toBe(0);
        expect(element.opacity).toBe(1);
        expect(element.locked).toBe(false);
        expect(element.group).toBe(null);
        expect(element.selected).toBe(false);
        expect(element.editing).toBe(false);
        expect(element.order).toBeUndefined();
        expect(element.x2).toBe(100);
        expect(element.y2).toBe(50);
    });

    it("should start the box of the elements in the top-left corner", () => {
        const state = normalizeDocument({
            elements: [{ id: "a", type: "shape", x1: 100, y1: 50, x2: 0, y2: 0 }],
        });
        expect(state.elements[0]).toMatchObject({ x1: 0, y1: 0, x2: 100, y2: 50 });
    });

    it("should keep the start and end points of the arrows", () => {
        const state = normalizeDocument({
            elements: [{ id: "a", type: "arrow", x1: 100, y1: 50, x2: 0, y2: 0 }],
        });
        expect(state.elements[0]).toMatchObject({ x1: 100, y1: 50, x2: 0, y2: 0 });
    });

    it("should normalize the rotation between 0 and 360 degrees", () => {
        const state = normalizeDocument({
            elements: [
                { id: "a", type: "shape", x1: 0, y1: 0, x2: 10, y2: 10, rotation: -90 },
                { id: "b", type: "shape", x1: 0, y1: 0, x2: 10, y2: 10, rotation: 450 },
            ],
        });
        expect(state.elements.map((el: any) => el.rotation)).toEqual([270, 90]);
    });

    it("should keep the values of the saved elements", () => {
        const state = normalizeDocument({
            elements: [{ id: "a", type: "shape", x1: 0, y1: 0, x2: 10, y2: 10, fillColor: "#ff0000", locked: true, name: "Box" }],
        });
        expect(state.elements[0]).toMatchObject({ id: "a", fillColor: "#ff0000", locked: true, name: "Box" });
    });

    it("should remove elements with an invalid type", () => {
        const state = normalizeDocument({
            elements: [{ type: "unknown", x1: 0, y1: 0 } as any, { type: "sticker", x1: 0, y1: 0 }],
        });
        expect(state.elements).toHaveLength(1);
        expect(state.elements[0].type).toBe("sticker");
    });

    it("should keep the order of the elements and move elements without a valid page to the first page", () => {
        const state = normalizeDocument({
            pages: [{ id: "p1" }, { id: "p2" }],
            elements: [
                { id: "a", type: "sticker", x1: 0, y1: 0, page: "p1" },
                { id: "b", type: "sticker", x1: 0, y1: 0, page: "p2" },
                { id: "c", type: "sticker", x1: 0, y1: 0 },
                { id: "d", type: "sticker", x1: 0, y1: 0, page: "unknown" },
            ],
        });
        const orders = state.elements.map((el: any) => [el.id, el.page]);
        expect(orders).toEqual([
            ["a", "p1"],
            ["b", "p2"],
            ["c", "p1"],
            ["d", "p1"],
        ]);
    });

    it("should convert font keys to font faces", () => {
        const state = normalizeDocument({
            elements: [{ type: "text", x1: 0, y1: 0, text: "Hello", textFont: "mono" }],
        });
        expect(state.elements[0].textFont).toBe(FONT_FACES.MONO);
    });
});

describe("normalizeDocument groups", () => {
    const getElements = (elements: any[]) => normalizeDocument({ pages: [{ id: "p1" }, { id: "p2" }], elements: elements }).elements;
    const getGroups = (elements: any[]) => getElements(elements).map((el: any) => el.id + ":" + (el.group || "-"));

    it("should keep valid groups", () => {
        expect(getGroups([
            { id: "a", type: "shape", group: "g1" },
            { id: "b", type: "shape", group: "g1" },
            { id: "c", type: "shape" },
        ])).toEqual(["a:g1", "b:g1", "c:-"]);
    });

    it("should move the elements of a group next to the last element of the group", () => {
        expect(getGroups([
            { id: "a", type: "shape", group: "g1" },
            { id: "b", type: "shape" },
            { id: "c", type: "shape", group: "g1" },
            { id: "d", type: "shape" },
        ])).toEqual(["b:-", "a:g1", "c:g1", "d:-"]);
    });

    it("should remove groups with only one element", () => {
        expect(getGroups([
            { id: "a", type: "shape", group: "g1" },
            { id: "b", type: "shape", group: "g2" },
            { id: "c", type: "shape", group: "g2" },
        ])).toEqual(["a:-", "b:g2", "c:g2"]);
    });

    it("should consider the same group in different pages as different groups", () => {
        expect(getGroups([
            { id: "a", type: "shape", page: "p1", group: "g1" },
            { id: "b", type: "shape", page: "p2", group: "g1" },
            { id: "c", type: "shape", page: "p2", group: "g1" },
        ])).toEqual(["a:-", "b:g1", "c:g1"]);
    });
});

describe("arrows bound to elements", () => {
    const shapes: any[] = [
        { id: "a", type: "shape", x1: 0, y1: 0, x2: 100, y2: 100 },
        { id: "b", type: "shape", x1: 300, y1: 0, x2: 400, y2: 100 },
    ];

    it("should calculate the position of the bound ends when the document is opened", () => {
        const state = normalizeDocument({ elements: [...shapes, { id: "arrow", type: "arrow", startElement: "a", endElement: "b" }] });
        const arrow = state.elements.find((el: any) => el.id === "arrow");
        expect(arrow).toMatchObject({ y1: 50, y2: 50, startElement: "a", endElement: "b" });
        expect(arrow.x1).toBeGreaterThan(100);
        expect(arrow.x2).toBeLessThan(300);
    });

    it("should not save bindings to elements that do not exist", () => {
        const state = normalizeDocument({ elements: [...shapes, { id: "arrow", type: "arrow", x1: 0, y1: 0, x2: 10, y2: 10, startElement: "a", endElement: "missing" }] });
        const arrow: any = (serializeDocument(state).elements || []).find((el: any) => el.id === "arrow");
        expect(arrow.startElement).toBe("a");
        expect(arrow).not.toHaveProperty("endElement");
    });

    it("should not save the neutral values of the arrows", () => {
        const state = normalizeDocument({ elements: [{ id: "arrow", type: "arrow", x1: 0, y1: 0, x2: 10, y2: 10 }] });
        const arrow: any = (serializeDocument(state).elements || [])[0];
        expect(arrow).not.toHaveProperty("bend");
        expect(arrow).not.toHaveProperty("startElement");
        expect(arrow).not.toHaveProperty("endElement");
    });
});

describe("normalizeElement", () => {
    it("should calculate the size of notes, stickers and bookmarks", () => {
        const note = normalizeElement({ type: "note", x1: 10, y1: 20 }, "p1");
        expect([note.x2, note.y2]).toEqual([10 + NOTE_MIN_WIDTH, 20 + NOTE_MIN_HEIGHT]);
        const sticker = normalizeElement({ type: "sticker", x1: 0, y1: 0 }, "p1");
        expect(sticker.x2).toBe(STICKER_WIDTH);
        const bookmark = normalizeElement({ type: "bookmark", x1: 0, y1: 0, url: "https://folio.josemi.xyz" }, "p1");
        expect(bookmark.x2).toBe(BOOKMARK_WIDTH);
        expect(bookmark.url).toBe("https://folio.josemi.xyz");
    });

    it("should not change the size if it is provided", () => {
        const note = normalizeElement({ type: "note", x1: 0, y1: 0, x2: 50, y2: 60 }, "p1");
        expect([note.x2, note.y2]).toEqual([50, 60]);
    });

    it("should measure texts without x2 and make them grow with their content", () => {
        const text = normalizeElement({ type: "text", x1: 10, y1: 20, text: "Hello" }, "p1");
        expect(text).toMatchObject({ autoWidth: true, textWidth: 120, textHeight: 30, x1: 10, y1: 20, x2: 130, y2: 50 });
    });

    it("should keep the width of texts with x2", () => {
        const text = normalizeElement({ type: "text", x1: 0, y1: 0, x2: 200, text: "Hello" }, "p1");
        expect(text).toMatchObject({ autoWidth: false, x1: 0, x2: 200, y1: 0, y2: 30 });
    });

    it("should always measure the texts, ignoring the saved size", () => {
        const text = normalizeElement({ type: "text", x1: 0, y1: 0, x2: 200, y2: 400, text: "Hello", textWidth: 80, textHeight: 25 }, "p1");
        expect([text.textWidth, text.textHeight]).toEqual([120, 30]);
        expect(text.y2).toBe(30);
    });

    it("should not move rotated texts", () => {
        const text = normalizeElement({ type: "text", x1: 10, y1: 20, text: "Hello", rotation: 45 }, "p1");
        expect(text).toMatchObject({ x1: 10, y1: 20, x2: 130, y2: 50, rotation: 45 });
    });

    it("should measure the text of shapes", () => {
        const shape = normalizeElement({ type: "shape", x1: 0, y1: 0, x2: 200, y2: 100, text: "Hello" }, "p1");
        expect([shape.textWidth, shape.textHeight]).toEqual([120, 30]);
    });

    it("should use the size of the element as the original size of the drawing", () => {
        const draw = normalizeElement({ type: "draw", x1: 0, y1: 0, points: [{ x: 10, y: 10 }, { x: 90, y: 40 }] }, "p1");
        expect([draw.x2, draw.y2]).toEqual([90, 40]);
        expect([draw.drawWidth, draw.drawHeight]).toEqual([90, 40]);
    });

    it("should return null for invalid elements", () => {
        expect(normalizeElement({ type: "unknown" }, "p1")).toBe(null);
        expect(normalizeElement(null, "p1")).toBe(null);
    });
});

describe("serializeElement", () => {
    it("should remove the fields of the editor and the neutral values", () => {
        const element = normalizeElement({ id: "a", type: "shape", x1: 0, y1: 0, x2: 100, y2: 50 }, "p1");
        const saved: any = serializeElement({ ...element, selected: true, erased: true, version: 3 });
        ["selected", "editing", "creating", "erased", "version", "order", "rotation", "opacity", "locked", "group", "text", "name", "textWidth", "textHeight"].forEach(field => {
            expect(saved).not.toHaveProperty(field);
        });
        expect(saved).toMatchObject({ id: "a", type: "shape", page: "p1", x1: 0, y1: 0, x2: 100, y2: 50, shape: "rectangle" });
    });

    it("should keep non default values", () => {
        const element = normalizeElement({ type: "shape", x1: 0, y1: 0, x2: 100, y2: 50, rotation: 1, opacity: 0.5, locked: true, name: "Box", text: "Hi" }, "p1");
        expect(serializeElement(element)).toMatchObject({ rotation: 1, opacity: 0.5, locked: true, name: "Box", text: "Hi" });
    });

    it("should not save the size of the texts", () => {
        const shape: any = serializeElement(normalizeElement({ type: "shape", x1: 0, y1: 0, x2: 100, y2: 50, text: "Hi" }, "p1"));
        expect(shape).not.toHaveProperty("textWidth");
        expect(shape).not.toHaveProperty("textHeight");
        const text: any = serializeElement(normalizeElement({ type: "text", x1: 0, y1: 0, text: "Hi" }, "p1"));
        ["textWidth", "textHeight", "autoWidth", "x2", "y2"].forEach(field => {
            expect(text).not.toHaveProperty(field);
        });
    });

    it("should save the width of texts with a fixed width", () => {
        const text: any = serializeElement(normalizeElement({ type: "text", x1: 0, y1: 0, x2: 300, text: "Hi" }, "p1"));
        expect(text).toMatchObject({ x1: 0, y1: 0, x2: 300 });
        expect(text).not.toHaveProperty("y2");
        expect(text).not.toHaveProperty("autoWidth");
    });

    it("should save the font keys", () => {
        const element = normalizeElement({ type: "text", x1: 0, y1: 0, text: "Hi", textFont: FONT_FACES.SERIF }, "p1");
        expect((serializeElement(element) as any).textFont).toBe("serif");
    });

    it("should keep the original size of resized drawings", () => {
        const element = normalizeElement({ type: "draw", x1: 0, y1: 0, points: [{ x: 50, y: 50 }] }, "p1");
        expect(serializeElement(element)).not.toHaveProperty("drawWidth");
        expect(serializeElement({ ...element, x2: 100 })).toMatchObject({ drawWidth: 50, drawHeight: 50 });
    });
});

describe("serializeDocument", () => {
    it("should group the elements by page keeping their order in the list", () => {
        const saved = serializeDocument({
            pages: [{ id: "p1", title: "One" }, { id: "p2", title: "Two" }],
            elements: [
                { id: "a", type: "sticker", page: "p2" },
                { id: "b", type: "sticker", page: "p1" },
                { id: "c", type: "sticker", page: "p1" },
            ],
        });
        expect(saved.elements?.map((el: any) => el.id)).toEqual(["b", "c", "a"]);
    });

    it("should only save the assets used by the elements", () => {
        const saved = serializeDocument({
            pages: [{ id: "p1" }],
            elements: [{ id: "a", type: "image", page: "p1", assetId: "img1" }],
            assets: {
                img1: { type: "image", src: "data:image/png;base64,1" },
                img2: { type: "image", src: "data:image/png;base64,2" },
            },
        });
        expect(Object.keys(saved.assets || {})).toEqual(["img1"]);
    });

    it("should save only the fields of the document", () => {
        const saved = serializeDocument({
            pages: [{ id: "p1", title: "One", history: [], zoom: 2, readonly: false }, { id: "p2", title: "Two", readonly: true }],
            elements: [],
            background: "#ffffff",
            grid: true,
            title: "My board",
            width: 100,
        });
        expect(saved).toEqual({
            version: VERSION,
            pages: [{ id: "p1", title: "One" }, { id: "p2", title: "Two", readonly: true }],
            elements: [],
            assets: {},
            background: "#ffffff",
        });
    });

    it("should return the same document after normalizing and serializing it", () => {
        const document = {
            version: VERSION,
            pages: [{ id: "p1", title: "Page 1" }],
            elements: [
                { id: "a", type: "shape", page: "p1", x1: 0, y1: 0, x2: 100, y2: 50, shape: "ellipse", text: "Start" },
                { id: "d", type: "text", page: "p1", x1: 0, y1: 100, text: "Title" },
                { id: "e", type: "text", page: "p1", x1: 0, y1: 200, x2: 300, text: "Paragraph" },
                { id: "b", type: "note", page: "p1", x1: 200, y1: 0, text: "Note" },
                { id: "c", type: "arrow", page: "p1", x1: 100, y1: 25, x2: 200, y2: 25 },
            ],
            assets: {},
            background: BACKGROUND_COLORS.gray,
        };
        const saved: any = serializeDocument(normalizeDocument(document as any));
        expect(saved.pages).toEqual(document.pages);
        expect(saved.elements.map((el: any) => el.id)).toEqual(["a", "d", "e", "b", "c"]);
        expect(saved.elements[0]).toMatchObject(document.elements[0]);
        expect(saved.elements[1]).toMatchObject(document.elements[1]);
        expect(saved.elements[1]).not.toHaveProperty("x2");
        expect(saved.elements[2]).toMatchObject(document.elements[2]);
        expect(saved.elements[3]).toMatchObject({ ...document.elements[3], x2: 200 + NOTE_MIN_WIDTH });
        expect(saved.elements[4]).toMatchObject(document.elements[4]);
        // saving it again does not change anything
        expect(serializeDocument(normalizeDocument(saved))).toEqual(saved);
    });
});
