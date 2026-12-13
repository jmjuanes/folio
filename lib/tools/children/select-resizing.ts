import {
    FIELDS,
    CHANGES,
    ELEMENTS,
    HANDLERS,
    SNAP_EDGE_X,
    SNAP_EDGE_Y,
    PREFERENCES,
} from "../../../constants.ts";
import { ToolState } from "../../tool.ts";
import {
    getElementConfig,
    getElementMinimumSize,
    getElementSnappingPoints,
    getElementsSnappingEdges,
} from "../../elements.ts";
import { getSnappedCoordinate } from "../utils/element.ts";
import { isNodeHandler, isCornerHandler, isEdgeHandler } from "../../handlers.ts";
import { resizeBoxFromHandler } from "../../box.ts";
import { bindArrowEnd, isBindingDisabled } from "../../arrows.ts";

import type { EditorPointEvent } from "../../events.ts";

export class SelectResizingState extends ToolState {
    private resized: boolean = false;
    private handler: string | null = null;
    private snapshot: any[] = [];
    public snapEdges: any[] = [];
    public activeSnapEdges: any[] = [];

    private getPosition(value: number, edge: string | null): number {
        return getSnappedCoordinate(value, !!this.editor.grid, !!this.editor.preferences?.[PREFERENCES.SNAP_TO_ELEMENTS], this.snapEdges, this.activeSnapEdges, edge, 0, false);
    }

    // movement of the pointer, snapped to the grid or to other elements
    // note: snapping is only applied to elements without rotation, as the edges of a rotated element
    // are not aligned with the grid
    private getSnappedDelta(event: EditorPointEvent): [number, number] {
        const element = this.snapshot[0];
        const handler = this.handler as string;
        if (element.rotation) {
            return [event.dx, event.dy];
        }
        const x = handler.includes("left") ? element.x1 : element.x2;
        const y = handler.includes("top") ? element.y1 : element.y2;
        return [
            (handler.includes("left") || handler.includes("right")) ? this.getPosition(x + event.dx, SNAP_EDGE_X) - x : event.dx,
            (handler.includes("top") || handler.includes("bottom")) ? this.getPosition(y + event.dy, SNAP_EDGE_Y) - y : event.dy,
        ];
    }

    onEnter(params: any) {
        const selectedElements = this.editor.getSelection();
        const notSelectedElements = this.editor.getElements().filter((element: any) => {
            return !element.selected;
        });

        this.resized = false;
        this.handler = params.handler;
        this.snapshot = selectedElements.map((element: any) => Object.assign({}, element));
        this.snapEdges = this.editor?.preferences?.[PREFERENCES.SNAP_TO_ELEMENTS] ? getElementsSnappingEdges(notSelectedElements) : [];
        this.activeSnapEdges = [];

        // execute onResizeStart handler in all selected elements
        selectedElements.forEach((element: any, index: number) => {
            const elementConfig = getElementConfig(element);
            if (typeof elementConfig?.onResizeStart === "function") {
                elementConfig.onResizeStart(element, this.handler as string, this.snapshot[index], params?.event);
            }
        });

        this.editor.setSnaps([]);
    }

    onPointerMove(event: EditorPointEvent) {
        if (!this.handler) {
            return;
        }

        this.resized = true;
        this.activeSnapEdges = [];
        const element = this.editor.getElement(this.snapshot[0].id);
        const elementConfig = getElementConfig(element);

        if (isNodeHandler(this.handler)) {
            if (this.handler === HANDLERS.NODE_START) {
                element.x1 = this.getPosition(this.snapshot[0].x1 + event.dx, SNAP_EDGE_X);
                element.y1 = this.getPosition(this.snapshot[0].y1 + event.dy, SNAP_EDGE_Y);
            }
            else if (this.handler === HANDLERS.NODE_END) {
                element.x2 = this.getPosition(this.snapshot[0].x2 + event.dx, SNAP_EDGE_X);
                element.y2 = this.getPosition(this.snapshot[0].y2 + event.dy, SNAP_EDGE_Y);
            }
        }
        else if (isCornerHandler(this.handler) || isEdgeHandler(this.handler)) {
            const [minWidth, minHeight] = getElementMinimumSize(element);
            Object.assign(element, resizeBoxFromHandler(this.snapshot[0], this.handler, ...this.getSnappedDelta(event), {
                keepAspectRatio: !!event.shiftKey && isCornerHandler(this.handler),
                minWidth: minWidth,
                minHeight: minHeight,
            }));
        }
        // Execute onResize handler
        elementConfig?.onResize?.(element, this.handler, this.snapshot[0], event, (value: number, edge: string) => this.getPosition(value, edge));

        // bind the moved end of the arrow to the element under the pointer (or unbind it)
        if (element.type === ELEMENTS.ARROW && (this.handler === HANDLERS.NODE_START || this.handler === HANDLERS.NODE_END)) {
            const end = this.handler === HANDLERS.NODE_START ? "start" : "end";
            element[end === "start" ? FIELDS.START_ELEMENT : FIELDS.END_ELEMENT] = null;
            if (!isBindingDisabled(event)) {
                bindArrowEnd(this.editor.getElements(), element, end, end === "start" ? [element.x1, element.y1] : [element.x2, element.y2]);
            }
        }

        // Set visible snap edges
        this.editor.setSnaps([]);
        if (this.editor?.preferences?.[PREFERENCES.SNAP_TO_ELEMENTS] && this.activeSnapEdges.length > 0) {
            this.editor.setSnaps(this.activeSnapEdges.map(snapEdge => ({
                ...snapEdge,
                points: [
                    ...snapEdge.points,
                    ...(getElementSnappingPoints(element, snapEdge) || []),
                ],
            })));
        }
    }

    onPointerUp(event: EditorPointEvent) {
        if (this.resized && this.handler) {
            const selectedElements = this.editor.getSelection();
            // execute onResizeEnd listener in all elements
            selectedElements.forEach((element: any, index: number) => {
                const elementConfig = getElementConfig(element);
                if (typeof elementConfig?.onResizeEnd === "function") {
                    elementConfig.onResizeEnd(element, this.handler as string, this.snapshot[index], event);
                }
            });
            // update version in all elements of the selection
            selectedElements.forEach((element: any) => {
                element[FIELDS.VERSION] = element[FIELDS.VERSION] + 1;
            });
            // register history change
            this.editor.addHistory({
                type: CHANGES.UPDATE,
                elements: selectedElements.map((element: any, index: number) => {
                    const updatedFields = new Set(["x1", "x2", "y1", "y2", "rotation", "version"]);
                    // We need to check the fields that the element has updated internally
                    const elementConfig = getElementConfig(element);
                    if (typeof elementConfig?.getUpdatedFields === "function") {
                        (elementConfig.getUpdatedFields(element, this.snapshot[index]) || []).forEach(key => {
                            updatedFields.add(key);
                        });
                    }
                    // Generate list of fields to update
                    const keys = Array.from(updatedFields);
                    return {
                        id: element.id,
                        prevValues: Object.fromEntries(keys.map(key => [key, this.snapshot[index][key]])),
                        newValues: Object.fromEntries(keys.map(key => [key, element[key]])),
                    };
                }),
            });
            // dispatch change event in editor
            this.editor.dispatchChange();
        }
        // reset internal variables
        this.editor.setSnaps([]);
        this.parent?.transition("idle");
        this.handler = null;
        this.resized = false;
    }
}

