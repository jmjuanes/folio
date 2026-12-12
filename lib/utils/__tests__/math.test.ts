import {
    getPointsDistance,
    getBoundingRectangle,
    simplifyPath,
    getPointDistanceToLine,
    snapAngle,
    normalizeAngle,
    rotatePoints,
    convertDegreesToRadians,
    measureText,
} from "../math.ts";
import type { Point } from "../math.ts";


describe("getPointsDistance", () => {
    it("should calculate the distance between two points", () => {
        expect(getPointsDistance([0,0], [10,0])).toEqual(10);
    });

    it("should calculate the distance between the given points", () => {
        expect(getPointsDistance([0,0], [10,0], [10,5])).toEqual(15);
    });
});

describe("getBoundingRectangle", () => {
    it("should generate the bounds", () => {
        const originalBounds = [ [ 10, 10 ], [ 15, 15 ], [ 12, 5 ], [5, 20 ]] as Point[];
        const newBounds = getBoundingRectangle(originalBounds);

        expect(newBounds[0][0]).toEqual(5);
        expect(newBounds[1][0]).toEqual(15);
        expect(newBounds[0][1]).toEqual(5);
        expect(newBounds[1][1]).toEqual(20);
    });
});

describe("simplifyPath", () => {
    const points: Point[] = [
        [ 0, 0 ], [ 1, 0.1 ], [ 2, -0.1 ], [ 3, 5 ], [ 4, 6 ], [ 5, 7 ], [ 6, 8.1 ], [ 7, 9 ], [ 8, 9 ], [ 9, 9 ],
    ];

    it("should return the same start and end", () => {
        const newPoints = simplifyPath(points, 1);

        expect(newPoints[0][0]).toBe(points[0][0]);
        expect(newPoints[0][1]).toBe(points[0][1]);
        expect(newPoints[newPoints.length - 1][0]).toBe(points[points.length - 1][0]);
        expect(newPoints[newPoints.length - 1][1]).toBe(points[points.length - 1][1]);
    });

    it("should return less points", () => {
        const newPoints = simplifyPath(points, 1);

        expect(newPoints.length).toBeLessThan(points.length);
    });

    it("should return points in the original points list", () => {
        const newPoints = simplifyPath(points, 1);

        expect(newPoints[1][0]).toBe(points[2][0]);
        expect(newPoints[1][1]).toBe(points[2][1]);
        expect(newPoints[2][0]).toBe(points[3][0]);
        expect(newPoints[2][1]).toBe(points[3][1]);
        expect(newPoints[3][0]).toBe(points[7][0]);
        expect(newPoints[3][1]).toBe(points[7][1]);
    });
});

describe("getPointDistanceToLine", () => {
    it("should return the distance of a point to the given line", () => {
        const distance = getPointDistanceToLine([1, 4], [[2, 3], [5, 6]]);

        expect(distance).toEqual(expect.closeTo(1.41421, 5));
    });
});

describe("angles", () => {
    it("should snap an angle in degrees to increments of 15 degrees", () => {
        expect(snapAngle(7)).toBe(0);
        expect(snapAngle(8)).toBe(15);
        expect(snapAngle(44)).toBe(45);
        expect(snapAngle(44, 10)).toBe(40);
    });

    it("should normalize an angle in degrees between 0 and 360", () => {
        expect(normalizeAngle(0)).toBe(0);
        expect(normalizeAngle(360)).toBe(0);
        expect(normalizeAngle(370)).toBe(10);
        expect(normalizeAngle(-90)).toBe(270);
    });

    it("should rotate points clockwise in the coordinates of the screen", () => {
        const [point] = rotatePoints([[10, 0]], [0, 0], convertDegreesToRadians(90));
        expect(point[0]).toBeCloseTo(0);
        expect(point[1]).toBeCloseTo(10);
    });
});

describe("measureText", () => {
    const getMeasureElement = () => document.querySelector("pre") as HTMLPreElement;

    it("should return an empty size for empty texts", () => {
        expect(measureText("", 16, "sans-serif", "100px")).toEqual([0, 0]);
    });

    it("should wrap the text in the provided width", () => {
        measureText("Hello", 16, "sans-serif", "100px");
        expect(getMeasureElement().style.whiteSpace).toBe("pre-wrap");
        expect(getMeasureElement().style.maxWidth).toBe("100px");
        expect(getMeasureElement().style.fontSize).toBe("16px");
    });

    it("should not wrap the text if wrap is disabled", () => {
        measureText("Hello", 16, "sans-serif", "100px", false);
        expect(getMeasureElement().style.whiteSpace).toBe("pre");
        expect(getMeasureElement().style.maxWidth).toBe("none");
    });
});
