import { HANDLERS } from "../../constants.ts";
import {
    getBoxCenter,
    getBoxCorners,
    getBoxTransform,
    isPointInBox,
    rotateBoxPoints,
    resizeBox,
    getHandlerAnchor,
    resizeBoxFromHandler,
} from "../box.ts";
import type { Box } from "../box.ts";

// @description check that two lists of points are equal (with precision)
const expectPoints = (points: number[][], expected: number[][]) => {
    expect(points).toHaveLength(expected.length);
    points.forEach((point, index) => {
        expect(point[0]).toBeCloseTo(expected[index][0]);
        expect(point[1]).toBeCloseTo(expected[index][1]);
    });
};

// @description check that two boxes are equal (with precision)
const expectBox = (box: any, expected: any) => {
    ["x1", "y1", "x2", "y2"].forEach(key => {
        expect(box[key]).toBeCloseTo(expected[key]);
    });
};

describe("getBoxCenter", () => {
    it("should return the center of the box", () => {
        expect(getBoxCenter({ x1: 0, y1: 10, x2: 100, y2: 50 })).toEqual([50, 30]);
    });
});

describe("rotateBoxPoints", () => {
    it("should not change the points of a box without rotation", () => {
        const points: [number, number][] = [[0, 0], [10, 20]];
        expect(rotateBoxPoints({ x1: 0, y1: 0, x2: 100, y2: 50 }, points)).toEqual(points);
    });

    it("should rotate the points clockwise around the center of the box", () => {
        const box = { x1: 0, y1: 0, x2: 100, y2: 100, rotation: 90 };
        expectPoints(rotateBoxPoints(box, [[100, 50]]), [[50, 100]]);
    });
});

describe("getBoxCorners", () => {
    it("should return the corners of the box", () => {
        expect(getBoxCorners({ x1: 0, y1: 0, x2: 100, y2: 50 })).toEqual([[0, 0], [100, 0], [100, 50], [0, 50]]);
    });

    it("should return the corners of a box that does not start in the top-left corner", () => {
        expect(getBoxCorners({ x1: 100, y1: 50, x2: 0, y2: 0 })).toEqual([[0, 0], [100, 0], [100, 50], [0, 50]]);
    });

    it("should return the corners of a rotated box", () => {
        // a 100x50 box rotated 90 degrees around (50, 25)
        const corners = getBoxCorners({ x1: 0, y1: 0, x2: 100, y2: 50, rotation: 90 });
        expectPoints(corners, [[75, -25], [75, 75], [25, 75], [25, -25]]);
    });
});

describe("getBoxTransform", () => {
    it("should move the content to the box and rotate it around its center", () => {
        expect(getBoxTransform({ x1: 10, y1: 20, x2: 110, y2: 70, rotation: 30 })).toBe("translate(10,20) rotate(30, 50, 25)");
        expect(getBoxTransform({ x1: 110, y1: 70, x2: 10, y2: 20 })).toBe("translate(10,20) rotate(0, 50, 25)");
    });
});

describe("isPointInBox", () => {
    it("should check if the point is inside a box without rotation", () => {
        const box = { x1: 0, y1: 0, x2: 100, y2: 50 };
        expect(isPointInBox(box, [50, 25])).toBe(true);
        expect(isPointInBox(box, [100, 50])).toBe(true);
        expect(isPointInBox(box, [101, 25])).toBe(false);
    });

    it("should use the rotation of the box", () => {
        // a 100x10 box rotated 90 degrees is a vertical box from (45, -45) to (55, 55)
        const box = { x1: 0, y1: 0, x2: 100, y2: 10, rotation: 90 };
        expect(isPointInBox(box, [50, -40])).toBe(true);
        expect(isPointInBox(box, [90, 5])).toBe(false);
    });

    it("should support boxes that do not start in the top-left corner", () => {
        expect(isPointInBox({ x1: 100, y1: 50, x2: 0, y2: 0 }, [50, 25])).toBe(true);
    });
});

describe("resizeBox", () => {
    it("should keep the anchor point of a box without rotation", () => {
        const box = { x1: 0, y1: 0, x2: 100, y2: 50 };
        expectBox(resizeBox(box, 200, 100, [0, 0]), { x1: 0, y1: 0, x2: 200, y2: 100 });
        expectBox(resizeBox(box, 200, 100, [1, 1]), { x1: -100, y1: -50, x2: 100, y2: 50 });
        expectBox(resizeBox(box, 200, 100, [0.5, 0.5]), { x1: -50, y1: -25, x2: 150, y2: 75 });
    });

    it("should keep the anchor point of a rotated box in the same position of the screen", () => {
        const box: Box = { x1: 0, y1: 0, x2: 100, y2: 50, rotation: 30 };
        const [prevCorner] = getBoxCorners(box);
        const newBox = { ...resizeBox(box, 160, 80, [0, 0]), rotation: 30 };
        const [newCorner] = getBoxCorners(newBox);
        expect(newBox.x2 - newBox.x1).toBeCloseTo(160);
        expect(newBox.y2 - newBox.y1).toBeCloseTo(80);
        expectPoints([newCorner], [prevCorner]);
    });
});

