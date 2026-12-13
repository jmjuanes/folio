import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import { ELEMENTS, HANDLERS, KEYS } from "../../../../constants.ts";
import { createEditor } from "../../../editor.ts";
import { createElement, getElementConfig } from "../../../elements.ts";
import { updateArrowBindings } from "../../../arrows.ts";
import { SelectResizingState } from "../select-resizing.ts";
import { SelectDraggingState } from "../select-dragging.ts";
import { SelectIdleState } from "../select-idle.ts";

// @description create an element of the provided type, initialized with the default values
const createInitializedElement = (editor: any, type: string, values: Record<string, any>): any => {
    const element = createElement(type);
    Object.assign(element, getElementConfig(element)?.initialize?.({}) || {}, values, { page: editor.page.id });
    editor.elements.push(element);
    return element;
};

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

describe("arrows in the select tool", () => {
    let editor: any = null;
    let arrow: any = null;
    const parent: any = { transition: jest.fn() };

    beforeEach(() => {
        editor = createEditor({});
        editor.dispatchChange = jest.fn();
        editor.update = jest.fn();
        createInitializedElement(editor, ELEMENTS.SHAPE, { id: "a", x1: 0, y1: 0, x2: 100, y2: 100 });
        createInitializedElement(editor, ELEMENTS.SHAPE, { id: "b", x1: 300, y1: 0, x2: 400, y2: 100 });
        createInitializedElement(editor, ELEMENTS.SHAPE, { id: "c", x1: 300, y1: 300, x2: 400, y2: 400 });
        arrow = createInitializedElement(editor, ELEMENTS.ARROW, { id: "arrow", x1: 0, y1: 0, x2: 0, y2: 0, startElement: "a", endElement: "b" });
        updateArrowBindings(editor.elements);
    });

    describe("resizing", () => {
        // @description move the provided handler of the arrow
        const moveHandler = (handler: string, dx: number, dy: number, nativeEvent: any = {}) => {
            arrow.selected = true;
            const state = new SelectResizingState(editor, parent);
            state.onEnter({ handler: handler });
            const event = createEvent({ dx, dy, nativeEvent: { ...createEvent().nativeEvent, ...nativeEvent } });
            state.onPointerMove(event);
            state.onPointerUp(event);
        };

        it("should bind the end of the arrow to the element under the pointer", () => {
            // note: the end of the arrow is in the left side of the element b (x = 292)
            moveHandler(HANDLERS.NODE_END, 50, 300);
            expect(arrow.endElement).toBe("c");
            // the change can be undone
            editor.undo();
            expect(arrow.endElement).toBe("b");
        });

        it("should unbind the end of the arrow when it is moved out of the element", () => {
            moveHandler(HANDLERS.NODE_START, -200, 0);
            expect(arrow.startElement).toBe(null);
            expect(arrow.endElement).toBe("b");
        });

        it("should not bind the end of the arrow when the alt key is pressed", () => {
            moveHandler(HANDLERS.NODE_END, 50, 300, { altKey: true });
            expect(arrow.endElement).toBe(null);
        });

        it("should not change the bend while the bound ends are updated", () => {
            // note: the bound ends move when the bend changes, as they point to the control point
            // of the curve, so the bend must not depend on the current position of the ends
            arrow.selected = true;
            const state = new SelectResizingState(editor, parent);
            state.onEnter({ handler: HANDLERS.NODE_MIDDLE });
            const bends = [1, 2, 3, 4].map(() => {
                state.onPointerMove(createEvent({ dx: 0, dy: 40 }));
                updateArrowBindings(editor.elements);
                return arrow.bend;
            });
            expect(bends.every(bend => bend === 40)).toBe(true);
        });

        it("should keep the bindings when the middle handler is moved", () => {
            moveHandler(HANDLERS.NODE_MIDDLE, 0, 60);
            expect(arrow).toMatchObject({ startElement: "a", endElement: "b", bend: 60 });
        });
    });

    describe("dragging", () => {
        // @description drag the selected elements
        const drag = (dx: number, dy: number) => {
            const state = new SelectDraggingState(editor, parent);
            state.onEnter({ elementPrevSelected: true });
            state.onPointerMove(createEvent({ dx, dy }));
            state.onPointerUp(createEvent({ dx, dy }));
        };

        it("should unbind the arrow when it is moved alone", () => {
            arrow.selected = true;
            drag(0, 200);
            expect(arrow).toMatchObject({ startElement: null, endElement: null });
            editor.undo();
            expect(arrow).toMatchObject({ startElement: "a", endElement: "b" });
        });

        it("should keep the bindings to the elements that are also moved", () => {
            arrow.selected = true;
            editor.getElement("a").selected = true;
            drag(0, 200);
            expect(arrow).toMatchObject({ startElement: "a", endElement: null });
        });

        it("should keep the bindings when the bound elements are moved", () => {
            editor.getElement("b").selected = true;
            drag(0, 200);
            updateArrowBindings(editor.elements);
            expect(arrow).toMatchObject({ startElement: "a", endElement: "b" });
            expect(arrow.y2).toBeGreaterThan(200);
        });
    });

    describe("keyboard", () => {
        it("should unbind the arrow when it is moved alone with the arrow keys", () => {
            arrow.selected = true;
            new SelectIdleState(editor, parent).onKeyDown({ ...createEvent(), key: KEYS.ARROW_DOWN, ctrlKey: false });
            expect(arrow).toMatchObject({ startElement: null, endElement: null });
            editor.undo();
            expect(arrow).toMatchObject({ startElement: "a", endElement: "b" });
        });
    });
});
