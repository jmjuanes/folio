import { FIELDS, CHANGES } from "../../../constants.ts";
import { ToolState } from "../../tool.ts";
import { snapAngle, normalizeAngle, convertRadiansToDegrees } from "../../utils/math.ts";
import type { EditorPointEvent } from "../../events.ts";

export class SelectRotatingState extends ToolState {
    private rotated: boolean = false;
    private snapshot: any[] = [];

    onEnter(params: any = {}) {
        const selectedElements = this.editor.getSelection();
        this.rotated = false;
        this.snapshot = selectedElements.map((element: any) => Object.assign({}, element));
        this.editor.setSnaps([]);
    }

    onPointerMove(event: EditorPointEvent) {
        if (this.snapshot.length === 1) {
            this.rotated = true;
            const element = this.editor.getElement(this.snapshot[0].id);
            const cx = (this.snapshot[0].x1 + this.snapshot[0].x2) / 2;
            const cy = (this.snapshot[0].y1 + this.snapshot[0].y2) / 2;
            // angle between the center of the element and the pointer, at the start and now
            const prevAngle = Math.atan2(event.originalY - cy, event.originalX - cx);
            const currentAngle = Math.atan2((event.currentY ?? cy) - cy, (event.currentX ?? cx) - cx);
            const angle = (this.snapshot[0].rotation || 0) + convertRadiansToDegrees(currentAngle - prevAngle);
            // note: only the rotation changes, the box of the element is rotated around its center
            // and the angle is rounded to two decimals to keep the saved values readable
            element.rotation = normalizeAngle(event.shiftKey ? snapAngle(angle) : Math.round(angle * 100) / 100);
        }
    }

    onPointerUp(event: EditorPointEvent) {
        if (this.rotated) {
            const selectedElements = this.editor.getSelection();
            // TODO: execute onRotateEnd listener in all elements of the selection
            // update version in all elements
            selectedElements.forEach((element: any) => {
                element[FIELDS.VERSION] = element[FIELDS.VERSION] + 1;
            });
            // 2. register the history change in all elements
            this.editor.addHistory({
                type: CHANGES.UPDATE,
                elements: selectedElements.map((element: any, index: number) => {
                    const keys = ["rotation", "version"];
                    return {
                        id: element.id,
                        prevValues: Object.fromEntries(keys.map(k => [k, this.snapshot[index][k]])),
                        newValues: Object.fromEntries(keys.map(k => [k, element[k]])),
                    };
                }),
            });
            this.editor.dispatchChange();
        }
        this.rotated = false;
        this.snapshot = [];
        this.parent?.transition("idle");
    }
};
