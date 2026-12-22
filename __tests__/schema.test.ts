import { describe, it, expect, beforeAll } from "@jest/globals";
import { readFileSync } from "node:fs";
import {
    VERSION,
    ELEMENTS,
    SHAPES,
    ARROW_SHAPES,
    ARROWHEADS,
    STROKES,
    FILL_STYLES,
    TEXT_ALIGNS,
    TEXT_VERTICAL_ALIGNS,
    FONT_FACES,
    STICKERS,
} from "../constants.ts";
import { createElement, getElementConfig } from "../lib/elements.ts";
import { normalizeDocument, serializeDocument, serializeElement } from "../lib/document.ts";

// read a schema of the schema folder
const readSchema = (name: string): any => {
    return JSON.parse(readFileSync(new URL(`../schema/${name}.schema.json`, import.meta.url), "utf8"));
};

const elementSchema = readSchema("element");
const assetSchema = readSchema("asset");
const documentSchema = readSchema("document");

// get the schema of the given element type
const getElementSchema = (type: string): any => {
    return elementSchema.oneOf.find((schema: any) => schema.properties.type.const === type);
};

// check that the element only uses the fields of the schema of its type, with valid values
// note: this is not a full validator of json schemas, only the rules used by the element schema
const checkElement = (element: any): void => {
    const schema = getElementSchema(element.type);
    expect(schema).toBeDefined();
    Object.keys(element).forEach(field => {
        expect([element.type, field, !!schema.properties[field]]).toEqual([element.type, field, true]);
        if (schema.properties[field].enum) {
            expect(schema.properties[field].enum).toContain(element[field]);
        }
    });
    schema.required.forEach((field: string) => {
        expect([element.type, field, field in element]).toEqual([element.type, field, true]);
    });
};

// jsdom does not calculate the layout, so we fake the size of the elements used to measure texts
beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 120 });
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get: () => 30 });
});

describe("element.schema.json", () => {
    it("should include all the element types", () => {
        const types = elementSchema.oneOf.map((schema: any) => schema.properties.type.const);
        expect(types.sort()).toEqual(Object.values(ELEMENTS).sort());
    });

    it("should use the same values than the editor", () => {
        const getEnum = (type: string, field: string) => getElementSchema(type).properties[field].enum.slice().sort();
        expect(getEnum("shape", "shape")).toEqual(Object.values(SHAPES).sort());
        expect(getEnum("shape", "fillStyle")).toEqual(Object.values(FILL_STYLES).sort());
        expect(getEnum("shape", "strokeStyle")).toEqual(Object.values(STROKES).sort());
        expect(getEnum("shape", "textAlign")).toEqual(Object.values(TEXT_ALIGNS).sort());
        expect(getEnum("shape", "textVerticalAlign")).toEqual(Object.values(TEXT_VERTICAL_ALIGNS).sort());
        expect(getEnum("text", "textFont")).toEqual(Object.keys(FONT_FACES).map(key => key.toLowerCase()).sort());
        expect(getEnum("arrow", "arrowShape")).toEqual(Object.values(ARROW_SHAPES).sort());
        expect(getEnum("arrow", "startArrowhead")).toEqual(Object.values(ARROWHEADS).sort());
        expect(getEnum("arrow", "endArrowhead")).toEqual(Object.values(ARROWHEADS).sort());
        expect(getEnum("sticker", "sticker")).toEqual(Object.values(STICKERS).sort());
    });

    it("should describe the new elements created by the editor", () => {
        Object.values(ELEMENTS).forEach(type => {
            const element = createElement(type);
            Object.assign(element, getElementConfig(element)?.initialize?.({}) || {});
            checkElement(serializeElement(element));
        });
    });
});

describe("document.schema.json", () => {
    it("should use the current version of the format", () => {
        expect(documentSchema.properties.version.const).toBe(VERSION);
    });

    it("should describe the documents saved by the editor", () => {
        const document = serializeDocument(normalizeDocument({
            pages: [{ id: "page1", title: "Page 1" }],
            elements: [
                { id: "shape1", type: "shape", x1: 0, y1: 0, text: "Hello", group: "group1" },
                { id: "text1", type: "text", x1: 200, y1: 0, x2: 400, text: "Fixed width", group: "group1" },
                { type: "arrow", x1: 0, y1: 0, x2: 300, y2: 300, bend: 40, startElement: "shape1", endElement: "note1" },
                { type: "draw", x1: 0, y1: 300, points: [{ x: 0, y: 0 }, { x: 10, y: 20 }], rotation: 45 },
                { type: "image", x1: 0, y1: 500, x2: 100, y2: 600, assetId: "asset1" },
                { id: "note1", type: "note", x1: 400, y1: 400, text: "Note" },
                { type: "bookmark", x1: 800, y1: 0, url: "https://folio.josemi.xyz" },
                { type: "sticker", x1: 800, y1: 400, sticker: "heart", locked: true, opacity: 0.5 },
            ],
            assets: {
                asset1: { type: "image", src: "data:image/png;base64,AAAA" },
            },
        }));
        // fields of the document
        Object.keys(document).forEach(field => {
            expect(documentSchema.properties[field]).toBeDefined();
        });
        document.pages?.forEach(page => {
            Object.keys(page).forEach(field => {
                expect(documentSchema.properties.pages.items.properties[field]).toBeDefined();
            });
        });
        // all the elements must use the fields of the schema
        expect(document.elements?.length).toBe(8);
        document.elements?.forEach(element => checkElement(element));
        // assets
        Object.values(document.assets || {}).forEach(asset => {
            expect(Object.keys(asset).sort()).toEqual(Object.keys(assetSchema.properties).sort());
        });
    });

    it("should reference the element and asset schemas", () => {
        expect(documentSchema.properties.elements.items.$ref).toBe("element.schema.json");
        expect(documentSchema.properties.assets.additionalProperties.$ref).toBe("asset.schema.json");
    });
});
