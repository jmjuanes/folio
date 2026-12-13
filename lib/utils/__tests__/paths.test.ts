import { describe, it, expect } from "@jest/globals";
import { POLYGON } from "../../../constants.ts";
import { getPolygonPath, getRectanglePath, getCurvePath, getConnectorPath, getPolygonHatchPath, getEllipseHatchPath } from "../paths.ts";

describe("getPolygonPath", () => {
    it("should return the edges of the polygons", () => {
        expect(getPolygonPath(POLYGON.RECTANGLE, 10, 20)).toHaveLength(4);
        expect(getPolygonPath(POLYGON.DIAMOND, 10, 20)[0]).toEqual([[5, 0], [10, 10]]);
        expect(getPolygonPath(POLYGON.TRIANGLE, 10, 20)).toHaveLength(3);
        expect(getPolygonPath("unknown", 10, 20)).toEqual([]);
    });
});

describe("getRectanglePath", () => {
    it("should return a closed path", () => {
        expect(getRectanglePath([[0, 0], [10, 0], [10, 10], [0, 10]])).toBe("M0,0 L10,0 L10,10 L0,10 Z");
    });
});

describe("getCurvePath", () => {
    it("should return a line without control point", () => {
        expect(getCurvePath([[0, 0], [10, 10]])).toBe("M0,0 L10,10");
    });

    it("should return a quadratic curve with a control point", () => {
        expect(getCurvePath([[0, 0], [10, 0]], [5, 10])).toBe("M0,0 Q5,10 10,0");
    });
});

describe("getConnectorPath", () => {
    it("should start horizontally when the connector is wider than taller", () => {
        expect(getConnectorPath([[0, 0], [200, 100]])).toMatch(/^M0,0 L75,0/);
    });

    it("should start vertically when the connector is taller than wider", () => {
        expect(getConnectorPath([[0, 0], [100, 200]])).toMatch(/^M0,0 L0,75/);
    });

    it("should end in the last point", () => {
        expect(getConnectorPath([[0, 0], [200, 100]]).endsWith("L200,100")).toBe(true);
    });
});

describe("hatch paths", () => {
    it("should generate lines inside the polygon", () => {
        const lines = getPolygonHatchPath(getPolygonPath(POLYGON.RECTANGLE, 100, 100), [50, 50], 0, 10);
        expect(lines.length).toBeGreaterThan(5);
    });

    it("should generate lines inside the ellipse", () => {
        const lines = getEllipseHatchPath(100, 100, [50, 50], Math.PI / 4, 10);
        expect(lines.length).toBeGreaterThan(5);
        lines.forEach(line => line.forEach(([x, y]) => {
            expect(Math.hypot(x - 50, y - 50)).toBeLessThanOrEqual(50.001);
        }));
    });
});
