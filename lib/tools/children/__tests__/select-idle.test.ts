import { jest, describe, it, expect, beforeEach, beforeAll, afterAll } from "@jest/globals";
import { ELEMENTS, HANDLERS } from "../../../../constants.ts";
import { createEditor } from "../../../editor.ts";
import { createElement, getElementConfig } from "../../../elements.ts";
import { SelectIdleState } from "../select-idle.ts";

// @description generate a double click event on a DOM element with the provided data attributes
const createDoubleClickEvent = (dataset: Record<string, string>): any => {
    const target = document.createElement("div");
    Object.assign(target.dataset, dataset);
    return { originalX: 0, originalY: 0, dx: 0, dy: 0, shiftKey: false, nativeEvent: { target: target } };
};

describe("SelectIdleState", () => {
    let editor: any = null;
    let state: any = null;

    // jsdom does not calculate the layout, so all the texts are measured as 120x60
    beforeAll(() => {
        Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 120 });
        Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get: () => 60 });
    });

    afterAll(() => {
        delete (HTMLElement.prototype as any).offsetWidth;
        delete (HTMLElement.prototype as any).offsetHeight;
    });

    beforeEach(() => {
        editor = createEditor({});
        editor.dispatchChange = jest.fn();
        editor.update = jest.fn();
        state = new SelectIdleState(editor, { transition: jest.fn() } as any);
    });

    // @description add a selected text element with a fixed width
    const addFixedWidthText = (): any => {
        const element = createElement(ELEMENTS.TEXT);
        Object.assign(element, getElementConfig(element)?.initialize?.({}) || {}, {
            page: editor.page.id,
            text: "Hello",
            textAlign: "left",
            autoWidth: false,
            x1: 0,
            y1: 0,
            x2: 300,
            y2: 60,
            selected: true,
        });
        editor.elements.push(element);
        return element;
    };

    it("should reset the width of a text when the edge handler is double clicked", () => {
        const element = addFixedWidthText();
        state.onDoubleClick(createDoubleClickEvent({ handler: HANDLERS.EDGE_RIGHT }));
        expect(element).toMatchObject({ autoWidth: true, x1: 0, x2: 120 });
        expect(editor.dispatchChange).toHaveBeenCalled();
        // the change can be undone
        editor.undo();
        expect(element).toMatchObject({ autoWidth: false, x1: 0, x2: 300 });
    });

    it("should not change anything when other handlers are double clicked", () => {
        const element = addFixedWidthText();
        state.onDoubleClick(createDoubleClickEvent({ handler: HANDLERS.CORNER_BOTTOM_RIGHT }));
        expect(element).toMatchObject({ autoWidth: false, x2: 300 });
        expect(editor.dispatchChange).not.toHaveBeenCalled();
        expect(element.editing).toBe(false);
    });

    it("should start editing an element when it is double clicked", () => {
        const element = addFixedWidthText();
        state.onDoubleClick(createDoubleClickEvent({ element: element.id }));
        expect(element.editing).toBe(true);
    });
});
