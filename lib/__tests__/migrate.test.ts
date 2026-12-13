import { describe, it, expect } from "@jest/globals";
import { VERSION, FONT_FACES } from "../../constants.ts";
import { migrate, migrateElements, migrateAssets, migratePages, migrateRotatedBox, migrateArrowCurve } from "../migrate.ts";
import { getArrowControlPoint } from "../arrows.ts";
import { getBoxCorners } from "../box.ts";
import { rotatePoints } from "../utils/math.ts";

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
        // note: the settings of the editor are preferences of the user, they are not migrated
        expect(document).not.toHaveProperty("grid");
        expect(document).not.toHaveProperty("appState");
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

describe("migrateRotatedBox", () => {
    // corners of a 100x50 box at (10, 20) rotated the provided angle (in radians), as they were saved before v16
    const createRotatedElement = (angle: number): any => {
        const [p1, p2] = rotatePoints([[10, 20], [110, 70]], [60, 45], angle);
        return { type: "shape", x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], rotation: angle };
    };

    it("should convert the rotated corners to the box without rotation and the angle to degrees", () => {
        const box = migrateRotatedBox(createRotatedElement(Math.PI / 6));
        expect(box.x1).toBeCloseTo(10);
        expect(box.y1).toBeCloseTo(20);
        expect(box.x2).toBeCloseTo(110);
        expect(box.y2).toBeCloseTo(70);
        expect(box.rotation).toBe(30);
    });

    it("should keep the position of the element in the screen", () => {
        const element = createRotatedElement(Math.PI / 4);
        const corners = getBoxCorners(migrateRotatedBox(element));
        // the saved points were the top-left and the bottom-right corners of the rotated element
        expect(corners[0][0]).toBeCloseTo(element.x1);
        expect(corners[0][1]).toBeCloseTo(element.y1);
        expect(corners[2][0]).toBeCloseTo(element.x2);
        expect(corners[2][1]).toBeCloseTo(element.y2);
    });

    it("should migrate the rotated elements of a document of the version 15", async () => {
        const data = createDocumentV15();
        data.elements.push({ id: "d", page: "p1", order: 2, ...createRotatedElement(Math.PI) });
        const document: any = await migrate(data);
        const element = document.elements.find((el: any) => el.id === "d");
        expect(element.rotation).toBe(180);
        expect(element.x1).toBeCloseTo(10);
        expect(element.y2).toBeCloseTo(70);
    });

    it("should not change elements without rotation", () => {
        const elements = migrateElements([{ type: "shape", x1: 10, y1: 20, x2: 0, y2: 0, rotation: 0 }], "15");
        expect(elements[0]).toMatchObject({ x1: 10, y1: 20, x2: 0, y2: 0, rotation: 0 });
    });
});

describe("migrateArrowCurve", () => {
    it("should convert the control point of a curved arrow to the bend", () => {
        const element = { type: "arrow", x1: 0, y1: 0, x2: 100, y2: 0, xCenter: 50, yCenter: 40 };
        expect(migrateArrowCurve(element)).toEqual({ bend: 20 });
        // the deprecated fields are removed
        expect(element).not.toHaveProperty("xCenter");
        expect(element).not.toHaveProperty("yCenter");
    });

    it("should keep the control point of symmetric curves", () => {
        const element = { type: "arrow", x1: 10, y1: 20, x2: 200, y2: 120, xCenter: 0, yCenter: 0 };
        const control = getArrowControlPoint([10, 20], [200, 120], 30);
        Object.assign(element, { xCenter: control[0], yCenter: control[1] });
        expect(migrateArrowCurve(element).bend).toBeCloseTo(30);
    });

    it("should not add a bend to straight arrows", () => {
        expect(migrateArrowCurve({ type: "arrow", x1: 0, y1: 0, x2: 100, y2: 0, xCenter: null, yCenter: null })).toEqual({});
    });

    it("should be applied when migrating elements from v15", () => {
        const [element] = migrateElements([{ type: "arrow", x1: 0, y1: 0, x2: 100, y2: 0, xCenter: 50, yCenter: -40 }], "15");
        expect(element.bend).toBe(-20);
        expect(element).not.toHaveProperty("xCenter");
    });
});
