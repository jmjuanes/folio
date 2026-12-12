import { HANDLERS } from "../../constants.ts";
import {
    isCornerHandler,
    isEdgeHandler,
    isVerticalEdgeHandler,
    isHorizontalEdgeHandler,
    isNodeHandler,
    isRotationHandler,
} from "../handlers.ts";

describe("handlers", () => {
    it("should detect corner and edge handlers", () => {
        expect(isCornerHandler(HANDLERS.CORNER_TOP_LEFT)).toBe(true);
        expect(isCornerHandler(HANDLERS.EDGE_TOP)).toBe(false);
        expect(isEdgeHandler(HANDLERS.EDGE_LEFT)).toBe(true);
        expect(isEdgeHandler(HANDLERS.CORNER_BOTTOM_RIGHT)).toBe(false);
    });

    it("should detect vertical and horizontal edges", () => {
        expect(isVerticalEdgeHandler(HANDLERS.EDGE_TOP)).toBe(true);
        expect(isVerticalEdgeHandler(HANDLERS.EDGE_LEFT)).toBe(false);
        expect(isHorizontalEdgeHandler(HANDLERS.EDGE_RIGHT)).toBe(true);
        expect(isHorizontalEdgeHandler(HANDLERS.EDGE_BOTTOM)).toBe(false);
    });

    it("should detect node and rotation handlers", () => {
        expect(isNodeHandler(HANDLERS.NODE_START)).toBe(true);
        expect(isNodeHandler(HANDLERS.ROTATION)).toBe(false);
        expect(isRotationHandler(HANDLERS.ROTATION)).toBe(true);
        expect(isRotationHandler(HANDLERS.CORNER_TOP_LEFT)).toBe(false);
    });
});
