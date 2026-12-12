import { jest } from "@jest/globals";
import { render, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import { TextElement } from "../text.tsx";

const renderText = (props: any = {}) => {
    return render(
        <svg>
            <TextElement id="t1" x1={0} y1={0} x2={200} y2={40} text="Hello" textSize={24} textHeight={40} {...props} />
        </svg>,
    );
};

describe("<TextElement />", () => {
    it("should display the text", () => {
        const { container } = renderText();
        expect(container).toHaveTextContent("Hello");
    });

    it("should not wrap texts that grow with their content", () => {
        const { container } = renderText({ autoWidth: true });
        expect(container.querySelector("foreignObject div")).toHaveStyle({ whiteSpace: "pre" });
    });

    it("should wrap texts with a fixed width", () => {
        const { container } = renderText({ autoWidth: false });
        expect(container.querySelector("foreignObject div")).toHaveStyle({ whiteSpace: "pre-wrap" });
    });

    it("should only send the new text when it is edited", () => {
        const onChange = jest.fn();
        const { container } = renderText({ editing: true, onChange: onChange });
        const textarea = container.querySelector("textarea") as HTMLTextAreaElement;
        expect(textarea).toHaveAttribute("wrap", "soft");
        fireEvent.change(textarea, { target: { value: "Hello world" } });
        expect(onChange).toHaveBeenCalledWith(["text"], ["Hello world"]);
    });

    it("should not wrap the text while editing texts that grow with their content", () => {
        const { container } = renderText({ editing: true, autoWidth: true });
        expect(container.querySelector("textarea")).toHaveAttribute("wrap", "off");
    });
});
