import { describe, it, expect } from "@jest/globals";
import { ARROW_SHAPES } from "../../constants.ts";
import {
    ARROW_BINDING_GAP,
    isBindableElement,
    getArrowMiddlePoint,
    getArrowControlPoint,
    getArrowCurveControlPoint,
    getArrowBend,
    getBindingPoint,
    getConnectorBindingPoint,
    getBoundArrowPosition,
    getBoundElement,
    updateArrowBindings,
    getBindableElementAt,
    bindArrowEnd,
    unbindArrow,
    isBindingDisabled,
    getHighlightedBoundElements,
} from "../arrows.ts";

const GAP = ARROW_BINDING_GAP;

// @description round the coordinates of a point, to compare them in the tests
const round = (point: number[]): number[] => point.map(value => Math.round(value * 100) / 100);

// @description create a shape centered in (cx, cy) with the provided size
const createShape = (id: string, cx: number, cy: number, width: number = 100, height: number = 100, values: any = {}): any => ({
    id: id,
    type: "shape",
    shape: "rectangle",
    page: "p1",
    x1: cx - width / 2,
    y1: cy - height / 2,
    x2: cx + width / 2,
    y2: cy + height / 2,
    ...values,
});

// @description create an arrow between the provided points
const createArrow = (values: any = {}): any => ({
    id: "arrow",
    type: "arrow",
    page: "p1",
    x1: 0,
    y1: 0,
    x2: 0,
    y2: 0,
    ...values,
});

describe("isBindableElement", () => {
    it("should not allow binding arrows to arrows and drawings", () => {
        expect(isBindableElement({ type: "shape" })).toBe(true);
        expect(isBindableElement({ type: "text" })).toBe(true);
        expect(isBindableElement({ type: "arrow" })).toBe(false);
        expect(isBindableElement({ type: "draw" })).toBe(false);
        expect(isBindableElement(null)).toBe(false);
    });
});

describe("curved arrows", () => {
    it("should return the middle point of the curve", () => {
        // the arrow goes to the right, so a positive bend curves the arrow down
        expect(getArrowMiddlePoint([0, 0], [100, 0], 0)).toEqual([50, 0]);
        expect(round(getArrowMiddlePoint([0, 0], [100, 0], 20))).toEqual([50, 20]);
        expect(round(getArrowMiddlePoint([0, 0], [100, 0], -20))).toEqual([50, -20]);
        expect(round(getArrowMiddlePoint([0, 0], [0, 100], 20))).toEqual([-20, 50]);
    });

    it("should return the control point of the curve", () => {
        expect(round(getArrowControlPoint([0, 0], [100, 0], 20))).toEqual([50, 40]);
    });

    it("should return the bend that makes the curve pass through a point", () => {
        expect(getArrowBend([0, 0], [100, 0], [50, 30])).toBeCloseTo(30);
        expect(getArrowBend([0, 0], [100, 0], [80, -10])).toBeCloseTo(-10);
        // the bend is the opposite of getArrowMiddlePoint
        const point = getArrowMiddlePoint([10, 20], [200, 80], 35);
        expect(getArrowBend([10, 20], [200, 80], point)).toBeCloseTo(35);
    });

    it("should not return a control point for straight arrows and connectors", () => {
        expect(getArrowCurveControlPoint(createArrow({ x2: 100, bend: 0 }))).toBe(null);
        expect(getArrowCurveControlPoint(createArrow({ x2: 100, bend: 20, arrowShape: ARROW_SHAPES.CONNECTOR }))).toBe(null);
        expect(round(getArrowCurveControlPoint(createArrow({ x2: 100, bend: 20 })) as number[])).toEqual([50, 40]);
    });
});

