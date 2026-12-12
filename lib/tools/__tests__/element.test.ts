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
