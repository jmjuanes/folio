import { ELEMENTS, SHAPES, ARROW_SHAPES, EPSILON } from "../constants.ts";
import { getBoxCenter, getBoxCorners, isPointInBox } from "./box.ts";
import { rotatePoints, convertDegreesToRadians, getBoundingRectangle } from "./utils/math.ts";
import type { Point } from "./utils/math.ts";

// gap between the end of a bound arrow and the outline of the element
export const ARROW_BINDING_GAP = 8;

// ends of an arrow
export type ArrowEnd = "start" | "end";

// position of the ends of an arrow
export type ArrowPosition = {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
};

// @description check if arrows can be bound to the provided element
// note: arrows and drawings can not be bound
export const isBindableElement = (element: any): boolean => {
    return !!element && element.type !== ELEMENTS.ARROW && element.type !== ELEMENTS.DRAW;
};

// @private unit vector perpendicular to the line from start to end
// note: it points to the right of the direction of the line (the y axis points down)
const getNormal = (start: Point, end: Point): Point => {
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    if (length < EPSILON) {
        return [0, 0];
    }
    return [(start[1] - end[1]) / length, (end[0] - start[0]) / length];
};

// @description get the middle point of a curved arrow (where the middle handler is displayed)
// note: bend is the distance from the middle of the line between the ends to the middle of the curve
export const getArrowMiddlePoint = (start: Point, end: Point, bend: number = 0): Point => {
    const normal = getNormal(start, end);
    return [(start[0] + end[0]) / 2 + normal[0] * bend, (start[1] + end[1]) / 2 + normal[1] * bend];
};

// @description get the control point of the quadratic curve of the arrow
// note: the middle of a quadratic curve is (start + 2 * control + end) / 4, so the control
// point is twice as far from the line as the middle of the curve
export const getArrowControlPoint = (start: Point, end: Point, bend: number = 0): Point => {
    return getArrowMiddlePoint(start, end, 2 * bend);
};

// @description get the control point of the curve of the arrow element, or null if the arrow is straight
// note: connectors are never curved
export const getArrowCurveControlPoint = (element: any): Point | null => {
    if (!element.bend || element.arrowShape === ARROW_SHAPES.CONNECTOR) {
        return null;
    }
    return getArrowControlPoint([element.x1, element.y1], [element.x2, element.y2], element.bend);
};

// @description get the bend of the arrow so the middle of the curve is the projection of the provided point
export const getArrowBend = (start: Point, end: Point, point: Point): number => {
    const normal = getNormal(start, end);
    return (point[0] - (start[0] + end[0]) / 2) * normal[0] + (point[1] - (start[1] + end[1]) / 2) * normal[1];
};

// @private cross product of two vectors
const cross = (a: Point, b: Point): number => a[0] * b[1] - a[1] * b[0];

// @private outline of the element as a polygon, with the center of the element in (0, 0)
const getOutlinePolygon = (element: any, a: number, b: number): Point[] => {
    if (element.type === ELEMENTS.SHAPE && element.shape === SHAPES.DIAMOND) {
        return [[0, -b], [a, 0], [0, b], [-a, 0]];
    }
    if (element.type === ELEMENTS.SHAPE && element.shape === SHAPES.TRIANGLE) {
        return [[0, -b], [a, b], [-a, b]];
    }
    return [[-a, -b], [a, -b], [a, b], [-a, b]];
};

