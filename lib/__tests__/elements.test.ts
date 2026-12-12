import {
    ELEMENTS,
    FIELDS,
    DEFAULTS,
    STROKES,
    FILL_STYLES,
    NOTE_MIN_WIDTH,
    NOTE_MIN_HEIGHT,
    BOOKMARK_WIDTH,
    BOOKMARK_HEIGHT,
    STICKER_WIDTH,
    STICKER_HEIGHT,
    SNAP_EDGE_X,
    SNAP_EDGE_Y,
} from "../../constants.ts";
import {
    createElement,
    getElementConfig,
    getElementDisplayName,
    getElementSize,
    getElementsBoundingRectangle,
    getElementNormalizedPosition,
    getElementMinimumSize,
    getElementsSnappingEdges,
    getElementSnappingPoints,
} from "../elements.ts";
import type { EditorElement } from "../elements.ts";

// @description create a new element of the provided type, initialized with the default values
const createInitializedElement = (type: string, values: Record<string, any> = {}): EditorElement => {
    const element = createElement(type);
    Object.assign(element, getElementConfig(element)?.initialize?.(values) || {});
    return Object.assign(element, values);
};

describe("createElement", () => {
    it("should create an element with the common fields", () => {
        const element = createElement(ELEMENTS.SHAPE);
        expect(element.type).toBe(ELEMENTS.SHAPE);
        expect(element.id.startsWith("el::")).toBe(true);
        expect(element).toMatchObject({ x1: 0, y1: 0, x2: 0, y2: 0, selected: false, locked: false, group: null });
    });

    it("should not include the order field", () => {
        expect(createElement(ELEMENTS.SHAPE)).not.toHaveProperty("order");
    });

    it("should generate a different id for each element", () => {
        expect(createElement(ELEMENTS.NOTE).id).not.toEqual(createElement(ELEMENTS.NOTE).id);
    });
});

describe("getElementConfig", () => {
    it("should return the configuration of all the element types", () => {
        [ELEMENTS.SHAPE, ELEMENTS.ARROW, ELEMENTS.TEXT, ELEMENTS.DRAW, ELEMENTS.IMAGE, ELEMENTS.NOTE, ELEMENTS.BOOKMARK, ELEMENTS.STICKER].forEach(type => {
            expect(getElementConfig({ type })).toBeDefined();
        });
    });

    it("should return undefined for unknown or empty elements", () => {
        expect(getElementConfig({ type: "unknown" })).toBeUndefined();
        expect(getElementConfig(null)).toBeUndefined();
    });

    it("should generate the display name of the element", () => {
        expect(getElementDisplayName({ type: ELEMENTS.NOTE })).toBe("Note");
        expect(getElementDisplayName({ type: "unknown" })).toBe("");
    });
});

describe("initialize", () => {
    it("should use the default values of the shapes", () => {
        const element = createInitializedElement(ELEMENTS.SHAPE);
        expect(element.shape).toBe(DEFAULTS.SHAPE);
        expect(element.fillColor).toBe(DEFAULTS.FILL_COLOR);
        expect(element.text).toBe("");
    });

    it("should not allow shapes without fill and stroke", () => {
        const element = createInitializedElement(ELEMENTS.SHAPE, {});
        const values = getElementConfig(element)?.initialize?.({ fillStyle: FILL_STYLES.NONE, strokeStyle: STROKES.NONE });
        expect(values?.strokeStyle).toBe(DEFAULTS.STROKE_STYLE);
    });

    it("should initialize the text of the notes and the url of the bookmarks", () => {
        expect(createInitializedElement(ELEMENTS.NOTE)[FIELDS.TEXT]).toBe("");
        expect(createInitializedElement(ELEMENTS.BOOKMARK)[FIELDS.URL]).toBe("");
    });

    it("should not allow drawings without stroke", () => {
        const element = createInitializedElement(ELEMENTS.DRAW, { strokeStyle: STROKES.NONE });
        expect(getElementConfig(element)?.initialize?.({ strokeStyle: STROKES.NONE })?.strokeStyle).toBe(STROKES.SOLID);
        expect(getElementConfig(element)?.isValueAllowed?.(FIELDS.STROKE_STYLE, STROKES.NONE)).toBe(false);
    });
});

