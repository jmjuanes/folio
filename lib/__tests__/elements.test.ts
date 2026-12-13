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
    HANDLERS,
    GRID_SIZE,
    TEXT_SIZE_MAX,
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
    getElementBounds,
    updateTextElementSize,
} from "../elements.ts";
import { getBoxCorners } from "../box.ts";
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

    it("should not depend on the rotation of the element", () => {
        const element = createInitializedElement(ELEMENTS.SHAPE, { x1: 0, y1: 0, x2: 100, y2: 50, rotation: 90 });
        expect(getElementSize(element)).toEqual([100, 50, 0, 0]);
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

describe("rotated elements", () => {
    // a 100x50 box rotated 90 degrees around its center (50, 25)
    const createRotatedShape = () => createInitializedElement(ELEMENTS.SHAPE, { x1: 0, y1: 0, x2: 100, y2: 50, rotation: 90 });

    it("should return the rectangle that contains the rotated element", () => {
        const [[x1, y1], [x2, y2]] = getElementsBoundingRectangle([createRotatedShape()]);
        expect([x1, y1, x2, y2].map(value => Math.round(value))).toEqual([25, -25, 75, 75]);
    });

    it("should place the handlers in the rotated box", () => {
        const handlers = getElementConfig({ type: ELEMENTS.SHAPE })?.getHandlers?.(createRotatedShape()) || [];
        const getHandler = (type: string) => handlers.find(handler => handler.type === type);
        expect(getHandler(HANDLERS.CORNER_TOP_LEFT)?.x).toBeCloseTo(75);
        expect(getHandler(HANDLERS.CORNER_TOP_LEFT)?.y).toBeCloseTo(-25);
        expect(getHandler(HANDLERS.EDGE_TOP)?.x).toBeCloseTo(75);
        expect(getHandler(HANDLERS.EDGE_TOP)?.y).toBeCloseTo(25);
        expect(getHandler(HANDLERS.ROTATION)).toMatchObject({ offsetY: -30, rotation: 90 });
        expect(handlers.every(handler => handler.rotation === 90)).toBe(true);
    });

    it("should place the handlers in the corners and edges of an element without rotation", () => {
        const element = createInitializedElement(ELEMENTS.SHAPE, { x1: 0, y1: 0, x2: 100, y2: 50 });
        const handlers = getElementConfig(element)?.getHandlers?.(element) || [];
        const positions = Object.fromEntries(handlers.map(handler => [handler.type, [handler.x, handler.y]]));
        expect(positions[HANDLERS.CORNER_BOTTOM_RIGHT]).toEqual([100, 50]);
        expect(positions[HANDLERS.EDGE_LEFT]).toEqual([0, 25]);
        expect(positions[HANDLERS.ROTATION]).toEqual([50, 0]);
    });

    it("should generate the bounds of the rotated element", () => {
        expect(getElementBounds(createRotatedShape())).toHaveLength(4);
    });

    it("should generate the snapping edges from the rectangle that contains the rotated element", () => {
        const edges = getElementsSnappingEdges([createRotatedShape()]);
        expect(edges.filter(edge => edge.edge === SNAP_EDGE_X).map(edge => Math.round(edge.x as number))).toEqual([25, 75, 50]);
        expect(edges.filter(edge => edge.edge === SNAP_EDGE_Y).map(edge => Math.round(edge.y as number))).toEqual([-25, 75, 25]);
    });
});

describe("texts in shapes", () => {
    // jsdom does not calculate the layout, so we fake the size of the elements used to measure texts
    beforeAll(() => {
        Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 120 });
        Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get: () => 60 });
    });

    afterAll(() => {
        delete (HTMLElement.prototype as any).offsetWidth;
        delete (HTMLElement.prototype as any).offsetHeight;
    });

    it("should grow the shape to fit the text when it is resized, keeping the opposite corner", () => {
        const element = createInitializedElement(ELEMENTS.SHAPE, { x1: 0, y1: 0, x2: 50, y2: 20, text: "Hello" });
        getElementConfig(element)?.onResize?.(element, HANDLERS.CORNER_TOP_LEFT, { ...element }, { dx: 0, dy: 0 }, (value: number) => value);
        expect(element).toMatchObject({ x1: -70, y1: -40, x2: 50, y2: 20 });
    });

    it("should grow the height of the shape when the text changes, keeping the top-left corner", () => {
        const element = createInitializedElement(ELEMENTS.SHAPE, { x1: 0, y1: 0, x2: 200, y2: 20, text: "Hello", textSize: 16 });
        getElementConfig(element)?.onUpdate?.(element, new Set(["textSize"]));
        expect(element).toMatchObject({ x1: 0, y1: 0, x2: 200, y2: 60 });
    });

    it("should measure the text inside the shape when the text changes", () => {
        const element = createInitializedElement(ELEMENTS.SHAPE, { x1: 0, y1: 0, x2: 200, y2: 100, text: "Hello" });
        getElementConfig(element)?.onUpdate?.(element, new Set(["text"]));
        expect([element.textWidth, element.textHeight]).toEqual([120, 60]);
        expect(element.y2).toBe(100);
    });
});

