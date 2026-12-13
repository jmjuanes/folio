import { render } from "@testing-library/react";
import "@testing-library/jest-dom";
import { ARROWHEADS, ARROW_SHAPES, STROKES } from "../../../constants.ts";
import { ArrowElement, getArrowheadsDirection } from "../arrow.tsx";
import { getArrowheadPath } from "../arrow-head.tsx";

const renderArrow = (props: any = {}) => {
    return render(
        <svg>
            <ArrowElement id="a1" x1={10} y1={20} x2={110} y2={20} strokeColor="#000000" strokeWidth={2} strokeStyle={STROKES.SOLID} startArrowhead={ARROWHEADS.NONE} endArrowhead={ARROWHEADS.ARROW} {...props} />
        </svg>,
    );
};

// @description get the path of the line of the arrow
const getLinePath = (container: HTMLElement): string => {
    return container.querySelectorAll(`path[data-element="a1"]`)[0]?.getAttribute("d") || "";
};

describe("<ArrowElement />", () => {
    it("should render a straight line relative to the position of the arrow", () => {
        const { container } = renderArrow();
        expect(container.querySelector("g")).toHaveAttribute("transform", "translate(10,20)");
        expect(getLinePath(container)).toBe("M0,0 L100,0");
    });

    it("should render a curve using the bend of the arrow", () => {
        const { container } = renderArrow({ bend: 20 });
        // the control point is twice the bend from the middle of the line
        expect(getLinePath(container)).toBe("M0,0 Q50,40 100,0");
    });

    it("should render connectors without curve", () => {
        const { container } = renderArrow({ arrowShape: ARROW_SHAPES.CONNECTOR, bend: 20, y2: 120 });
        expect(getLinePath(container)).not.toContain("Q");
        expect(getLinePath(container)).toContain("A");
    });

    it("should render only the enabled arrowheads", () => {
        const { container } = renderArrow();
        // line, end arrowhead and the transparent line to select the arrow
        expect(container.querySelectorAll(`path[data-element="a1"]`)).toHaveLength(3);
        const both = renderArrow({ startArrowhead: ARROWHEADS.TRIANGLE });
        expect(both.container.querySelectorAll(`path[data-element="a1"]`)).toHaveLength(4);
    });
});

describe("getArrowheadsDirection", () => {
    it("should point the arrowheads to the other end in straight arrows", () => {
        expect(getArrowheadsDirection({ id: "a", x1: 0, y1: 0, x2: 100, y2: 0 })).toEqual([[100, 0], [0, 0]]);
    });

    it("should point the arrowheads to the control point in curved arrows", () => {
        expect(getArrowheadsDirection({ id: "a", x1: 0, y1: 0, x2: 100, y2: 0, bend: 20 })).toEqual([[50, 40], [50, 40]]);
    });

    it("should align the arrowheads with the start and the end of the connectors", () => {
        const horizontal = { id: "a", x1: 0, y1: 0, x2: 100, y2: 50, arrowShape: ARROW_SHAPES.CONNECTOR };
        expect(getArrowheadsDirection(horizontal)).toEqual([[100, 0], [0, 50]]);
        const vertical = { id: "a", x1: 0, y1: 0, x2: 50, y2: 100, arrowShape: ARROW_SHAPES.CONNECTOR };
        expect(getArrowheadsDirection(vertical)).toEqual([[0, 100], [50, 0]]);
    });
});

describe("getArrowheadPath", () => {
    const base = { x: 100, y: 0, x2: 0, y2: 0, strokeWidth: 2 };

    it("should end the arrowhead in the end of the arrow", () => {
        expect(getArrowheadPath({ ...base, type: ARROWHEADS.ARROW })).toContain("L100,0");
    });

    it("should close the triangle and the square arrowheads", () => {
        expect(getArrowheadPath({ ...base, type: ARROWHEADS.TRIANGLE }).endsWith("Z")).toBe(true);
        expect(getArrowheadPath({ ...base, type: ARROWHEADS.SQUARE }).endsWith("Z")).toBe(true);
        expect(getArrowheadPath({ ...base, type: ARROWHEADS.ARROW }).endsWith("Z")).toBe(false);
    });

    it("should render circles and segments", () => {
        expect(getArrowheadPath({ ...base, type: ARROWHEADS.CIRCLE })).toContain("A");
        expect(getArrowheadPath({ ...base, type: ARROWHEADS.SEGMENT })).toMatch(/^M.*L/);
    });

    it("should return an empty path for unknown types", () => {
        expect(getArrowheadPath({ ...base, type: ARROWHEADS.NONE })).toBe("");
    });
});
