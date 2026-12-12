import { render } from "@testing-library/react";
import "@testing-library/jest-dom";
import { SHAPES, FILL_STYLES, STROKES } from "../../../constants.ts";
import { ShapeElement } from "../shape.tsx";

const renderShape = (props: any = {}) => {
    return render(
        <svg>
            <ShapeElement id="s1" x1={10} y1={20} x2={110} y2={70} shape={SHAPES.RECTANGLE} fillColor="#ff0000" fillStyle={FILL_STYLES.SOLID} strokeColor="#000000" strokeWidth={2} strokeStyle={STROKES.SOLID} {...props} />
        </svg>,
    );
};

describe("<ShapeElement />", () => {
    it("should render the area to select the element with the size of the box", () => {
        const { container } = renderShape();
        const rect = container.querySelector(`rect[data-element="s1"]`);
        expect(rect).toBeInTheDocument();
        expect(rect).toHaveAttribute("width", "100");
        expect(rect).toHaveAttribute("height", "50");
    });

    it("should move the shape to its position and rotate it around its center", () => {
        const { container } = renderShape({ rotation: 30 });
        expect(container.querySelector("g")).toHaveAttribute("transform", "translate(10,20) rotate(30, 50, 25)");
    });

    it("should not rotate shapes without rotation", () => {
        const { container } = renderShape();
        expect(container.querySelector("g")).toHaveAttribute("transform", "translate(10,20) rotate(0, 50, 25)");
    });

    it("should render a polygon with the lines of the rectangle", () => {
        const { container } = renderShape();
        expect(container.querySelector("polygon")).toHaveAttribute("points", "0,0 100,0 100,50 0,50");
        expect(container.querySelectorAll("line")).toHaveLength(4);
    });

    it("should render ellipses", () => {
        const { container } = renderShape({ shape: SHAPES.ELLIPSE });
        const ellipses = container.querySelectorAll("ellipse");
        expect(ellipses).toHaveLength(2);
        expect(ellipses[0]).toHaveAttribute("rx", "50");
        expect(ellipses[0]).toHaveAttribute("ry", "25");
    });

    it("should render the hatch fill", () => {
        const { container } = renderShape({ fillStyle: FILL_STYLES.HATCH });
        expect(container.querySelector("polygon")).toBe(null);
        expect(container.querySelectorAll("path").length).toBeGreaterThan(0);
    });

    it("should not fill transparent shapes", () => {
        const { container } = renderShape({ fillColor: "transparent" });
        expect(container.querySelector("polygon")).toBe(null);
    });
});