// @private distance from the center of the element to its outline, following the provided unit vector
// note: the vector is in the coordinates of the element without rotation
const getDistanceToOutline = (element: any, direction: Point): number => {
    const a = Math.abs(element.x2 - element.x1) / 2;
    const b = Math.abs(element.y2 - element.y1) / 2;
    if (a < EPSILON || b < EPSILON) {
        return 0;
    }
    if (element.type === ELEMENTS.SHAPE && element.shape === SHAPES.ELLIPSE) {
        return 1 / Math.sqrt((direction[0] / a) ** 2 + (direction[1] / b) ** 2);
    }
    // intersection of the ray from the center with each edge of the polygon
    const polygon = getOutlinePolygon(element, a, b);
    return polygon.reduce((distance, p, index) => {
        const q = polygon[(index + 1) % polygon.length];
        const edge: Point = [q[0] - p[0], q[1] - p[1]];
        const denominator = cross(direction, edge);
        if (Math.abs(denominator) < EPSILON) {
            return distance;
        }
        const t = cross(p, edge) / denominator;
        const s = cross(p, direction) / denominator;
        return (t >= 0 && s >= -EPSILON && s <= 1 + EPSILON) ? Math.min(distance, t) : distance;
    }, Infinity);
};

// @description get the point where an arrow bound to the element ends, when the arrow comes from the provided point
// note: the arrow points to the center of the element and ends at its outline, with a small gap
export const getBindingPoint = (element: any, from: Point, gap: number = ARROW_BINDING_GAP): Point => {
    const center = getBoxCenter(element);
    const angle = convertDegreesToRadians(element.rotation || 0);
    // move the point to the coordinates of the element without rotation
    const [[x, y]] = rotatePoints([from], center, (-1) * angle);
    const length = Math.hypot(x - center[0], y - center[1]);
    if (length < EPSILON) {
        return center;
    }
    const direction: Point = [(x - center[0]) / length, (y - center[1]) / length];
    const outline = getDistanceToOutline(element, direction);
    const distance = (Number.isFinite(outline) ? outline : 0) + gap;
    const point: Point = [center[0] + direction[0] * distance, center[1] + direction[1] * distance];
    return rotatePoints([point], center, angle)[0];
};

// @description get the point where a connector bound to the element ends: the middle of the side of the
// element that faces the provided point (horizontal or vertical)
export const getConnectorBindingPoint = (element: any, from: Point, horizontal: boolean, gap: number = ARROW_BINDING_GAP): Point => {
    // note: rotated elements use the rectangle that contains the element with its rotation
    const [[x1, y1], [x2, y2]] = getBoundingRectangle(getBoxCorners(element));
    const center: Point = [(x1 + x2) / 2, (y1 + y2) / 2];
    if (horizontal) {
        return from[0] < center[0] ? [x1 - gap, center[1]] : [x2 + gap, center[1]];
    }
    return from[1] < center[1] ? [center[0], y1 - gap] : [center[0], y2 + gap];
};

// @private calculate the ends of a bound connector
// note: connectors start horizontally when the ends are more separated horizontally than vertically
// (see getConnectorPath), so the connector starts and ends in the sides that match that orientation
const getBoundConnectorPosition = (start: any, end: any, startPoint: Point, endPoint: Point): ArrowPosition => {
    const horizontal = Math.abs(endPoint[1] - startPoint[1]) <= Math.abs(endPoint[0] - startPoint[0]);
    const [x1, y1] = start ? getConnectorBindingPoint(start, endPoint, horizontal) : startPoint;
    const [x2, y2] = end ? getConnectorBindingPoint(end, startPoint, horizontal) : endPoint;
    return { x1, y1, x2, y2 };
};

// @description calculate the position of the ends of an arrow bound to the provided elements
// note: start or end can be null if that end of the arrow is not bound
export const getBoundArrowPosition = (arrow: any, start: any, end: any): ArrowPosition => {
    // the bound ends point to the center of the elements
    const startPoint: Point = start ? getBoxCenter(start) : [arrow.x1, arrow.y1];
    const endPoint: Point = end ? getBoxCenter(end) : [arrow.x2, arrow.y2];
    if (arrow.arrowShape === ARROW_SHAPES.CONNECTOR) {
        return getBoundConnectorPosition(start, end, startPoint, endPoint);
    }
    // curved arrows point to the control point of the curve
    const control = arrow.bend ? getArrowControlPoint(startPoint, endPoint, arrow.bend) : null;
    const [x1, y1] = start ? getBindingPoint(start, control || endPoint) : startPoint;
    const [x2, y2] = end ? getBindingPoint(end, control || startPoint) : endPoint;
    return { x1, y1, x2, y2 };
};

