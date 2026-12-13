import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import { ELEMENTS, KEYS } from "../../../../constants.ts";
import { createEditor } from "../../../editor.ts";
import { createElement, getElementConfig } from "../../../elements.ts";
import { getPreferences } from "../../../preferences.ts";
import { SelectDraggingState } from "../select-dragging.ts";
import { SelectIdleState } from "../select-idle.ts";

// @description generate a pointer event
const createEvent = (values: Record<string, any> = {}): any => ({
    originalX: 0,
    originalY: 0,
    dx: 0,
    dy: 0,
    shiftKey: false,
    nativeEvent: { target: document.createElement("div"), preventDefault: jest.fn() },
    ...values,
});

describe("grid in the select tool", () => {
    let editor: any = null;
    let element: any = null;
    const parent: any = { transition: jest.fn() };

    beforeEach(() => {
        editor = createEditor({});
        editor.dispatchChange = jest.fn();
        editor.update = jest.fn();
        element = createElement(ELEMENTS.SHAPE);
        Object.assign(element, getElementConfig(element)?.initialize?.({}) || {}, {
            page: editor.page.id,
            x1: 0,
            y1: 0,
            x2: 100,
            y2: 100,
            selected: true,
        });
        editor.elements.push(element);
    });

    // @description drag the selected element
    const drag = (dx: number, dy: number) => {
        const state = new SelectDraggingState(editor, parent);
        state.onEnter({});
        state.onPointerMove(createEvent({ dx, dy }));
        state.onPointerUp(createEvent({ dx, dy }));
    };

    it("should use the default preferences of the user until the editor context sets them", () => {
        expect(editor.preferences).toEqual(getPreferences());
    });

    it("should not snap the elements when the grid is disabled", () => {
        drag(33, 12);
        expect([element.x1, element.y1]).toEqual([33, 12]);
    });

    it("should snap the dragged elements to the grid when it is enabled in the preferences", () => {
        editor.preferences = getPreferences({ "editor.grid": true });
        drag(33, 12);
        expect([element.x1, element.y1]).toEqual([40, 20]);
    });

    it("should move the elements to the next point of the grid with the arrow keys", () => {
        editor.preferences = getPreferences({ "editor.grid": true });
        element.x1 = 5;
        element.x2 = 105;
        const state = new SelectIdleState(editor, parent);
        state.onKeyDown({ key: KEYS.ARROW_RIGHT, shiftKey: false, nativeEvent: { target: document.body, preventDefault: jest.fn() } } as any);
        expect([element.x1, element.x2]).toEqual([20, 120]);
    });
});
