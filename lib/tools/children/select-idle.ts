import {
    ELEMENTS,
    GRID_SIZE,
    CHANGES,
    KEYS,
} from "../../../constants.ts";
import { isArrowKey } from "../../utils/keys.js";
import { isInputTarget } from "../../utils/events.js";
import { getElementConfig } from "../../elements.ts";
import { ToolState } from "../../tool.ts";
import { removeTextElement, getSnappedCoordinate } from "../utils/element.ts";
import { unbindArrow } from "../../arrows.ts";

import type { EditorKeyboardEvent } from "../../events.ts";
import type { EditorPointEvent } from "../../events.ts";

export class SelectIdleState extends ToolState {
    private activeElement: any | null = null;

    private getSnappedCoordinate(value: number): number {
        return getSnappedCoordinate(value, !!this.editor.preferences["editor.grid"]);
    }

    onEnter(params: any = {}) {
        this.activeElement = params?.activeElement || null;
    }

    onExit() {
        if (this.activeElement?.editing) {
            this.activeElement.editing = false;
            if (this.activeElement.type === ELEMENTS.TEXT && !this.activeElement.text) {
                removeTextElement(this.editor, this.activeElement);
            }
            this.editor.dispatchChange();
            this.editor.update();
        }
        this.activeElement = null;
    }

    onPointerDown(event: EditorPointEvent) {
        this.parent?.transition("pointing", event);
    }

    onKeyDown(event: EditorKeyboardEvent): boolean | void {
        // on readonly key-down listening is disabled
        if (this.editor.page.readonly) {
            return false;
        }

        // if we are in input target, we only handle escape key (for example to exit text editing)
        if (isInputTarget(event.nativeEvent)) {
            if (this.activeElement?.editing && event.key === KEYS.ESCAPE) {
                event.nativeEvent.preventDefault();
                this.activeElement.editing = false;
                if (this.activeElement.type === ELEMENTS.TEXT && !this.activeElement.text) {
                    removeTextElement(this.editor, this.activeElement);
                }
                this.editor.dispatchChange();
                this.editor.update();
                this.activeElement = null;
                return true;
            }
        }
        // handle escape key for 
        else if (event.key === KEYS.ESCAPE) {
            this.editor.exitGroup();
            event.nativeEvent.preventDefault();
            this.editor.clearSelection();
            return true;
        }
        else if (!event.ctrlKey && isArrowKey(event.key)) {
            event.nativeEvent.preventDefault();
            const dir = (event.key === KEYS.ARROW_UP || event.key === KEYS.ARROW_DOWN) ? "y" : "x";
            const sign = (event.key === KEYS.ARROW_DOWN || event.key === KEYS.ARROW_RIGHT) ? +1 : -1;
            const selectedElements = this.editor.getSelection();
            if (selectedElements.length === 0) {
                return false;
            }
            const selectedIds = new Set<string>(selectedElements.map((element: any) => element.id));
            this.editor.addHistory({
                type: CHANGES.UPDATE,
                elements: selectedElements.map((element: any) => {
                    const snapshot: any = Object.assign({}, element);
                    const elementConfig = getElementConfig(element);
                    const field1 = `${dir}1`, field2 = `${dir}2`;
                    const fields = [field1, field2];
                    if (typeof elementConfig?.getUpdatedFields === "function") {
                        (elementConfig.getUpdatedFields(element) || []).forEach((f: string) => fields.push(f));
                    }
                    // update element positions
                    // note: arrows moved without the elements where they are bound are unbound
                    unbindArrow(element, selectedIds);
                    Object.assign(element, {
                        [field1]: event.shiftKey ? snapshot[field1] + sign : this.getSnappedCoordinate(snapshot[field1] + sign * GRID_SIZE),
                        [field2]: event.shiftKey ? snapshot[field2] + sign : this.getSnappedCoordinate(snapshot[field2] + sign * GRID_SIZE),
                    });
                    elementConfig?.onDrag?.(element, snapshot, null);
                    return {
                        id: element.id,
                        prevValues: Object.fromEntries(fields.map(field => [field, snapshot[field]])),
                        newValues: Object.fromEntries(fields.map(field => [field, element[field]])),
                    };
                }),
            });
            this.editor.dispatchChange();
            return true;
        }
        return false;
    }

    onDoubleClick(event: EditorPointEvent): void {
        if (!this.editor.page.readonly) {
            const handler = (event.nativeEvent?.target as HTMLElement)?.dataset?.handler;
            const selection = this.editor.getSelection();
            // double click on a handler of the selected element (for example, to reset the width of a text)
            if (handler && selection.length === 1) {
                const values = getElementConfig(selection[0])?.onHandlerDoubleClick?.(selection[0], handler);
                if (values) {
                    this.editor.updateElements(selection, Object.keys(values), Object.values(values), false);
                    this.editor.dispatchChange();
                    this.editor.update();
                }
                return;
            }
            const elementId = (event.nativeEvent?.target as HTMLElement)?.dataset?.element;
            if (elementId) {
                const element = this.editor.getElement(elementId);
                // enter the group of the element, and select only this element
                if (element?.group && element.group !== this.editor.page.activeGroup) {
                    this.editor.enterGroup(element.group);
                    element.selected = true;
                }
                else if (element && !element.locked) {
                    this.activeElement = element;
                    this.activeElement.editing = true;
                }
                this.editor.dispatchChange();
                this.editor.update();
            }
        }
    }
};
