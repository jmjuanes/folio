import { describe, it, expect } from "@jest/globals";
import { VERSION, FONT_FACES } from "../../constants.ts";
import { migrate, migrateElements, migrateAssets, migratePages } from "../migrate.ts";

// document saved with the version 15 of folio
const createDocumentV15 = (): any => ({
    version: "15",
    title: "My board",
    createdAt: 1,
    updatedAt: 2,
    metadata: { source: "folio v0.29" },
    pages: [
        { id: "p1", title: "Page 1", description: "", readonly: false },
        { id: "p2", title: "Page 2", description: "Notes", readonly: true },
    ],
    elements: [
        { id: "b", type: "note", page: "p1", order: 1, x1: 0, y1: 0, x2: 280, y2: 280, noteText: "Hello" },
        { id: "a", type: "bookmark", page: "p1", order: 0, x1: 0, y1: 0, x2: 240, y2: 200, assetId: "bookmark1" },
        { id: "c", type: "image", page: "p2", order: 0, x1: 0, y1: 0, x2: 100, y2: 100, assetId: "image1" },
    ],
    assets: {
        bookmark1: { type: "bookmark", data: { src: "https://folio.josemi.xyz", title: null } },
        image1: { type: "image", data: { mimeType: "image/png", src: "data:image/png;base64,abc", width: 100, height: 100, size: 10 } },
    },
    background: "#ffffff",
    appState: { grid: true, snapToElements: true, objectDimensions: true },
});

describe("migrate", () => {
    it("should migrate a document of the version 15 to the latest version", async () => {
        const document: any = await migrate(createDocumentV15());
        expect(document.version).toBe(VERSION);
        expect(document.background).toBe("#ffffff");
        expect(document.grid).toBe(true);
    });

    it("should remove the fields that are not part of the document anymore", async () => {
        const document: any = await migrate(createDocumentV15());
        ["title", "createdAt", "updatedAt", "metadata", "appState"].forEach(field => {
            expect(document).not.toHaveProperty(field);
        });
    });

    it("should remove the description of the pages", async () => {
        const document: any = await migrate(createDocumentV15());
        expect(document.pages).toEqual([
            { id: "p1", title: "Page 1" },
            { id: "p2", title: "Page 2", readonly: true },
        ]);
    });

    it("should sort the elements by their order", async () => {
        const document: any = await migrate(createDocumentV15());
        expect(document.elements.map((el: any) => el.id)).toEqual(["a", "c", "b"]);
        expect(document.elements.every((el: any) => typeof el.order === "undefined")).toBe(true);
    });

    it("should save the text of the notes in the text field", async () => {
        const document: any = await migrate(createDocumentV15());
        const note = document.elements.find((el: any) => el.type === "note");
        expect(note.text).toBe("Hello");
        expect(note).not.toHaveProperty("noteText");
    });

    it("should save the url of the bookmarks in the element", async () => {
        const document: any = await migrate(createDocumentV15());
        const bookmark = document.elements.find((el: any) => el.type === "bookmark");
        expect(bookmark.url).toBe("https://folio.josemi.xyz");
        expect(bookmark).not.toHaveProperty("assetId");
        expect(document.assets).not.toHaveProperty("bookmark1");
    });

    it("should save only the data url of the images", async () => {
        const document: any = await migrate(createDocumentV15());
        expect(document.assets).toEqual({
            image1: { type: "image", src: "data:image/png;base64,abc" },
        });
    });

    it("should extract the elements of the pages of documents prior to version 15", async () => {
        const document: any = await migrate({
            version: "14",
            pages: [{ id: "p1", title: "Page 1", elements: [{ id: "a", type: "draw", x1: 0, y1: 0, points: [[1, 2]] }] }],
        });
        expect(document.pages).toEqual([{ id: "p1", title: "Page 1" }]);
        expect(document.elements[0]).toMatchObject({ id: "a", page: "p1", points: [{ x: 1, y: 2 }] });
    });

    it("should create a page if the document has no pages", async () => {
        const document: any = await migrate({ version: "15", elements: [] });
        expect(document.pages).toHaveLength(1);
    });
});

describe("migrateElements", () => {
    it("should run all the migrations from the provided version", () => {
        const elements = migrateElements([
            { type: "text", textFont: "Caveat", x1: 0, y1: 0, x2: 10, y2: 10 },
        ], "6");
        expect(elements[0]).toMatchObject({ textFont: FONT_FACES.DRAW, order: 0, locked: false, rotation: 0 });
    });

    it("should accept numeric versions", () => {
        const elements = migrateElements([{ type: "note", noteText: "Hi" }], 15);
        expect(elements[0].text).toBe("Hi");
    });

    it("should not change elements of the latest version", () => {
        const element = { type: "note", text: "Hi", x1: 0, y1: 0 };
        expect(migrateElements([{ ...element }], VERSION)).toEqual([element]);
    });
});

describe("migrateAssets", () => {
    it("should keep only the type and the source of the assets", async () => {
        const assets = await migrateAssets({ a: { type: "image", data: { src: "data:1", width: 10 } } }, "15");
        expect(assets).toEqual({ a: { type: "image", src: "data:1" } });
    });
});

describe("migratePages", () => {
    it("should keep only the id, the title and the readonly flag", () => {
        expect(migratePages([{ id: "p1", title: "A", description: "B", readonly: false, elements: [] }])).toEqual([
            { id: "p1", title: "A" },
        ]);
    });
});
