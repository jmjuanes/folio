import { jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";

const editor: any = {
    page: { zoom: 1 },
    getElements: jest.fn(() => []),
    getSelection: jest.fn(() => []),
    importElements: jest.fn(),
    fitZoomToSelection: jest.fn(),
    setZoom: jest.fn(),
    dispatchChange: jest.fn(),
    update: jest.fn(),
};
const close = jest.fn();

// note: images can not be generated in jsdom
jest.unstable_mockModule("../../lib/export.ts", () => ({
    exportToDataURL: () => Promise.resolve("data:image/png;base64,"),
}));
jest.unstable_mockModule("../../contexts/editor.tsx", () => ({
    useEditor: () => editor,
}));
jest.unstable_mockModule("../../contexts/surface.tsx", () => ({
    useSurface: () => ({ close }),
}));

const { MermaidContent } = await import("../mermaid.tsx");

const writeCode = (code: string) => {
    fireEvent.change(screen.getByLabelText("Mermaid code"), { target: { value: code } });
};

describe("MermaidContent", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        render(<MermaidContent />);
    });

    it("should insert the diagram in the board", async () => {
        expect(screen.getByText("Insert diagram")).toBeDisabled();
        writeCode("sequenceDiagram\nA->>B: Hello");
        await screen.findByAltText("Preview of the diagram");
        fireEvent.click(screen.getByText("Insert diagram"));
        const elements: any = editor.importElements.mock.calls[0][0];
        expect(elements.map((element: any) => element.text).filter(Boolean)).toEqual(["A", "B", "Hello"]);
        expect(editor.dispatchChange).toHaveBeenCalled();
        expect(close).toHaveBeenCalled();
    });

    it("should display the errors of the code", async () => {
        writeCode("flowchart TD\nA[Text");
        expect(await screen.findByRole("alert")).toHaveTextContent(`Line 2: "]" is missing in the node "A".`);
        expect(screen.getByText("Insert diagram")).toBeDisabled();
    });
});
