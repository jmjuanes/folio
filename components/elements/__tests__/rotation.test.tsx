import { render } from "@testing-library/react";
import "@testing-library/jest-dom";
import { ImageElement } from "../image.tsx";
import { AssetsProvider } from "../../../contexts/assets.jsx";
import { TextElement } from "../text.tsx";
import { DrawElement } from "../draw.tsx";
import { NodeHandler, ResizeHandler } from "../../handlers.tsx";

// note: the box of the elements is not rotated, and the rotation (in degrees) is applied around its center
describe("rotation of the elements", () => {
    it("should rotate images around their center", () => {
        const { container } = render(
            <AssetsProvider value={{ a1: { type: "image", src: "data:image/png;base64,1" } }}>
                <svg>
                    <ImageElement id="i1" x1={10} y1={20} x2={110} y2={70} rotation={45} assetId="a1" />
                </svg>
            </AssetsProvider>,
        );
        expect(container.querySelector("g")).toHaveAttribute("transform", "translate(10,20) rotate(45, 50, 25)");
    });

    it("should rotate texts around their center", () => {
        const { container } = render(
            <svg>
                <TextElement id="t1" x1={0} y1={0} x2={200} y2={40} rotation={90} text="Hello" />
            </svg>,
        );
        expect(container.querySelector("g")).toHaveAttribute("transform", "translate(0,0) rotate(90, 100, 20)");
    });

    it("should rotate drawings around their center", () => {
        const { container } = render(
            <svg>
                <DrawElement id="d1" x1={0} y1={0} x2={40} y2={20} rotation={180} points={[{ x: 0, y: 0 }, { x: 40, y: 20 }]} />
            </svg>,
        );
        expect(container.querySelector("g")).toHaveAttribute("transform", "translate(0,0) rotate(180, 20, 10)");
    });

    it("should not rotate drawings while they are being created", () => {
        const { container } = render(
            <svg>
                <DrawElement id="d1" x1={5} y1={6} x2={40} y2={20} rotation={180} points={[{ x: 0, y: 0 }]} creating={true} />
            </svg>,
        );
        expect(container.querySelector("g")).toHaveAttribute("transform", "translate(5,6)");
    });
});

describe("rotation of the handlers", () => {
    it("should rotate the resize handlers with the angle in degrees", () => {
        const { container } = render(
            <svg>
                <ResizeHandler type="corner-top-left" x={10} y={20} width={12} height={12} radius={4} zoom={1} rotation={30} />
            </svg>,
        );
        expect(container.querySelector("g")).toHaveAttribute("transform", "rotate(30, 10, 20)");
    });

    it("should rotate the rotation handler with its offset", () => {
        const { container } = render(
            <svg>
                <NodeHandler type="rotation" x={10} y={20} radius={6} zoom={1} rotation={90} offsetX={0} offsetY={-30} />
            </svg>,
        );
        expect(container.querySelector("g")).toHaveAttribute("transform", "rotate(90, 10, 20)");
        expect(container.querySelector("circle")).toHaveAttribute("cy", "-10");
    });
});
