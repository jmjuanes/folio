import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import { createEditor } from "../../../editor.ts";
import { SelectIdleState } from "../select-idle.ts";
import { SelectPointingState } from "../select-pointing.ts";
import { SelectDraggingState } from "../select-dragging.ts";
import { SelectBrushingState } from "../select-brushing.ts";

// @description generate a pointer event on a DOM element with the provided data attributes
const createPointerEvent = (dataset: Record<string, string> = {}, shiftKey: boolean = false): any => {
    const target = document.createElement("div");
    Object.assign(target.dataset, dataset);
    return { originalX: 0, originalY: 0, currentX: 0, currentY: 0, dx: 0, dy: 0, shiftKey: shiftKey, nativeEvent: { target: target, preventDefault: jest.fn() } };
};

describe("groups in the select tool", () => {
    let editor: any = null;
    let parent: any = null;

    beforeEach(() => {
        editor = createEditor({});
        editor.dispatchChange = jest.fn();
        editor.update = jest.fn();
        parent = { transition: jest.fn() };
        // el0 and el1 are grouped, el2 and el3 are not grouped
        editor.elements = ["el0", "el1", "el2", "el3"].map((id, index) => ({
            id: id,
            type: "shape",
            page: editor.page.id,
            group: index < 2 ? "g1" : null,
            x1: index * 20,
            y1: 0,
            x2: index * 20 + 10,
            y2: 10,
            selected: false,
            version: 0,
        }));
    });

    const getSelectedIds = () => editor.getSelection().map((el: any) => el.id);

    describe("pointing", () => {
        it("should select all the elements of the group of the pointed element", () => {
            new SelectPointingState(editor, parent).onEnter(createPointerEvent({ element: "el0" }));
            expect(getSelectedIds()).toEqual(["el0", "el1"]);
            expect(parent.transition).toHaveBeenCalledWith("dragging", expect.anything());
        });

        it("should select only the pointed element inside the active group", () => {
            editor.enterGroup("g1");
            new SelectPointingState(editor, parent).onEnter(createPointerEvent({ element: "el1" }));
            expect(getSelectedIds()).toEqual(["el1"]);
            expect(editor.page.activeGroup).toBe("g1");
        });

        it("should exit the active group when an element outside of it is pointed", () => {
            editor.enterGroup("g1");
            editor.setSelection(["el0"]);
            new SelectPointingState(editor, parent).onEnter(createPointerEvent({ element: "el2" }));
            expect(editor.page.activeGroup).toBe(null);
            expect(getSelectedIds()).toEqual(["el2"]);
        });

        it("should add the full active group to the selection with the shift key", () => {
            editor.enterGroup("g1");
            editor.setSelection(["el0"]);
            new SelectPointingState(editor, parent).onEnter(createPointerEvent({ element: "el2" }, true));
            expect(getSelectedIds()).toEqual(["el0", "el1", "el2"]);
        });
    });

    describe("dragging", () => {
        // @description simulate a click on an element (pointer down and up without moving)
        const click = (id: string, shiftKey: boolean = false) => {
            const prevSelected = !!editor.getElement(id).selected;
            new SelectPointingState(editor, parent).onEnter(createPointerEvent({ element: id }, shiftKey));
            const state = new SelectDraggingState(editor, parent);
            state.onEnter({ elementPrevSelected: prevSelected });
            state.onPointerUp(createPointerEvent({ element: id }, shiftKey));
        };

        it("should select the full group when clicking an element", () => {
            click("el1");
            expect(getSelectedIds()).toEqual(["el0", "el1"]);
        });

        it("should unselect the full group when clicking a selected element with the shift key", () => {
            editor.setSelection(["el0", "el2"]);
            click("el1", true);
            expect(getSelectedIds()).toEqual(["el2"]);
        });

        it("should unselect only the element inside the active group", () => {
            editor.enterGroup("g1");
            editor.setSelection(["el0", "el1"]);
            click("el1", true);
            expect(getSelectedIds()).toEqual(["el0"]);
        });

        it("should move all the elements of the group", () => {
            new SelectPointingState(editor, parent).onEnter(createPointerEvent({ element: "el0" }));
            const state = new SelectDraggingState(editor, parent);
            state.onEnter({ elementPrevSelected: false });
            state.onPointerMove({ ...createPointerEvent(), dx: 5, dy: 5 });
            state.onPointerUp(createPointerEvent());
            expect(editor.getElement("el0")).toMatchObject({ x1: 5, y1: 5 });
            expect(editor.getElement("el1")).toMatchObject({ x1: 25, y1: 5 });
            expect(editor.getElement("el2")).toMatchObject({ x1: 40, y1: 0 });
        });
    });

    describe("brushing", () => {
        it("should select the full group when an element of the group is in the selection area", () => {
            const state = new SelectBrushingState(editor, parent);
            state.onEnter({ ...createPointerEvent(), originalX: -5, originalY: -5 });
            state.onPointerMove({ ...createPointerEvent(), currentX: 5, currentY: 15 });
            state.onPointerUp();
            expect(getSelectedIds()).toEqual(["el0", "el1"]);
        });

        it("should exit the active group", () => {
            editor.enterGroup("g1");
            const state = new SelectBrushingState(editor, parent);
            state.onEnter({ ...createPointerEvent(), originalX: 35, originalY: -5 });
            state.onPointerMove({ ...createPointerEvent(), currentX: 55, currentY: 15 });
            state.onPointerUp();
            expect(editor.page.activeGroup).toBe(null);
            expect(getSelectedIds()).toEqual(["el2"]);
        });
    });

    describe("idle", () => {
        it("should enter the group when a grouped element is double clicked, and edit it on the second double click", () => {
            const state = new SelectIdleState(editor, parent);
            state.onDoubleClick(createPointerEvent({ element: "el1" }));
            expect(editor.page.activeGroup).toBe("g1");
            expect(getSelectedIds()).toEqual(["el1"]);
            expect(editor.getElement("el1").editing).toBeFalsy();
            state.onDoubleClick(createPointerEvent({ element: "el1" }));
            expect(editor.getElement("el1").editing).toBe(true);
        });

        it("should exit the active group and clear the selection with the escape key", () => {
            editor.enterGroup("g1");
            editor.setSelection(["el0"]);
            new SelectIdleState(editor, parent).onKeyDown({ ...createPointerEvent(), key: "Escape" });
            expect(editor.page.activeGroup).toBe(null);
            expect(getSelectedIds()).toEqual([]);
        });
    });
});
