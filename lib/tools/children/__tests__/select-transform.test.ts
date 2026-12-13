import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import { ELEMENTS, HANDLERS, CHANGES } from "../../../../constants.ts";
import { getPreferences } from "../../../preferences.ts";
import { createEditor } from "../../../editor.ts";
import { createElement, getElementConfig } from "../../../elements.ts";
import { getBoxCorners } from "../../../box.ts";
import { SelectRotatingState } from "../select-rotating.ts";
import { SelectResizingState } from "../select-resizing.ts";

// @description create a selected shape element in the provided box
const createShape = (editor: any, values: Record<string, any>): any => {
    const element = createElement(ELEMENTS.SHAPE);
    Object.assign(element, getElementConfig(element)?.initialize?.({}) || {}, values, {
        page: editor.page.id,
        selected: true,
    });
    editor.elements.push(element);
    return element;
};

// @description generate a pointer event
const createEvent = (values: Record<string, any>): any => ({
    originalX: 0,
    originalY: 0,
    dx: 0,
    dy: 0,
    shiftKey: false,
    ...values,
});

describe("select tool", () => {
    let editor: any = null;
    const parent: any = { transition: jest.fn() };

    beforeEach(() => {
        editor = createEditor({});
        editor.dispatchChange = jest.fn();
        editor.update = jest.fn();
        parent.transition.mockClear();
    });

    describe("rotating", () => {
        it("should only change the rotation of the element", () => {
            const element = createShape(editor, { x1: 0, y1: 0, x2: 100, y2: 100 });
            const state = new SelectRotatingState(editor, parent);
            state.onEnter();
            // the pointer moves from the top of the element to its right side (90 degrees clockwise)
            state.onPointerMove(createEvent({ originalX: 50, originalY: -50, currentX: 150, currentY: 50 }));
            expect(element).toMatchObject({ x1: 0, y1: 0, x2: 100, y2: 100, rotation: 90 });
        });

        it("should keep the angle between 0 and 360 degrees", () => {
            const element = createShape(editor, { x1: 0, y1: 0, x2: 100, y2: 100, rotation: 10 });
            const state = new SelectRotatingState(editor, parent);
            state.onEnter();
            // the pointer moves from the top of the element to its left side (90 degrees counterclockwise)
            state.onPointerMove(createEvent({ originalX: 50, originalY: -50, currentX: -50, currentY: 50 }));
            expect(element.rotation).toBe(280);
        });

        it("should snap the angle to 15 degrees when shift is pressed", () => {
            const element = createShape(editor, { x1: 0, y1: 0, x2: 100, y2: 100 });
            const state = new SelectRotatingState(editor, parent);
            state.onEnter();
            // the pointer moves around 40 degrees
            state.onPointerMove(createEvent({ originalX: 50, originalY: -50, currentX: 50 + 100 * Math.sin(0.7), currentY: 50 - 100 * Math.cos(0.7), shiftKey: true }));
            expect(element.rotation).toBe(45);
        });

        it("should register the rotation in the history", () => {
            const element = createShape(editor, { x1: 0, y1: 0, x2: 100, y2: 100 });
            const state = new SelectRotatingState(editor, parent);
            state.onEnter();
            state.onPointerMove(createEvent({ originalX: 50, originalY: -50, currentX: 150, currentY: 50 }));
            state.onPointerUp(createEvent({}));
            expect(editor.page.history[0].type).toBe(CHANGES.UPDATE);
            expect(Object.keys(editor.page.history[0].elements[0].newValues)).toEqual(["rotation", "version"]);
            expect(editor.dispatchChange).toHaveBeenCalled();
            expect(parent.transition).toHaveBeenCalledWith("idle");
            editor.undo();
            expect(element.rotation).toBe(0);
        });
    });

    describe("resizing", () => {
        it("should resize an element from a corner", () => {
            const element = createShape(editor, { x1: 0, y1: 0, x2: 100, y2: 50 });
            const state = new SelectResizingState(editor, parent);
            state.onEnter({ handler: HANDLERS.CORNER_BOTTOM_RIGHT });
            state.onPointerMove(createEvent({ dx: 20, dy: 10 }));
            expect(element).toMatchObject({ x1: 0, y1: 0, x2: 120, y2: 60 });
        });

        it("should resize an element from an edge", () => {
            const element = createShape(editor, { x1: 0, y1: 0, x2: 100, y2: 50 });
            const state = new SelectResizingState(editor, parent);
            state.onEnter({ handler: HANDLERS.EDGE_LEFT });
            state.onPointerMove(createEvent({ dx: 20, dy: 10 }));
            expect(element).toMatchObject({ x1: 20, y1: 0, x2: 100, y2: 50 });
        });

        it("should snap the edges to the grid", () => {
            editor.preferences = getPreferences({ "editor.grid": true });
            const element = createShape(editor, { x1: 0, y1: 0, x2: 100, y2: 60 });
            const state = new SelectResizingState(editor, parent);
            state.onEnter({ handler: HANDLERS.CORNER_BOTTOM_RIGHT });
            state.onPointerMove(createEvent({ dx: 13, dy: 7 }));
            expect(element.x2 % 20).toBe(0);
            expect(element.y2 % 20).toBe(0);
        });

        it("should keep the opposite corner of a rotated element", () => {
            const element = createShape(editor, { x1: 0, y1: 0, x2: 100, y2: 50, rotation: 30 });
            const fixedCorner = getBoxCorners(element)[0];
            const state = new SelectResizingState(editor, parent);
            state.onEnter({ handler: HANDLERS.CORNER_BOTTOM_RIGHT });
            state.onPointerMove(createEvent({ dx: 40, dy: 25 }));
            const newCorner = getBoxCorners(element)[0];
            expect(newCorner[0]).toBeCloseTo(fixedCorner[0]);
            expect(newCorner[1]).toBeCloseTo(fixedCorner[1]);
            expect(element.rotation).toBe(30);
            expect(element.x2 - element.x1).toBeGreaterThan(100);
        });

        it("should keep the proportions when shift is pressed", () => {
            const element = createShape(editor, { x1: 0, y1: 0, x2: 100, y2: 50 });
            const state = new SelectResizingState(editor, parent);
            state.onEnter({ handler: HANDLERS.CORNER_BOTTOM_RIGHT });
            state.onPointerMove(createEvent({ dx: 100, dy: 0, shiftKey: true }));
            expect((element.x2 - element.x1) / (element.y2 - element.y1)).toBeCloseTo(2);
        });

        it("should register the change in the history", () => {
            const element = createShape(editor, { x1: 0, y1: 0, x2: 100, y2: 50 });
            const state = new SelectResizingState(editor, parent);
            state.onEnter({ handler: HANDLERS.EDGE_BOTTOM });
            state.onPointerMove(createEvent({ dy: 30 }));
            state.onPointerUp(createEvent({}));
            expect(editor.page.history[0].type).toBe(CHANGES.UPDATE);
            expect(parent.transition).toHaveBeenCalledWith("idle");
            editor.undo();
            expect(element.y2).toBe(50);
        });
    });
});
