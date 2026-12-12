import { jest, describe, it, expect } from "@jest/globals";

const editor = { tool: null as any, getCurrentTool: () => editor.tool };
jest.unstable_mockModule("../../contexts/editor.tsx", () => ({
    useEditor: () => editor,
}));

const { renderHook } = await import("@testing-library/react");
const { CURSORS, TOOLS } = await import("../../constants.ts");
const { getCursor, useCursor } = await import("../use-cursor.ts");

describe("getCursor", () => {
    it("should not display a cursor without tool or with the selection tool", () => {
        expect(getCursor(null)).toBe(CURSORS.NONE);
        expect(getCursor(TOOLS.SELECT)).toBe(CURSORS.NONE);
    });

    it("should display the grab cursor with the drag tool", () => {
        expect(getCursor(TOOLS.DRAG)).toBe(CURSORS.GRAB);
    });

    it("should display the cross cursor with the other tools", () => {
        [TOOLS.ELEMENT, TOOLS.ERASER, TOOLS.LASER].forEach(tool => {
            expect(getCursor(tool)).toBe(CURSORS.CROSS);
        });
    });
});

describe("useCursor", () => {
    it("should return the cursor of the active tool of the editor", () => {
        editor.tool = { id: TOOLS.DRAG };
        expect(renderHook(() => useCursor()).result.current).toBe(CURSORS.GRAB);
        editor.tool = { id: TOOLS.SELECT };
        expect(renderHook(() => useCursor()).result.current).toBe(CURSORS.NONE);
    });
});
