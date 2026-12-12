import { CURSORS, TOOLS } from "../constants.ts";
import { useEditor } from "../contexts/editor.tsx";

// @description get the cursor of the canvas for the provided tool
export const getCursor = (toolId?: string | null): string => {
    // no tool or the selection tool: each element displays its own cursor
    if (!toolId || toolId === TOOLS.SELECT) {
        return CURSORS.NONE;
    }
    // move the canvas: grab cursor
    if (toolId === TOOLS.DRAG) {
        return CURSORS.GRAB;
    }
    // other tools (create elements, erase, laser): cross cursor
    return CURSORS.CROSS;
};

// @description returns the cursor of the canvas, based on the active tool of the editor
export const useCursor = (): string => {
    const editor = useEditor();
    return getCursor(editor.getCurrentTool()?.id);
};