// @description get the element bound to the end of the arrow, or null if it does not exist or it is not valid
// (for example, when it has been removed or it is in another page)
export const getBoundElement = (elementsById: Map<string, any>, arrow: any, id?: string | null): any => {
    const element = id ? elementsById.get(id) : null;
    if (!element || element.id === arrow.id || element.page !== arrow.page || !isBindableElement(element)) {
        return null;
    }
    return element;
};

// @description update the position of the ends of the arrows bound to other elements
// note: the position of the bound ends is derived from the bound elements, so this is called before
// rendering and saving the document, instead of updating the arrows each time an element changes
export const updateArrowBindings = (elements: any[]): void => {
    const isBoundArrow = (element: any) => element.type === ELEMENTS.ARROW && (element.startElement || element.endElement);
    if (!elements.some(isBoundArrow)) {
        return;
    }
    const elementsById = new Map(elements.map(element => [element.id, element]));
    elements.forEach(element => {
        if (isBoundArrow(element)) {
            const start = getBoundElement(elementsById, element, element.startElement);
            const end = getBoundElement(elementsById, element, element.endElement);
            if (start || end) {
                Object.assign(element, getBoundArrowPosition(element, start, end));
            }
        }
    });
};

// @description find the element where the end of an arrow placed in the provided point can be bound:
// the top element of the list that contains the point, excluding the arrow itself
export const getBindableElementAt = (elements: any[], point: Point, arrow: any): any => {
    for (let i = elements.length - 1; i >= 0; i--) {
        const element = elements[i];
        if (element.id !== arrow?.id && element.page === arrow?.page && isBindableElement(element) && isPointInBox(element, point)) {
            return element;
        }
    }
    return null;
};

// @description bind the end of the arrow to the element that contains the provided point, or unbind it
// if there is no element in that point
// note: both ends of the arrow can not be bound to the same element
export const bindArrowEnd = (elements: any[], arrow: any, end: ArrowEnd, point: Point): void => {
    const otherId = end === "start" ? arrow.endElement : arrow.startElement;
    const element = getBindableElementAt(elements, point, arrow);
    const id = element && element.id !== otherId ? element.id : null;
    if (end === "start") {
        arrow.startElement = id;
    }
    else {
        arrow.endElement = id;
    }
};

// @description unbind the ends of the arrow that are bound to elements that are not in the provided list of ids
// note: used when an arrow is moved without the elements where it is bound
export const unbindArrow = (arrow: any, ids: Set<string>): void => {
    if (arrow.type === ELEMENTS.ARROW) {
        if (arrow.startElement && !ids.has(arrow.startElement)) {
            arrow.startElement = null;
        }
        if (arrow.endElement && !ids.has(arrow.endElement)) {
            arrow.endElement = null;
        }
    }
};

// @description check if the binding of arrows is disabled for the provided pointer event (alt key pressed)
export const isBindingDisabled = (event: any): boolean => {
    return !!event?.nativeEvent?.altKey;
};

// @description get the elements where the selected arrows (or the arrows that are being created) are bound
export const getHighlightedBoundElements = (elements: any[]): any[] => {
    const elementsById = new Map(elements.map(element => [element.id, element]));
    const boundElements = new Set<any>();
    elements.forEach(element => {
        if (element.type === ELEMENTS.ARROW && (element.selected || element.creating)) {
            [element.startElement, element.endElement].forEach(id => {
                const boundElement = getBoundElement(elementsById, element, id);
                if (boundElement) {
                    boundElements.add(boundElement);
                }
            });
        }
    });
    return Array.from(boundElements);
};