describe("getHandlerAnchor", () => {
    it("should return the opposite point of each handler", () => {
        expect(getHandlerAnchor(HANDLERS.CORNER_TOP_LEFT)).toEqual([1, 1]);
        expect(getHandlerAnchor(HANDLERS.CORNER_TOP_RIGHT)).toEqual([0, 1]);
        expect(getHandlerAnchor(HANDLERS.CORNER_BOTTOM_LEFT)).toEqual([1, 0]);
        expect(getHandlerAnchor(HANDLERS.CORNER_BOTTOM_RIGHT)).toEqual([0, 0]);
        expect(getHandlerAnchor(HANDLERS.EDGE_TOP)).toEqual([0, 1]);
        expect(getHandlerAnchor(HANDLERS.EDGE_BOTTOM)).toEqual([0, 0]);
        expect(getHandlerAnchor(HANDLERS.EDGE_LEFT)).toEqual([1, 0]);
        expect(getHandlerAnchor(HANDLERS.EDGE_RIGHT)).toEqual([0, 0]);
    });
});

describe("resizeBoxFromHandler", () => {
    const box = { x1: 0, y1: 0, x2: 100, y2: 50 };

    it("should move the corners of a box without rotation", () => {
        expectBox(resizeBoxFromHandler(box, HANDLERS.CORNER_TOP_LEFT, -10, -20), { x1: -10, y1: -20, x2: 100, y2: 50 });
        expectBox(resizeBoxFromHandler(box, HANDLERS.CORNER_TOP_RIGHT, 10, -20), { x1: 0, y1: -20, x2: 110, y2: 50 });
        expectBox(resizeBoxFromHandler(box, HANDLERS.CORNER_BOTTOM_LEFT, -10, 20), { x1: -10, y1: 0, x2: 100, y2: 70 });
        expectBox(resizeBoxFromHandler(box, HANDLERS.CORNER_BOTTOM_RIGHT, 10, 20), { x1: 0, y1: 0, x2: 110, y2: 70 });
    });

    it("should move only one side when resizing from an edge", () => {
        expectBox(resizeBoxFromHandler(box, HANDLERS.EDGE_TOP, 30, -20), { x1: 0, y1: -20, x2: 100, y2: 50 });
        expectBox(resizeBoxFromHandler(box, HANDLERS.EDGE_BOTTOM, 30, 20), { x1: 0, y1: 0, x2: 100, y2: 70 });
        expectBox(resizeBoxFromHandler(box, HANDLERS.EDGE_LEFT, -10, 30), { x1: -10, y1: 0, x2: 100, y2: 50 });
        expectBox(resizeBoxFromHandler(box, HANDLERS.EDGE_RIGHT, 10, 30), { x1: 0, y1: 0, x2: 110, y2: 50 });
    });

    it("should use the movement in the coordinates of a rotated box", () => {
        // the box is rotated 90 degrees, so moving the pointer down makes the box wider
        const rotated: Box = { ...box, rotation: 90 };
        const newBox = { ...resizeBoxFromHandler(rotated, HANDLERS.EDGE_RIGHT, 0, 20), rotation: 90 };
        expect(newBox.x2 - newBox.x1).toBeCloseTo(120);
        expect(newBox.y2 - newBox.y1).toBeCloseTo(50);
        // the left edge does not move
        expectPoints([getBoxCorners(newBox)[0], getBoxCorners(newBox)[3]], [getBoxCorners(rotated)[0], getBoxCorners(rotated)[3]]);
    });

    it("should keep the opposite corner of a rotated box", () => {
        const rotated: Box = { ...box, rotation: 45 };
        const newBox = { ...resizeBoxFromHandler(rotated, HANDLERS.CORNER_TOP_LEFT, -15, 5), rotation: 45 };
        expectPoints([getBoxCorners(newBox)[2]], [getBoxCorners(rotated)[2]]);
    });

    it("should keep the proportions of the box", () => {
        const newBox = resizeBoxFromHandler(box, HANDLERS.CORNER_BOTTOM_RIGHT, 100, 0, { keepAspectRatio: true });
        expect((newBox.x2 - newBox.x1) / (newBox.y2 - newBox.y1)).toBeCloseTo(2);
        expect(newBox.x1).toBe(0);
        expect(newBox.y1).toBe(0);
    });

    it("should ignore the proportions when resizing from an edge", () => {
        expectBox(resizeBoxFromHandler(box, HANDLERS.EDGE_RIGHT, 100, 0, { keepAspectRatio: true }), { x1: 0, y1: 0, x2: 200, y2: 50 });
    });

    it("should not flip the box or make it smaller than the minimum size", () => {
        expectBox(resizeBoxFromHandler(box, HANDLERS.CORNER_BOTTOM_RIGHT, -500, -500, { minWidth: 20, minHeight: 10 }), { x1: 0, y1: 0, x2: 20, y2: 10 });
        expectBox(resizeBoxFromHandler(box, HANDLERS.EDGE_LEFT, 500, 0), { x1: 99, y1: 0, x2: 100, y2: 50 });
    });
});
