import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import { createEditor } from "../../editor.ts";
import { EraserTool } from "../eraser.ts";

// @description generate a pointer event in the provided position
const createEvent = (x: number, y: number): any => ({
    originalX: x,
    originalY: y,
    dx: 0,
    dy: 0,
    shiftKey: false,
});

describe("EraserTool", () => {
    let editor: any = null;
    let eraser: any = null;

    beforeEach(() => {
        editor = createEditor({});
        editor.dispatchChange = jest.fn();
        editor.update = jest.fn();
        eraser = new EraserTool(editor);
        eraser.onEnter();
    });

    // @description move the eraser over the provided point
    const erase = (x: number, y: number) => {
        eraser.onPointerDown(createEvent(x, y));
        eraser.onPointerMove(createEvent(x, y));
        eraser.onPointerUp();
    };

    it("should remove the elements under the pointer", () => {
        editor.elements = [
            { id: "a", type: "shape", page: editor.page.id, x1: 0, y1: 0, x2: 100, y2: 50 },
            { id: "b", type: "shape", page: editor.page.id, x1: 200, y1: 0, x2: 300, y2: 50 },
        ];
        erase(50, 25);
        expect(editor.elements.map((el: any) => el.id)).toEqual(["b"]);
        expect(editor.dispatchChange).toHaveBeenCalled();
    });

    it("should use the rotation of the elements", () => {
        // a 100x10 box rotated 90 degrees is a vertical box from (45, -45) to (55, 55)
        editor.elements = [{ id: "a", type: "shape", page: editor.page.id, x1: 0, y1: 0, x2: 100, y2: 10, rotation: 90 }];
        erase(90, 5);
        expect(editor.elements).toHaveLength(1);
        erase(50, -40);
        expect(editor.elements).toHaveLength(0);
    });

    it("should remove arrows drawn from right to left", () => {
        editor.elements = [{ id: "a", type: "arrow", page: editor.page.id, x1: 100, y1: 50, x2: 0, y2: 0 }];
        erase(50, 25);
        expect(editor.elements).toHaveLength(0);
    });

    it("should not remove anything when the pointer is outside the elements", () => {
        editor.elements = [{ id: "a", type: "shape", page: editor.page.id, x1: 0, y1: 0, x2: 100, y2: 50 }];
        erase(500, 500);
        expect(editor.elements).toHaveLength(1);
        expect(editor.dispatchChange).not.toHaveBeenCalled();
    });
});