describe("text elements", () => {
    // jsdom does not calculate the layout, so all the texts are measured as 120x60
    beforeAll(() => {
        Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 120 });
        Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get: () => 60 });
    });

    afterAll(() => {
        delete (HTMLElement.prototype as any).offsetWidth;
        delete (HTMLElement.prototype as any).offsetHeight;
    });

    const createText = (values: Record<string, any> = {}) => {
        return createInitializedElement(ELEMENTS.TEXT, { x1: 0, y1: 0, x2: 20, y2: 20, text: "Hello", textAlign: "left", ...values });
    };

    it("should be edited just after it is created", () => {
        expect(getElementConfig({ type: ELEMENTS.TEXT })?.editOnCreate).toBe(true);
    });

    it("should grow with its content, using the alignment of the text", () => {
        const left = createText({ textAlign: "left" });
        updateTextElementSize(left);
        expect(left).toMatchObject({ x1: 0, x2: 120, y1: 0, y2: 60, textWidth: 120, textHeight: 60 });
        const center = createText({ textAlign: "center" });
        updateTextElementSize(center);
        expect(center).toMatchObject({ x1: -50, x2: 70, y1: 0, y2: 60 });
        const right = createText({ textAlign: "right" });
        updateTextElementSize(right);
        expect(right).toMatchObject({ x1: -100, x2: 20, y1: 0, y2: 60 });
    });

    it("should keep the width of texts with a fixed width", () => {
        const element = createText({ autoWidth: false, x2: 300 });
        updateTextElementSize(element);
        expect(element).toMatchObject({ x1: 0, x2: 300, y1: 0, y2: 60 });
    });

    it("should keep the top-left corner of a rotated text when its size changes", () => {
        const element = createText({ rotation: 90 });
        const [prevCorner] = getBoxCorners(element);
        getElementConfig(element)?.onUpdate?.(element, new Set(["text"]));
        const [newCorner] = getBoxCorners(element);
        expect(element.x2 - element.x1).toBe(120);
        expect(element.y2 - element.y1).toBe(60);
        expect(newCorner[0]).toBeCloseTo(prevCorner[0]);
        expect(newCorner[1]).toBeCloseTo(prevCorner[1]);
    });

    it("should update the size when the style of the text changes", () => {
        const element = createText();
        getElementConfig(element)?.onUpdate?.(element, new Set(["textColor"]));
        expect(element.x2).toBe(20);
        getElementConfig(element)?.onUpdate?.(element, new Set(["textSize"]));
        expect(element.x2).toBe(120);
    });

    it("should create a text that grows with its content when clicking", () => {
        const element = createText({ x1: 50, y1: 50, x2: 50, y2: 50 });
        getElementConfig(element)?.onCreateEnd?.(element, null);
        expect(element).toMatchObject({ autoWidth: true, x1: 50, x2: 170, y2: 110 });
    });

    it("should create a text with a fixed width when dragging", () => {
        const element = createText({ x1: 300, y1: 50, x2: 0, y2: 50 });
        getElementConfig(element)?.onCreateEnd?.(element, null);
        expect(element).toMatchObject({ autoWidth: false, x1: 0, x2: 300, y1: 50, y2: 110 });
    });

    it("should fix the width when the text is resized from an edge", () => {
        // the resize tool has already moved the right edge
        const element = createText({ x2: 250 });
        getElementConfig(element)?.onResize?.(element, HANDLERS.EDGE_RIGHT, createText(), { dx: 0, dy: 0 }, (value: number) => value);
        expect(element).toMatchObject({ autoWidth: false, x1: 0, x2: 250, y2: 60 });
    });

    it("should scale the size of the text when it is resized from a corner", () => {
        const snapshot = createText({ x2: 100, textSize: 20 });
        const element = createText({ x2: 200, textSize: 20, autoWidth: false });
        getElementConfig(element)?.onResize?.(element, HANDLERS.CORNER_BOTTOM_RIGHT, snapshot, { dx: 0, dy: 0 }, (value: number) => value);
        expect(element.textSize).toBe(40);
        expect(element).toMatchObject({ x1: 0, x2: 200, y1: 0, y2: 60 });
    });

    it("should limit the size of the text when it is scaled", () => {
        const snapshot = createText({ x2: 100, textSize: 200 });
        const element = createText({ x2: 1000, textSize: 200 });
        getElementConfig(element)?.onResize?.(element, HANDLERS.CORNER_BOTTOM_RIGHT, snapshot, { dx: 0, dy: 0 }, (value: number) => value);
        expect(element.textSize).toBe(TEXT_SIZE_MAX);
    });

    it("should grow with its content again when the left or right edge is double clicked", () => {
        const config = getElementConfig({ type: ELEMENTS.TEXT });
        const element = createText({ autoWidth: false, x2: 300 });
        expect(config?.onHandlerDoubleClick?.(element, HANDLERS.EDGE_RIGHT)).toEqual({ autoWidth: true });
        expect(config?.onHandlerDoubleClick?.(element, HANDLERS.EDGE_LEFT)).toEqual({ autoWidth: true });
        expect(config?.onHandlerDoubleClick?.(element, HANDLERS.CORNER_TOP_LEFT)).toBe(null);
        expect(config?.onHandlerDoubleClick?.(createText({ autoWidth: true }), HANDLERS.EDGE_RIGHT)).toBe(null);
    });

    it("should update the size when the width mode changes", () => {
        const element = createText({ autoWidth: true, x2: 300 });
        getElementConfig(element)?.onUpdate?.(element, new Set(["autoWidth"]));
        expect(element.x2).toBe(120);
    });

    it("should not display the handlers of the top and bottom edges", () => {
        const handlers = getElementConfig({ type: ELEMENTS.TEXT })?.getHandlers?.(createText()) || [];
        const types = handlers.map(handler => handler.type);
        expect(types).not.toContain(HANDLERS.EDGE_TOP);
        expect(types).not.toContain(HANDLERS.EDGE_BOTTOM);
        expect(types).toContain(HANDLERS.EDGE_LEFT);
        expect(types).toContain(HANDLERS.CORNER_BOTTOM_RIGHT);
        expect(types).toContain(HANDLERS.ROTATION);
    });

    it("should not be narrower than the size of the text", () => {
        expect(getElementMinimumSize(createText({ textSize: 32 }))).toEqual([32, 1]);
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

describe("arrows", () => {
    const createArrow = (values: Record<string, any> = {}) => createInitializedElement(ELEMENTS.ARROW, { x1: 0, y1: 0, x2: 100, y2: 0, ...values });
    const identity = (value: number) => value;

    it("should initialize arrows without bend and bindings", () => {
        expect(createArrow()).toMatchObject({ bend: 0, startElement: null, endElement: null });
    });

    it("should display the middle handler in the middle of the curve", () => {
        const handlers = getElementConfig(createArrow({ bend: 20 }))?.getHandlers?.(createArrow({ bend: 20 })) || [];
        expect(handlers.find((handler: any) => handler.type === HANDLERS.NODE_MIDDLE)).toMatchObject({ x: 50, y: 20 });
    });

    it("should not display the middle handler in connectors", () => {
        const element = createArrow({ arrowShape: "connector" });
        const handlers = getElementConfig(element)?.getHandlers?.(element) || [];
        expect(handlers.map((handler: any) => handler.type)).toEqual([HANDLERS.NODE_START, HANDLERS.NODE_END]);
    });

    it("should change the bend when the middle handler is moved", () => {
        const element = createArrow();
        const snapshot = { ...element };
        getElementConfig(element)?.onResize?.(element, HANDLERS.NODE_MIDDLE, snapshot, { dx: 10, dy: 60 } as any, identity);
        expect(element.bend).toBe(60);
        // the arrow is straight when the middle handler is near the line
        getElementConfig(element)?.onResize?.(element, HANDLERS.NODE_MIDDLE, snapshot, { dx: 0, dy: GRID_SIZE - 1 } as any, identity);
        expect(element.bend).toBe(0);
    });

    it("should include the curve in the bounding rectangle", () => {
        const [[, y1], [, y2]] = getElementsBoundingRectangle([createArrow({ bend: 40 })]);
        expect(y1).toBe(0);
        expect(y2).toBeGreaterThan(30);
        expect(y2).toBeLessThanOrEqual(40);
    });

    it("should save the bend and the bindings in the history", () => {
        const element = createArrow();
        expect(getElementConfig(element)?.getUpdatedFields?.(element, element)).toEqual([FIELDS.BEND, FIELDS.START_ELEMENT, FIELDS.END_ELEMENT]);
    });
});
