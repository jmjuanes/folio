import { ELEMENTS, CHANGES, TOOLS, FIELDS } from "../../constants.ts";
import { createElement, getElementConfig } from "../elements.ts";
import { ToolState } from "../tool.ts";
import { bindArrowEnd, isBindingDisabled } from "../arrows.ts";
import type { EditorPointEvent } from "../events.ts";

export class ElementTool extends ToolState {
    id = TOOLS.ELEMENT;
    private element: any | null = null;
    private elementType: string = "";

    getElementType(): string {
        return this.elementType;
    }

    onEnter(params: any) {
        this.element = null;
        this.elementType = params.type;
    }

    onExit() {
        this.element = null;
        this.elementType = "";
    }

    onPointerDown(event: EditorPointEvent) {
        // 1. create the new element
        this.element = createElement(this.elementType);
        const config = getElementConfig(this.element);
        const editorDefaults = this.editor.getDefaults();
        Object.assign(this.element, {
            ...(config?.initialize?.(editorDefaults) || {}),
            x1: event.originalX,
            y1: event.originalY,
            x2: event.originalX,
            y2: event.originalY,
            creating: true,
        });
        // 2. call creation hooks
        if (typeof config?.onCreateStart === "function") {
            config.onCreateStart(this.element, event);
        }
        // 3. update the editor state
        this.editor.clearSelection();
        this.editor.addElements([this.element]);
        // 4. bind the start of the arrows to the element under the pointer
        if (this.elementType === ELEMENTS.ARROW && !isBindingDisabled(event)) {
            bindArrowEnd(this.editor.getElements(), this.element, "start", [event.originalX, event.originalY]);
        }
    }

    onPointerMove(event: EditorPointEvent) {
        if (this.element?.creating) {
            // 1. update the element position
            this.element.x2 = event.currentX;
            this.element.y2 = event.currentY;
            // 2. call onCreateMove if this element has this callback
            const config = getElementConfig(this.element);
            if (typeof config?.onCreateMove === "function") {
                config.onCreateMove(this.element, event, (pos: number) => pos);
            }
            // 3. bind the end of the arrows to the element under the pointer
            if (this.elementType === ELEMENTS.ARROW) {
                this.element.endElement = null;
                if (!isBindingDisabled(event)) {
                    bindArrowEnd(this.editor.getElements(), this.element, "end", [this.element.x2, this.element.y2]);
                }
            }
        }
    }

    onPointerUp(event: EditorPointEvent) {
        if (this.element?.creating) {
            // 1. mark the element as not creating
            this.element.creating = false;
            this.element.selected = true; // By default select this element
            this.element[FIELDS.VERSION] = 1; // Set as initial version of this element
            // 2. call onCreateEnd if this element has this callback
            const config = getElementConfig(this.element);
            if (typeof config?.onCreateEnd === "function") {
                config.onCreateEnd(this.element, event);
            }
            // 3. we need to patch the history to save the new element values
            const last = this.editor.page.history[0] || {};
            if (last.type === CHANGES.CREATE && last.elements?.[0]?.id === this.element.id) {
                last.elements[0].newValues = {
                    ...this.element,
                    selected: false,
                };
            }
            // 4. clear the element reference and dispatch change
            this.editor.dispatchChange();
            // 5.1. if the tool is not locked, switch to select tool
            // check also if the tool is not the handdraw
            if (!this.editor.toolLocked && this.elementType !== ELEMENTS.DRAW) {
                const toolChangeParams: any = {};
                // some elements (for example, texts) are edited just after they are created
                if (config?.editOnCreate) {
                    this.element.editing = true;
                    toolChangeParams.activeElement = this.element;
                }
                this.editor.setCurrentTool(TOOLS.SELECT, toolChangeParams);
            }
            // 5.2. if tool is locked, we need to reset the current selection
            else {
                this.element.selected = false;
                this.element = null;
            }
            // this.editor.update();
        }
    }
};