describe("getBindingPoint", () => {
    it("should end the arrow at the side of a rectangle", () => {
        const shape = createShape("a", 0, 0, 100, 60);
        expect(round(getBindingPoint(shape, [200, 0]))).toEqual([50 + GAP, 0]);
        expect(round(getBindingPoint(shape, [0, -200]))).toEqual([0, -30 - GAP]);
        // the arrow points to the center of the element
        expect(round(getBindingPoint(shape, [200, 60], 0))).toEqual([50, 15]);
    });

    it("should end the arrow at the outline of an ellipse", () => {
        const shape = createShape("a", 0, 0, 100, 60, { shape: "ellipse" });
        expect(round(getBindingPoint(shape, [200, 0], 0))).toEqual([50, 0]);
        expect(round(getBindingPoint(shape, [0, 200], 0))).toEqual([0, 30]);
        const [x, y] = getBindingPoint(shape, [100, 100], 0);
        expect((x / 50) ** 2 + (y / 30) ** 2).toBeCloseTo(1);
    });

    it("should end the arrow at the outline of a diamond", () => {
        const shape = createShape("a", 0, 0, 100, 100, { shape: "diamond" });
        expect(round(getBindingPoint(shape, [200, 0], 0))).toEqual([50, 0]);
        expect(round(getBindingPoint(shape, [100, 100], 0))).toEqual([25, 25]);
    });

    it("should end the arrow at the outline of a triangle", () => {
        const shape = createShape("a", 0, 0, 100, 100, { shape: "triangle" });
        expect(round(getBindingPoint(shape, [0, 200], 0))).toEqual([0, 50]);
        expect(round(getBindingPoint(shape, [0, -200], 0))).toEqual([0, -50]);
    });

    it("should use the rotation of the element", () => {
        // a 100x20 rectangle rotated 90 degrees is a vertical rectangle
        const shape = createShape("a", 0, 0, 100, 20, { rotation: 90 });
        expect(round(getBindingPoint(shape, [200, 0], 0))).toEqual([10, 0]);
        expect(round(getBindingPoint(shape, [0, 200], 0))).toEqual([0, 50]);
    });

    it("should return the center when the point is the center of the element", () => {
        expect(getBindingPoint(createShape("a", 10, 20), [10, 20])).toEqual([10, 20]);
    });

    it("should return the center of elements without size", () => {
        expect(round(getBindingPoint(createShape("a", 0, 0, 0, 0), [100, 0], 0))).toEqual([0, 0]);
    });
});

describe("getConnectorBindingPoint", () => {
    it("should end the connector in the middle of the side that faces the point", () => {
        const shape = createShape("a", 0, 0, 100, 60);
        expect(getConnectorBindingPoint(shape, [200, 100], true)).toEqual([50 + GAP, 0]);
        expect(getConnectorBindingPoint(shape, [-200, 100], true)).toEqual([-50 - GAP, 0]);
        expect(getConnectorBindingPoint(shape, [200, 100], false)).toEqual([0, 30 + GAP]);
        expect(getConnectorBindingPoint(shape, [200, -100], false)).toEqual([0, -30 - GAP]);
    });
});

describe("getBoundArrowPosition", () => {
    it("should connect the outlines of two elements", () => {
        const start = createShape("a", 0, 0);
        const end = createShape("b", 300, 0);
        expect(getBoundArrowPosition(createArrow(), start, end)).toEqual({ x1: 50 + GAP, y1: 0, x2: 250 - GAP, y2: 0 });
    });

    it("should keep the position of the end that is not bound", () => {
        const start = createShape("a", 0, 0);
        const arrow = createArrow({ x1: 999, y1: 999, x2: 300, y2: 0 });
        expect(getBoundArrowPosition(arrow, start, null)).toEqual({ x1: 50 + GAP, y1: 0, x2: 300, y2: 0 });
        expect(getBoundArrowPosition(createArrow({ x1: -300, y1: 0, x2: 999, y2: 999 }), null, start)).toEqual({ x1: -300, y1: 0, x2: -50 - GAP, y2: 0 });
    });

    it("should point to the control point of curved arrows", () => {
        const start = createShape("a", 0, 0);
        const end = createShape("b", 300, 0);
        const position = getBoundArrowPosition(createArrow({ bend: 100 }), start, end);
        // the control point is below the line between the centers, so the ends move down
        expect(position.y1).toBeGreaterThan(0);
        expect(position.y2).toBeGreaterThan(0);
        expect(position.x1).toBeLessThanOrEqual(50 + GAP);
    });

    it("should connect the sides of the elements in connectors", () => {
        const start = createShape("a", 0, 0);
        const horizontal = getBoundArrowPosition(createArrow({ arrowShape: ARROW_SHAPES.CONNECTOR }), start, createShape("b", 300, 100));
        expect(horizontal).toEqual({ x1: 50 + GAP, y1: 0, x2: 250 - GAP, y2: 100 });
        const vertical = getBoundArrowPosition(createArrow({ arrowShape: ARROW_SHAPES.CONNECTOR }), start, createShape("b", 100, 300));
        expect(vertical).toEqual({ x1: 0, y1: 50 + GAP, x2: 100, y2: 250 - GAP });
    });
});

describe("getBoundElement", () => {
    const shape = createShape("a", 0, 0);
    const elements = new Map<string, any>([
        ["a", shape],
        ["other", createShape("other", 0, 0, 100, 100, { page: "p2" })],
        ["draw", { id: "draw", type: "draw", page: "p1" }],
    ]);

    it("should return the bound element", () => {
        expect(getBoundElement(elements, createArrow(), "a")).toBe(shape);
    });

    it("should return null for invalid bindings", () => {
        expect(getBoundElement(elements, createArrow(), null)).toBe(null);
        expect(getBoundElement(elements, createArrow(), "missing")).toBe(null);
        expect(getBoundElement(elements, createArrow(), "other")).toBe(null);
        expect(getBoundElement(elements, createArrow(), "draw")).toBe(null);
        expect(getBoundElement(elements, createArrow({ id: "a" }), "a")).toBe(null);
    });
});

