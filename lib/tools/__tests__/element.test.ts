import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import { ELEMENTS, TOOLS } from "../../../constants.ts";
import { createEditor } from "../../editor.ts";
import { defaultTools } from "../index.ts";

// @description generate a pointer event
const createEvent = (values: Record<string, any> = {}): any => ({
    originalX: 100,
    originalY: 100,
    currentX: 100,
    currentY: 100,
    dx: 0,
    dy: 0,
    shiftKey: false,
    ...values,
});

describe("ElementTool", () => {
    let editor: any = null;

    beforeEach(() => {
        editor = createEditor({ tools: defaultTools });
        editor.dispatchChange = jest.fn();
        editor.update = jest.fn();
    });

    // @description create an element of the provided type with the element tool
    const createElementWithTool = (type: string, moveEvent: any = createEvent()): any => {
        editor.setCurrentTool(TOOLS.ELEMENT, { type: type });
        const tool = editor.getCurrentTool();
        tool.onPointerDown(createEvent());
        tool.onPointerMove(moveEvent);
        tool.onPointerUp(moveEvent);
        return editor.elements[editor.elements.length - 1];
    };

    it("should start editing the elements that are edited when they are created", () => {
        const element = createElementWithTool(ELEMENTS.TEXT);
        expect(element.editing).toBe(true);
        expect(element.selected).toBe(true);
        expect(editor.getCurrentTool().id).toBe(TOOLS.SELECT);
    });

    it("should not edit other elements when they are created", () => {
        const element = createElementWithTool(ELEMENTS.SHAPE, createEvent({ currentX: 200, currentY: 200, dx: 100, dy: 100 }));
        expect(element.editing).toBe(false);
        expect(element.selected).toBe(true);
        expect(editor.getCurrentTool().id).toBe(TOOLS.SELECT);
    });

    it("should create a text with a fixed width when dragging", () => {
        const element = createElementWithTool(ELEMENTS.TEXT, createEvent({ currentX: 400, dx: 300 }));
        expect(element.autoWidth).toBe(false);
        expect(element.x2 - element.x1).toBe(300);
    });

    it("should create a text that grows with its content when clicking", () => {
        const element = createElementWithTool(ELEMENTS.TEXT);
        expect(element.autoWidth).toBe(true);
    });
});

describe("ElementTool with arrows", () => {
    let editor: any = null;

    beforeEach(() => {
        editor = createEditor({ tools: defaultTools });
        editor.dispatchChange = jest.fn();
        editor.update = jest.fn();
        editor.addElements([
            { id: "a", type: ELEMENTS.SHAPE, shape: "rectangle", x1: 50, y1: 50, x2: 150, y2: 150 },
            { id: "b", type: ELEMENTS.SHAPE, shape: "rectangle", x1: 350, y1: 50, x2: 450, y2: 150 },
        ]);
    });

    // @description create an arrow from (100, 100) to the provided point
    const createArrow = (x: number, y: number, nativeEvent: any = {}): any => {
        editor.setCurrentTool(TOOLS.ELEMENT, { type: ELEMENTS.ARROW });
        const tool = editor.getCurrentTool();
        tool.onPointerDown(createEvent({ nativeEvent }));
        const moveEvent = createEvent({ currentX: x, currentY: y, dx: x - 100, dy: y - 100, nativeEvent });
        tool.onPointerMove(moveEvent);
        tool.onPointerUp(moveEvent);
        return editor.elements[editor.elements.length - 1];
    };

    it("should bind the ends of the new arrow to the elements under the pointer", () => {
        const arrow = createArrow(400, 100);
        expect(arrow).toMatchObject({ startElement: "a", endElement: "b" });
        // the binding is saved in the history
        expect(editor.page.history[0].elements[0].newValues).toMatchObject({ startElement: "a", endElement: "b" });
    });

    it("should not bind the end of the arrow when it is not over an element", () => {
        const arrow = createArrow(250, 300);
        expect(arrow).toMatchObject({ startElement: "a", endElement: null });
    });

    it("should not bind the arrow when the alt key is pressed", () => {
        const arrow = createArrow(400, 100, { altKey: true });
        expect(arrow).toMatchObject({ startElement: null, endElement: null });
    });
});