describe("onCreateEnd", () => {
    it("should center notes, bookmarks and stickers in the clicked point", () => {
        const note = createInitializedElement(ELEMENTS.NOTE, { x1: 100, y1: 100, x2: 100, y2: 100 });
        getElementConfig(note)?.onCreateEnd?.(note, null);
        expect(note).toMatchObject({
            x1: 100 - NOTE_MIN_WIDTH / 2,
            x2: 100 + NOTE_MIN_WIDTH / 2,
            y1: 100 - NOTE_MIN_HEIGHT / 2,
            y2: 100 + NOTE_MIN_HEIGHT / 2,
        });
        const bookmark = createInitializedElement(ELEMENTS.BOOKMARK, { x1: 100, y1: 100 });
        getElementConfig(bookmark)?.onCreateEnd?.(bookmark, null);
        expect(bookmark.x2 - bookmark.x1).toBe(BOOKMARK_WIDTH);
        expect(bookmark.y2 - bookmark.y1).toBe(BOOKMARK_HEIGHT);
        const sticker = createInitializedElement(ELEMENTS.STICKER, { x1: 0, y1: 0, x2: 0, y2: 0 });
        getElementConfig(sticker)?.onCreateEnd?.(sticker, null);
        expect(sticker.x2 - sticker.x1).toBe(STICKER_WIDTH);
        expect(sticker.y2 - sticker.y1).toBe(STICKER_HEIGHT);
    });

    it("should fit the drawings to their points", () => {
        const element = createInitializedElement(ELEMENTS.DRAW, { x1: 100, y1: 100, x2: 100, y2: 100 });
        element.points = [{ x: 0, y: 0 }, { x: 50, y: 20 }, { x: -10, y: 40 }];
        getElementConfig(element)?.onCreateEnd?.(element, null);
        // all the points must be inside the element
        element.points.forEach((point: any) => {
            expect(point.x).toBeGreaterThanOrEqual(0);
            expect(point.y).toBeGreaterThanOrEqual(0);
            expect(point.x).toBeLessThanOrEqual(element.x2 - element.x1);
            expect(point.y).toBeLessThanOrEqual(element.y2 - element.y1);
        });
        expect(element.drawWidth).toBe(element.x2 - element.x1);
        expect(element.drawHeight).toBe(element.y2 - element.y1);
    });
});

describe("getElementSize", () => {
    it("should return the size and the position of the element", () => {
        expect(getElementSize({ x1: 10, y1: 20, x2: 110, y2: 70 })).toEqual([100, 50, 10, 20]);
        expect(getElementSize({ x1: 110, y1: 70, x2: 10, y2: 20 })).toEqual([100, 50, 10, 20]);
    });

    it("should return the size of a rotated element without its rotation", () => {
        // note: the points of a rotated element are the rotated corners (here a 100x50 box rotated 90 degrees)
        const [width, height] = getElementSize({ x1: 75, y1: -25, x2: 25, y2: 75, rotation: Math.PI / 2 });
        expect(width).toBeCloseTo(100);
        expect(height).toBeCloseTo(50);
    });
});

describe("getElementsBoundingRectangle", () => {
    it("should return the rectangle that contains all the elements", () => {
        const elements = [
            createInitializedElement(ELEMENTS.SHAPE, { x1: 0, y1: 10, x2: 20, y2: 30 }),
            createInitializedElement(ELEMENTS.SHAPE, { x1: 50, y1: -10, x2: 60, y2: 20 }),
        ];
        expect(getElementsBoundingRectangle(elements)).toEqual([[0, -10], [60, 30]]);
    });
});

describe("getElementNormalizedPosition", () => {
    it("should move the start point to the top left corner", () => {
        expect(getElementNormalizedPosition({ x1: 50, y1: 60, x2: 10, y2: 20 })).toEqual({ x1: 10, y1: 20, x2: 50, y2: 60 });
    });
});

describe("getElementMinimumSize", () => {
    it("should return a default minimum size", () => {
        expect(getElementMinimumSize(createInitializedElement(ELEMENTS.SHAPE))).toEqual([1, 1]);
    });
});

describe("snapping", () => {
    it("should generate the edges and the center of the elements", () => {
        const element = createInitializedElement(ELEMENTS.SHAPE, { x1: 0, y1: 0, x2: 100, y2: 50 });
        const edges = getElementsSnappingEdges([element]);
        expect(edges.filter(edge => edge.edge === SNAP_EDGE_X).map(edge => edge.x)).toEqual([0, 100, 50]);
        expect(edges.filter(edge => edge.edge === SNAP_EDGE_Y).map(edge => edge.y)).toEqual([0, 50, 25]);
    });

    it("should merge the points of the same edge and exclude selected elements and notes", () => {
        const elements = [
            createInitializedElement(ELEMENTS.SHAPE, { x1: 0, y1: 0, x2: 100, y2: 50 }),
            createInitializedElement(ELEMENTS.SHAPE, { x1: 0, y1: 100, x2: 20, y2: 120 }),
            createInitializedElement(ELEMENTS.SHAPE, { x1: 500, y1: 500, x2: 600, y2: 600, selected: true }),
            createInitializedElement(ELEMENTS.NOTE, { x1: 700, y1: 700, x2: 800, y2: 800 }),
        ];
        const edges = getElementsSnappingEdges(elements);
        const edge = edges.find(edge => edge.edge === SNAP_EDGE_X && edge.x === 0);
        expect(edge?.points).toHaveLength(4);
        expect(edges.some(edge => edge.x === 500 || edge.x === 700)).toBe(false);
    });

    it("should return the snapping points of an element in the provided edge", () => {
        const element = createInitializedElement(ELEMENTS.SHAPE, { x1: 10, y1: 20, x2: 30, y2: 40 });
        expect(getElementSnappingPoints(element, { edge: SNAP_EDGE_X, x: 10, points: [] })).toEqual([[10, 20], [10, 40]]);
        expect(getElementSnappingPoints(element, { edge: SNAP_EDGE_Y, y: 40, points: [] })).toEqual([[10, 40], [30, 40]]);
    });
});