describe("updateArrowBindings", () => {
    it("should update the bound ends of the arrows", () => {
        const arrow = createArrow({ startElement: "a", endElement: "b" });
        const elements = [createShape("a", 0, 0), createShape("b", 300, 0), arrow];
        updateArrowBindings(elements);
        expect(arrow).toMatchObject({ x1: 50 + GAP, y1: 0, x2: 250 - GAP, y2: 0 });
        // the arrow follows the elements when they are moved
        elements[1].y1 = elements[1].y1 + 300;
        elements[1].y2 = elements[1].y2 + 300;
        updateArrowBindings(elements);
        // the arrow goes in diagonal, so it ends in the corners of the elements
        expect(arrow.x1).toBeCloseTo(50 + GAP / Math.sqrt(2));
        expect(arrow.y2).toBeCloseTo(300 - 50 - GAP / Math.sqrt(2));
    });

    it("should not change arrows bound to removed elements", () => {
        const arrow = createArrow({ x1: 1, y1: 2, x2: 3, y2: 4, startElement: "missing" });
        updateArrowBindings([arrow]);
        expect(arrow).toMatchObject({ x1: 1, y1: 2, x2: 3, y2: 4, startElement: "missing" });
    });
});

describe("getBindableElementAt", () => {
    const elements = [
        createShape("bottom", 0, 0, 200, 200),
        createShape("top", 0, 0, 100, 100),
        createShape("other-page", 0, 0, 100, 100, { page: "p2" }),
        { id: "line", type: "arrow", page: "p1", x1: -100, y1: -100, x2: 100, y2: 100 },
    ];

    it("should return the top element in the point", () => {
        expect(getBindableElementAt(elements, [0, 0], createArrow())?.id).toBe("top");
        expect(getBindableElementAt(elements, [80, 80], createArrow())?.id).toBe("bottom");
        expect(getBindableElementAt(elements, [500, 500], createArrow())).toBe(null);
    });
});

describe("bindArrowEnd", () => {
    const elements = [createShape("a", 0, 0), createShape("b", 300, 0)];

    it("should bind the end of the arrow to the element in the point", () => {
        const arrow = createArrow();
        bindArrowEnd(elements, arrow, "start", [0, 0]);
        bindArrowEnd(elements, arrow, "end", [300, 10]);
        expect(arrow).toMatchObject({ startElement: "a", endElement: "b" });
        bindArrowEnd(elements, arrow, "end", [150, 10]);
        expect(arrow.endElement).toBe(null);
    });

    it("should not bind both ends to the same element", () => {
        const arrow = createArrow({ startElement: "a" });
        bindArrowEnd(elements, arrow, "end", [10, 10]);
        expect(arrow.endElement).toBe(null);
    });
});

describe("unbindArrow", () => {
    it("should unbind the ends bound to elements that are not in the list", () => {
        const arrow = createArrow({ startElement: "a", endElement: "b" });
        unbindArrow(arrow, new Set(["arrow", "a"]));
        expect(arrow).toMatchObject({ startElement: "a", endElement: null });
        unbindArrow(arrow, new Set(["arrow"]));
        expect(arrow).toMatchObject({ startElement: null, endElement: null });
    });

    it("should ignore other elements", () => {
        const shape = createShape("a", 0, 0, 100, 100, { startElement: "b" });
        unbindArrow(shape, new Set());
        expect(shape.startElement).toBe("b");
    });
});

describe("isBindingDisabled", () => {
    it("should disable the binding when the alt key is pressed", () => {
        expect(isBindingDisabled({ nativeEvent: { altKey: true } })).toBe(true);
        expect(isBindingDisabled({ nativeEvent: { altKey: false } })).toBe(false);
        expect(isBindingDisabled({})).toBe(false);
    });
});

describe("getHighlightedBoundElements", () => {
    it("should return the elements bound to the selected arrows or to the arrows being created", () => {
        const elements = [
            createShape("a", 0, 0),
            createShape("b", 300, 0),
            createShape("c", 600, 0),
            createArrow({ id: "selected", selected: true, startElement: "a", endElement: "missing" }),
            createArrow({ id: "creating", creating: true, startElement: "a", endElement: "b" }),
            createArrow({ id: "other", startElement: "c" }),
        ];
        expect(getHighlightedBoundElements(elements).map(el => el.id)).toEqual(["a", "b"]);
    });
});
