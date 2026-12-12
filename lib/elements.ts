import { uid } from "uid/secure";
import {
    HANDLERS,
    EPSILON,
    ELEMENTS,
    FIELDS,
    DEFAULTS,
    GRID_SIZE,
    FILL_STYLES,
    STROKES,
    DRAWING_THRESHOLD,
    DRAWING_OFFSET,
    TEXT_SIZE_MIN,
    TEXT_SIZE_STEP,
    TEXT_SIZE_MAX,
    TEXT_BOX_MIN_WIDTH,
    SHAPE_MIN_WIDTH,
    SHAPE_MIN_HEIGHT,
    SNAP_EDGE_X,
    SNAP_EDGE_Y,
    NOTE_MIN_WIDTH,
    NOTE_MIN_HEIGHT,
    BOOKMARK_WIDTH,
    BOOKMARK_HEIGHT,
    OPACITY_DEFAULT,
    STICKER_WIDTH,
    STICKER_HEIGHT,
    ARROW_SHAPES,
} from "../constants.ts";
import {
    sign,
    hypotenuse,
    measureText,
    getPointDistanceToLine,
    getPointProjectionToLine,
    getPointInQuadraticCurve,
    getBoundingRectangle,
    rotatePoints,
    getRectangle,
} from "./utils/math.ts";
import { getCurvePath, getConnectorPath } from "./utils/paths.js";
import {
    isCornerHandler,
    resizeFromFixedCorner,
} from "./handlers.ts";
import type { Point } from "./utils/math.ts";

// element of the editor: an element of the document (see lib/document.ts) with all its fields
// filled, and the state of the editor (selection, edition...)
export type EditorElement = {
    id: string;
    type: string;
    page: string;
    name: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    rotation?: number;
    opacity?: number;
    locked: boolean;
    group: string | null;
    selected: boolean;
    editing: boolean;
    creating: boolean;
    erased?: boolean;
    // incremented when the element changes, used to refresh the previews of the elements
    version: number;
    // other fields of each type of element (text, fillColor, points...)
    [key: string]: any;
};

// handler displayed in a selected element to resize or rotate it
export type ElementHandler = {
    type: string;
    x: number;
    y: number;
    rotation?: number;
    offsetX?: number;
    offsetY?: number;
};

// event received by the element when it is created or resized
export type ElementEvent = {
    dx: number;
    dy: number;
    shiftKey?: boolean;
    originalX?: number;
    originalY?: number;
    [key: string]: any;
};

export type SnapEdge = {
    edge: string;
    x?: number;
    y?: number;
    points: Point[];
};

export type ElementBound = {
    path: string;
    strokeWidth?: number;
    strokeDasharray?: number;
};

// function to snap a position to the grid or to other elements
export type GetPosition = (value: number, ...args: any[]) => number;

// point of a drawing, relative to the top-left corner of the element
export type DrawPoint = {
    x: number;
    y: number;
};

// configuration of each type of element
export type ElementConfig = {
    displayName: string;
    initialize?: (values: any) => Record<string, any>;
    getHandlers?: (element: EditorElement) => ElementHandler[];
    getBounds?: (element: EditorElement) => ElementBound[];
    getBoundingRectangle?: (element: EditorElement) => Point[];
    getSnapEdges?: (element: EditorElement) => SnapEdge[];
    getSnapPoints?: (element: EditorElement, snapEdge: SnapEdge) => Point[] | undefined;
    getMinimumSize?: (element: EditorElement) => [number, number];
    getUpdatedFields?: (element: EditorElement, snapshot?: EditorElement) => string[];
    isValueAllowed?: (key: string, value: any) => boolean;
    onCreateStart?: (element: EditorElement, event: ElementEvent) => void;
    onCreateMove?: (element: EditorElement, event: ElementEvent, getPosition: GetPosition) => void;
    onCreateEnd?: (element: EditorElement, event?: ElementEvent | null) => void;
    onResizeStart?: (element: EditorElement, handler: string, snapshot: EditorElement, event: ElementEvent) => void;
    onResize?: (element: EditorElement, handler: string, snapshot: EditorElement, event: ElementEvent, getPosition: GetPosition) => void;
    onResizeEnd?: (element: EditorElement, handler: string, snapshot: EditorElement, event: ElementEvent | null) => void;
    onDrag?: (element: EditorElement, snapshot: EditorElement, event: ElementEvent | null) => void;
    onDuplicate?: (element: EditorElement, dx?: number, dy?: number) => void;
    onUpdate?: (element: EditorElement, changedKeys: Set<string>) => void;
};


// Generate default handlers
const getDefaultElementHandlers = (element: EditorElement): ElementHandler[] => {
    const rectangle = getRectangle([ element.x1, element.y1 ], [ element.x2, element.y2 ], element.rotation || 0);
    const center: Point = [ (element.x1 + element.x2) / 2, (element.y1 + element.y2) / 2 ];
    const originalPoints = rotatePoints([ [ element.x1, element.y1 ], [ element.x2, element.y2 ] ], center, -(element.rotation || 0));
    const diff = originalPoints[0][1] - originalPoints[1][1];
    return [
        {
            type: HANDLERS.EDGE_TOP,
            x: (rectangle[0][0] + rectangle[1][0]) / 2,
            y: (rectangle[0][1] + rectangle[1][1]) / 2,
            rotation: element.rotation || 0,
        },
        {
            type: HANDLERS.EDGE_BOTTOM,
            x: (rectangle[2][0] + rectangle[3][0]) / 2,
            y: (rectangle[2][1] + rectangle[3][1]) / 2,
            rotation: element.rotation || 0,
        },
        {
            type: HANDLERS.EDGE_LEFT,
            x: (rectangle[0][0] + rectangle[3][0]) / 2,
            y: (rectangle[0][1] + rectangle[3][1]) / 2,
            rotation: element.rotation || 0,
        },
        {
            type: HANDLERS.EDGE_RIGHT,
            x: (rectangle[1][0] + rectangle[2][0]) / 2,
            y: (rectangle[1][1] + rectangle[2][1]) / 2,
            rotation: element.rotation || 0,
        },
        {
            type: HANDLERS.CORNER_TOP_LEFT,
            x: rectangle[0][0],
            y: rectangle[0][1],
        },
        {
            type: HANDLERS.CORNER_TOP_RIGHT,
            x: rectangle[1][0],
            y: rectangle[1][1],
        },
        {
            type: HANDLERS.CORNER_BOTTOM_LEFT,
            x: rectangle[3][0],
            y: rectangle[3][1],
        },
        {
            type: HANDLERS.CORNER_BOTTOM_RIGHT,
            x: rectangle[2][0],
            y: rectangle[2][1],
        },
        {
            type: HANDLERS.ROTATION,
            x: (rectangle[0][0] + rectangle[1][0]) / 2,
            y: (rectangle[0][1] + rectangle[1][1]) / 2,
            offsetX: 0,
            offsetY: diff <= 0 ? -30 : +30,
            rotation: element.rotation || 0,
        },
    ];
};

// Tiny utility to prevent having empty strokes
const checkStrokeStyleValue = (initialValue: string): string => {
    return initialValue === STROKES.NONE ? STROKES.SOLID : initialValue;
};

export const elementsConfig: Record<string, ElementConfig> = {
    [ELEMENTS.SHAPE]: {
        displayName: "Shape",
        getHandlers: element => getDefaultElementHandlers(element),
        initialize: values => {
            // Prevent drawing a shape with stroke and fill styles as none
            let strokeStyle = values?.strokeStyle ?? DEFAULTS.STROKE_STYLE;
            if (values?.fillStyle === FILL_STYLES.NONE && values?.strokeStyle === STROKES.NONE) { 
                strokeStyle = DEFAULTS.STROKE_STYLE;
            }
            // Return 
            return {
                [FIELDS.ROTATION]: DEFAULTS.ROTATION,
                [FIELDS.OPACITY]: DEFAULTS.OPACITY,
                shape: values.shape || DEFAULTS.SHAPE,
                fillColor: values?.fillColor ?? DEFAULTS.FILL_COLOR,
                fillStyle: values?.fillStyle ?? DEFAULTS.FILL_STYLE,
                strokeColor: values?.strokeColor ?? DEFAULTS.STROKE_COLOR,
                strokeWidth: values?.strokeWidth ?? DEFAULTS.STROKE_WIDTH,
                strokeStyle: strokeStyle, // values?.strokeStyle ?? DEFAULTS.STROKE_STYLE,
                text: "",
                textColor: values?.textColor ?? DEFAULTS.TEXT_COLOR,
                textFont: values?.textFont ?? DEFAULTS.TEXT_FONT,
                textSize: values?.textSize ?? DEFAULTS.TEXT_SIZE,
                textAlign: values?.textAlign ?? DEFAULTS.TEXT_ALIGN,
                [FIELDS.TEXT_VERTICAL_ALIGN]: values?.[FIELDS.TEXT_VERTICAL_ALIGN] ?? DEFAULTS.TEXT_VERTICAL_ALIGN,
                textWidth: GRID_SIZE,
                textHeight: GRID_SIZE,
            };
        },
        onCreateMove: (element, event, getPosition) => {
            if (event.shiftKey) {
                const d = Math.max(Math.abs(event.dx), Math.abs(event.dy));
                element.x2 = getPosition(element.x1 + sign(event.dx) * d);
                element.y2 = getPosition(element.y1 + sign(event.dy) * d);
            }
        },
        onCreateEnd: (element, event) => {
            // normalize coordinates after creating the element
            Object.assign(element, getElementNormalizedPosition(element));
            // prevent drawing 0-sized shapes
            if (Math.abs(element.x2 - element.x1) < 1.5 && Math.abs(element.y2 - element.y1) < 1.5) {
                element.x2 = element.x1 + SHAPE_MIN_WIDTH;
                element.y2 = element.y1 + SHAPE_MIN_HEIGHT;
            }
        },
        onResize: (element, handler, snapshot, event) => {
            if (element.text) {
                const [ width, height ] = getElementSize(element);
                const [ textWidth, textHeight ] = measureText(element.text || " ", element.textSize, element.textFont, width + "px");
                element.textWidth = textWidth;
                element.textHeight = textHeight;
                // 1. fix width and prevent text overflow
                if (width <= element.textWidth) {
                    const realHeight = Math.max(height, element.textHeight);
                    if (handler === HANDLERS.EDGE_LEFT || handler === HANDLERS.CORNER_TOP_LEFT) {
                        const p = resizeFromFixedCorner([ element.x2, element.y2 ], element.textWidth, realHeight, snapshot.rotation || 0, "bottom-right");
                        element.x1 = p[0];
                        element.y1 = p[1];
                    }
                    else if (handler === HANDLERS.EDGE_RIGHT || handler === HANDLERS.CORNER_BOTTOM_RIGHT) {
                        const p = resizeFromFixedCorner([ element.x1, element.y1 ], element.textWidth, realHeight, snapshot.rotation || 0, "top-left");
                        element.x2 = p[0];
                        element.y2 = p[1];
                    }
                    else if (handler === HANDLERS.CORNER_TOP_RIGHT || handler === HANDLERS.CORNER_BOTTOM_LEFT) {
                        const rect = getRectangle([ element.x1, element.y1 ], [ element.x2, element.y2 ], snapshot.rotation || 0);
                        if (handler === HANDLERS.CORNER_TOP_RIGHT) {
                            const p = resizeFromFixedCorner(rect[3], element.textWidth, realHeight, snapshot.rotation || 0, "bottom-left");
                            const newRectangle = getRectangle(rect[3], p, snapshot.rotation || 0);
                            element.x1 = newRectangle[3][0];
                            element.y1 = newRectangle[3][1];
                            element.x2 = newRectangle[1][0];
                            element.y2 = newRectangle[1][1];
                        }
                        else if (handler === HANDLERS.CORNER_BOTTOM_LEFT) {
                            const p = resizeFromFixedCorner(rect[1], element.textWidth, realHeight, snapshot.rotation || 0, "top-right");
                            const newRectangle = getRectangle(rect[1], p, snapshot.rotation || 0);
                            element.x1 = newRectangle[3][0];
                            element.y1 = newRectangle[3][1];
                            element.x2 = newRectangle[1][0];
                            element.y2 = newRectangle[1][1];
                        }
                    }
                }
                // 2. fix height and prevent text overflow
                if (height < element.textHeight) {
                    const realWidth = Math.max(width, element.textWidth);
                    if (handler === HANDLERS.EDGE_TOP || handler === HANDLERS.CORNER_TOP_LEFT || handler === HANDLERS.CORNER_TOP_RIGHT || handler === HANDLERS.EDGE_LEFT) {
                        const p = resizeFromFixedCorner([ element.x2, element.y2 ], realWidth, element.textHeight, snapshot.rotation || 0, "bottom-right");
                        element.x1 = p[0];
                        element.y1 = p[1];
                    }
                    else if (handler === HANDLERS.EDGE_BOTTOM || handler === HANDLERS.CORNER_BOTTOM_LEFT || handler === HANDLERS.CORNER_BOTTOM_RIGHT || handler === HANDLERS.EDGE_RIGHT) {
                        const p = resizeFromFixedCorner([ element.x1, element.y1 ], realWidth, element.textHeight, snapshot.rotation || 0, "top-left");
                        element.x2 = p[0];
                        element.y2 = p[1];
                    }
                }
            }
        },
        onUpdate: (element, changedKeys) => {
            if (element.text && (changedKeys.has("text") || changedKeys.has("textFont") || changedKeys.has("textSize"))) {
                const [ width, height ] = getElementSize(element);
                // 1. check if we have to update the text size
                if (changedKeys.has("textSize") || changedKeys.has("textFont")) {
                    const [ textWidth, textHeight ] = measureText(element.text || " ", element.textSize, element.textFont, width + "px");
                    element.textWidth = textWidth;
                    element.textHeight = textHeight;
                }
                // 2. fix the height of the text element
                if (height < element.textHeight) {
                    const newPoint = resizeFromFixedCorner([ element.x1, element.y1 ], width, element.textHeight, element.rotation || 0, "top-left");
                    element.x2 = newPoint[0];
                    element.y2 = newPoint[1];
                }
            }
        },
        getUpdatedFields: element => {
            return ["textWidth", "textHeight", "x1", "x2", "y1", "y2"];
        },
    },
    [ELEMENTS.ARROW]: {
        displayName: "Arrow",
        getHandlers: element => {
            const handlers = [
                {
                    type: HANDLERS.NODE_START,
                    x: element.x1,
                    y: element.y1,
                },
                {
                    type: HANDLERS.NODE_END,
                    x: element.x2,
                    y: element.y2,
                },
            ];
            // Note: this field may not exist in previously versions
            // In that case, we assume that the arrow type is a straight line and not a connector
            if (!element[FIELDS.ARROW_SHAPE] || element[FIELDS.ARROW_SHAPE] === ARROW_SHAPES.LINE) {
                handlers.splice(1, 0, {
                    type: HANDLERS.NODE_MIDDLE,
                    x: element.xCenter ?? ((element.x1 + element.x2) / 2),
                    y: element.yCenter ?? ((element.y1 + element.y2) / 2),
                });
            }
            return handlers;
        },
        getBounds: element => {
            const bounds = [];
            // 1. Check for connector arrow
            if (element[FIELDS.ARROW_SHAPE] === ARROW_SHAPES.CONNECTOR) {
                bounds.push({
                    path: getConnectorPath([[element.x1, element.y1], [element.x2, element.y2]]),
                });
            }
            // 2. Check for default arrow curve
            else {
                const center = (typeof element.xCenter === "number") ? [element.xCenter, element.yCenter] : null;
                // 2.1. Add default bound connecting the two nodes of the arrow
                bounds.push({
                    path: getCurvePath([[element.x1, element.y1], [element.x2, element.y2]], center as any),
                });
                // 2.2. Add lines to connect the control point with the start and end nodes
                if (center && !element.locked) {
                    bounds.push({
                        path: getCurvePath([[element.x1, element.y1], [element.xCenter, element.yCenter]]),
                        strokeDasharray: 5,
                    });
                    bounds.push({
                        path: getCurvePath([[element.x2, element.y2], [element.xCenter, element.yCenter]]),
                        strokeDasharray: 5,
                    });
                }
            }
            // 3. Return bounds
            return bounds;
        },
        getBoundingRectangle: el => {
            let points: Point[] = [];
            if (typeof el.xCenter === "number") {
                points = [0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9].map(t => {
                    return getPointInQuadraticCurve([el.x1, el.y1], [el.xCenter, el.yCenter], [el.x2, el.y2], t);
                });
            }
            return getBoundingRectangle([[el.x1, el.y1], [el.x2, el.y2], ...points]);
        },
        getUpdatedFields: (element, snapshot) => {
            return ["xCenter", "yCenter"];
        },
        getSnapEdges: element => {
            return [
                {edge: SNAP_EDGE_X, x: element.x1, points: [[element.x1, element.y1]]},
                {edge: SNAP_EDGE_X, x: element.x2, points: [[element.x2, element.y2]]},
                {edge: SNAP_EDGE_Y, y: element.y1, points: [[element.x1, element.y1]]},
                {edge: SNAP_EDGE_Y, y: element.y2, points: [[element.x2, element.y2]]},
            ];
        },
        getSnapPoints: (element, snapEdge) => {
            if (snapEdge.edge === SNAP_EDGE_X) {
                return [(element.x1 === snapEdge.x ? [element.x1, element.y1] : [element.x2, element.y2])];
            }
            if (snapEdge.edge === SNAP_EDGE_Y) {
                return [(element.y1 === snapEdge.y ? [element.x1, element.y1] : [element.x2, element.y2])];
            }
        },
        initialize: values => {
            return {
                xCenter: null,
                yCenter: null,
                opacity: DEFAULTS.OPACITY,
                [FIELDS.ARROW_SHAPE]: values?.[FIELDS.ARROW_SHAPE] ?? DEFAULTS.ARROW_SHAPE,
                startArrowhead: values?.startArrowhead || DEFAULTS.ARROWHEAD_START,
                endArrowhead: values?.endArrowhead || DEFAULTS.ARROWHEAD_END,
                strokeColor: values?.strokeColor ?? DEFAULTS.STROKE_COLOR,
                strokeWidth: values?.strokeWidth ?? DEFAULTS.STROKE_WIDTH,
                strokeStyle: checkStrokeStyleValue(values?.strokeStyle ?? DEFAULTS.STROKE_STYLE),
            };
        },
        onCreateStart: (element, event) => {
            // with SHIFT key pressed, we only allow creating a line arrow
            // if (event.shiftKey) {
            //     element[FIELDS.ARROW_SHAPE] = ARROW_SHAPES.LINE;
            // }
        },
        onCreateMove: (element, event, getPosition) => {
            if (event.shiftKey) {
                const a = Math.PI / 12;
                const angle = Math.round(Math.atan2(event.dy, event.dx) / a) * a;
                const d = hypotenuse(event.dx, event.dy);
                element.x2 = getPosition(element.x1 + Math.cos(angle) * d);
                element.y2 = getPosition(element.y1 + Math.sin(angle) * d);
            }
        },
        onResizeStart: (element, handler, snapshot, event) => {
            if (handler === HANDLERS.NODE_MIDDLE) {
                if (typeof snapshot.xCenter !== "number") {
                    snapshot.xCenter = (snapshot.x1 + snapshot.x2) / 2;
                    snapshot.yCenter = (snapshot.y1 + snapshot.y2) / 2;
                }
            }
        },
        onResize: (element, handler, snapshot, event, getPosition) => {
            if (handler === HANDLERS.NODE_MIDDLE) {
                const x = getPosition(snapshot.xCenter + event.dx);
                const y = getPosition(snapshot.yCenter + event.dy);
                // Check to reset the position of the center
                if (getPointDistanceToLine([x, y], [[element.x1, element.y1], [element.x2, element.y2]]) < GRID_SIZE) {
                    const p = getPointProjectionToLine([x, y], [[element.x1, element.y1], [element.x2, element.y2]]);
                    element.xCenter = p[0];
                    element.yCenter = p[1];
                }
                else {
                    element.xCenter = x;
                    element.yCenter = y;
                }
            }
            else if (event.shiftKey && !element.xCenter) {
                const a = Math.PI / 12;
                const dx = element.x2 - element.x1;
                const dy = element.y2 - element.y1;
                const angle = Math.round(Math.atan2(dy, dx) / a) * a;
                const d = hypotenuse(dx, dy);
                if (handler === HANDLERS.NODE_END) {
                    element.x2 = getPosition(element.x1 + Math.cos(angle) * d);
                    element.y2 = getPosition(element.y1 + Math.sin(angle) * d);
                }   
                else {
                    element.x1 = getPosition(element.x2 - Math.cos(angle) * d);
                    element.y1 = getPosition(element.y2 - Math.sin(angle) * d);
                }
            }   
        },
        onResizeEnd: (element, handler, snapshot, event) => {
            if (handler === HANDLERS.NODE_MIDDLE) {
                const center: Point = [element.xCenter, element.yCenter];
                if (getPointDistanceToLine(center, [[element.x1, element.y1], [element.x2, element.y2]]) < GRID_SIZE) {
                    element.xCenter = null;
                    element.yCenter = null;
                }
            }
        },
        onDrag: (element, snapshot, event) => {
            if (typeof element.xCenter === "number") {
                element.xCenter = element.x1 + (snapshot.xCenter - snapshot.x1);
                element.yCenter = element.y1 + (snapshot.yCenter - snapshot.y1);
            }
        },
        onDuplicate: (element, dx = 0, dy = 0) => {
            if (typeof element.xCenter === "number" && typeof element.yCenter === "number") {
                element.xCenter = element.xCenter + dx;
                element.yCenter = element.yCenter + dy;
            }
        },
        isValueAllowed: (key, value) => {
            return !(key === FIELDS.STROKE_STYLE && value === STROKES.NONE);
        },
    },
    [ELEMENTS.TEXT]: {
        displayName: "Text",
        getHandlers: element => getDefaultElementHandlers(element),
        initialize: values => {
            // We need to measure the height of an empty text to calculate the height of the element
            const textSize = values?.textSize ?? DEFAULTS.TEXT_SIZE;
            const textFont = values?.textFont ?? DEFAULTS.TEXT_FONT;
            const [ textWidth, textHeight ] = measureText(" ", textSize, textFont, "auto");
            return ({
                [FIELDS.OPACITY]: DEFAULTS.OPACITY,
                [FIELDS.ROTATION]: DEFAULTS.ROTATION,
                text: "",
                textColor: values?.textColor ?? DEFAULTS.TEXT_COLOR,
                textFont: textFont,
                textSize: textSize,
                textAlign: values?.textAlign ?? DEFAULTS.TEXT_ALIGN,
                textWidth: GRID_SIZE,
                textHeight: textHeight, // Math.ceil(textHeight / GRID_SIZE) * GRID_SIZE,
            });
        },
        onCreateMove: element => {
            element.y2 = element.y1 + element.textHeight;
        },
        onCreateEnd: element => {
            Object.assign(element, getElementNormalizedPosition(element));
            // Fix text initial X position
            const deltax = Math.abs(element.x2 - element.x1);
            if (deltax < (EPSILON / 2)) {
                element.x2 = element.x1 + TEXT_BOX_MIN_WIDTH;
            }
            else if (deltax < GRID_SIZE) {
                element.x2 = element.x1 + GRID_SIZE;
            }
            // Fix text initial Y position
            element.y2 = element.y1 + Math.max(Math.abs(element.y2 - element.y1), GRID_SIZE, Math.ceil(element.textHeight / GRID_SIZE) * GRID_SIZE);
        },
        onUpdate: (element, changedKeys) => {
            if (changedKeys.has("textSize") || changedKeys.has("textFont") || changedKeys.has("text")) {
                const [ width ] = getElementSize(element);
                // check if we have to update the text size
                if (changedKeys.has("textSize") || changedKeys.has("textFont")) {
                    const [ textWidth, textHeight ] = measureText(element.text || " ", element.textSize, element.textFont, width + "px");
                    element.textWidth = textWidth;
                    element.textHeight = textHeight;
                }
                // fix the height of the text element
                const height = Math.ceil(element.textHeight / GRID_SIZE) * GRID_SIZE;
                const newPoint = resizeFromFixedCorner([ element.x1, element.y1 ], width, height, element.rotation || 0, "top-left");
                element.x2 = newPoint[0];
                element.y2 = newPoint[1];
            }
        },
        getUpdatedFields: element => {
            return ["textSize", "textWidth", "textHeight", "x1", "x2", "y1", "y2"];
        },
        onResize: (element, handler, snapshot, event) => {
            const [ width, height ] = getElementSize(element);
            if (isCornerHandler(handler) || handler === HANDLERS.EDGE_BOTTOM || handler === HANDLERS.EDGE_TOP) {
                let textSize = TEXT_SIZE_MIN;
                while (textSize <= TEXT_SIZE_MAX) {
                    const size = measureText(element.text || " ", textSize, element.textFont, width + "px");
                    if (size[1] >= height) {
                        break;
                    }
                    element.textSize = textSize;
                    element.textWidth = size[0];
                    element.textHeight = size[1];
                    textSize = textSize + TEXT_SIZE_STEP;
                }
                // terrible hack to ensure that the text size is not too big for the box
                if (element.textHeight > height) {
                    if (handler === HANDLERS.EDGE_BOTTOM || handler === HANDLERS.CORNER_BOTTOM_LEFT || handler === HANDLERS.CORNER_BOTTOM_RIGHT) {
                        const p = resizeFromFixedCorner([ element.x1, element.y1 ], width, element.textHeight, snapshot.rotation || 0, "top-left");
                        element.x2 = p[0];
                        element.y2 = p[1];
                    }
                    else {
                        const p = resizeFromFixedCorner([ element.x2, element.y2 ], width, element.textHeight, snapshot.rotation || 0, "bottom-right");
                        element.x1 = p[0];
                        element.y1 = p[1];
                    }
                }
            }
            else if (handler === HANDLERS.EDGE_LEFT || handler === HANDLERS.EDGE_RIGHT) {
                const size = measureText(element.text || " ", element.textSize, element.textFont, width + "px");
                element.textWidth = size[0];
                element.textHeight = size[1];
                const newPoint = resizeFromFixedCorner([ element.x1, element.y1 ], width, element.textHeight, snapshot.rotation || 0, "top-left");
                element.x2 = newPoint[0];
                element.y2 = newPoint[1];
            }
            // this is a terrible hack to prevent having 0px text elements
            if (isCornerHandler(handler) || handler === HANDLERS.EDGE_LEFT || handler === HANDLERS.EDGE_RIGHT) {
                const [ newWidth, newHeight ] = getElementSize(element);
                if (newWidth < element.textWidth) {
                    if (handler === HANDLERS.EDGE_LEFT || handler === HANDLERS.CORNER_TOP_LEFT || handler === HANDLERS.CORNER_BOTTOM_LEFT) {
                        const p = resizeFromFixedCorner([ element.x2, element.y2 ], element.textWidth, newHeight, snapshot.rotation || 0, "bottom-right");
                        element.x1 = p[0];
                        element.y1 = p[1];
                    }
                    else {
                        const p = resizeFromFixedCorner([ element.x1, element.y1 ], element.textWidth, newHeight, snapshot.rotation || 0, "top-left");
                        element.x2 = p[0];
                        element.y2 = p[1];
                    }
                }
            }
        },
    },
    [ELEMENTS.DRAW]: {
        displayName: "Drawing",
        getHandlers: element => getDefaultElementHandlers(element),
        initialize: values => {
            return {
                [FIELDS.ROTATION]: 0,
                [FIELDS.OPACITY]: DEFAULTS.OPACITY,
                points: [],
                strokeColor: values?.strokeColor ?? DEFAULTS.STROKE_COLOR,
                strokeWidth: values?.strokeWidth ?? DEFAULTS.STROKE_WIDTH,
                strokeStyle: checkStrokeStyleValue(values?.strokeStyle ?? DEFAULTS.STROKE_STYLE),
                drawWidth: 0,
                drawHeight: 0,
            };
        },
        isValueAllowed: (key, value) => {
            return !(key === FIELDS.STROKE_STYLE && value === STROKES.NONE);
        },
        onCreateStart: (element, event) => {
            element.points.push({
                x: (event.originalX ?? 0) - element.x1,
                y: (event.originalY ?? 0) - element.y1,
            });
        },
        onCreateMove: (element, event) => {
            const lastPoint = element.points[element.points.length - 1];
            const newPointX = element.points[0].x + event.dx;
            const newPointY = element.points[0].y + event.dy;
            if (Math.abs(lastPoint.x - newPointX) > DRAWING_THRESHOLD || Math.abs(lastPoint.y - newPointY) > DRAWING_THRESHOLD) {
                element.points.push({
                    x: newPointX,
                    y: newPointY,
                });
            }
        },
        onCreateEnd: element => {
            const initialX = element.x1;
            const initialY = element.y1;
            // Calculate the min and max points increment
            const minX = Math.min.apply(null, element.points.map((point: DrawPoint) => point.x));
            const maxX = Math.max.apply(null, element.points.map((point: DrawPoint) => point.x));
            const minY = Math.min.apply(null, element.points.map((point: DrawPoint) => point.y));
            const maxY = Math.max.apply(null, element.points.map((point: DrawPoint) => point.y));
            // Update element position
            element.x1 = Math.floor((initialX + minX - DRAWING_OFFSET)); //  / GRID_SIZE) * GRID_SIZE;
            element.y1 = Math.floor((initialY + minY - DRAWING_OFFSET)) // / GRID_SIZE) * GRID_SIZE;
            element.x2 = Math.ceil((initialX + maxX + DRAWING_OFFSET)); // / GRID_SIZE) * GRID_SIZE;
            element.y2 = Math.ceil((initialY + maxY + DRAWING_OFFSET)); // / GRID_SIZE) * GRID_SIZE;
            // Translate to (x1,y1)
            element.points = element.points.map((point: DrawPoint) => {
                return {
                    x: initialX - element.x1 + point.x,
                    y: initialY - element.y1 + point.y,
                };
            });
            // Save drawing width and height
            element.drawWidth = Math.abs(element.x2 - element.x1);
            element.drawHeight = Math.abs(element.y2 - element.y1);
        },
    },
    [ELEMENTS.IMAGE]: {
        displayName: "Image",
        getHandlers: element => getDefaultElementHandlers(element),
        initialize: () => ({
            [FIELDS.ASSET_ID]: "",
            [FIELDS.OPACITY]: DEFAULTS.OPACITY,
            [FIELDS.ROTATION]: DEFAULTS.ROTATION,
        }),
    },
    [ELEMENTS.NOTE]: {
        displayName: "Note",
        getSnapEdges: () => [],
        initialize: values => ({
            [FIELDS.NOTE_COLOR]: values?.[FIELDS.NOTE_COLOR] ?? DEFAULTS.NOTE_COLOR,
            [FIELDS.TEXT]: "",
        }),
        onCreateMove: element => {
            element.x1 = element.x2;
            element.y1 = element.y2;
        },
        onCreateEnd: element => {
            element.x1 = element.x1 - NOTE_MIN_WIDTH / 2;
            element.x2 = element.x2 + NOTE_MIN_WIDTH / 2;
            element.y1 = element.y1 - NOTE_MIN_HEIGHT / 2;
            element.y2 = element.y2 + NOTE_MIN_HEIGHT / 2;
        },
    },
    [ELEMENTS.BOOKMARK]: {
        displayName: "Bookmark",
        getSnapEdges: () => [],
        initialize: () => ({
            [FIELDS.URL]: "",
            [FIELDS.OPACITY]: OPACITY_DEFAULT,
        }),
        onCreateEnd: element => {
            element.x1 = element.x1 - (BOOKMARK_WIDTH / 2);
            element.y1 = element.y1 - (BOOKMARK_HEIGHT / 2);
            element.x2 = element.x1 + BOOKMARK_WIDTH;
            element.y2 = element.y1 + BOOKMARK_HEIGHT;
        },
    },
    [ELEMENTS.STICKER]: {
        displayName: "Sticker",
        initialize: values => ({
            [FIELDS.STICKER]: values?.[FIELDS.STICKER] ?? DEFAULTS.STICKER,
            [FIELDS.OPACITY]: values?.[FIELDS.OPACITY] ?? DEFAULTS.OPACITY,
        }),
        onCreateMove: element => {
            element.x1 = element.x2;
            element.y1 = element.y2;
        },
        onCreateEnd: element => {
            element.x1 = element.x1 - STICKER_WIDTH / 2;
            element.x2 = element.x2 + STICKER_WIDTH / 2;
            element.y1 = element.y1 - STICKER_HEIGHT / 2;
            element.y2 = element.y2 + STICKER_HEIGHT / 2;
        },
    },
};

export const getElementConfig = (element: { type?: string } | null | undefined): ElementConfig | undefined => {
    return elementsConfig[element?.type || ""];
};

// Tiny utility to generate an element ID
export const generateElementId = (): string => {
    return `el::${uid(20)}`;
};

// @description create a new element of the provided type, with the common fields of all elements
// note: the fields of each type are generated with the initialize method of its configuration
export const createElement = (elementType: string): EditorElement => {
    return {
        [FIELDS.VERSION]: 0,
        [FIELDS.TYPE]: elementType,
        [FIELDS.ID]: generateElementId(),
        [FIELDS.NAME]: "",
        [FIELDS.X_START]: 0,
        [FIELDS.Y_START]: 0,
        [FIELDS.X_END]: 0,
        [FIELDS.Y_END]: 0,
        [FIELDS.SELECTED]: false,
        [FIELDS.CREATING]: false,
        [FIELDS.EDITING]: false,
        [FIELDS.LOCKED]: false,
        [FIELDS.GROUP]: null,
    } as EditorElement;
};

// @description Measure text with the configuration of the provided element
export const measureTextInElement = (element: EditorElement, text: string, maxWidth: string = `${TEXT_BOX_MIN_WIDTH}px`): number[] => {
    return measureText(text || element.text || " ", element.textSize ?? 0, element.textFont ?? "", maxWidth);
};

// @public get snapping edges from elements
export const getElementsSnappingEdges = (elements: EditorElement[] = []): SnapEdge[] => {
    const edges: SnapEdge[] = [];
    elements.forEach(el => {
        // Selected or creating elements are excluded
        if (el.selected || el.creating) {
            return;
        }
        let newEdges: SnapEdge[] = [];
        // 1. Check if this funcition has a special function to obtain snap edges
        const getSnapEdges = elementsConfig[el.type]?.getSnapEdges;
        if (typeof getSnapEdges === "function") {
            newEdges = getSnapEdges(el);
        }
        // 2. If not, generate default snap edges
        else {
            const centerX = (el.x1 + el.x2) / 2;
            const centerY = (el.y1 + el.y2) / 2;
            newEdges = [
                {edge: SNAP_EDGE_X, x: el.x1, points: [[el.x1, el.y1], [el.x1, el.y2]]},
                {edge: SNAP_EDGE_X, x: el.x2, points: [[el.x2, el.y1], [el.x2, el.y2]]},
                {edge: SNAP_EDGE_Y, y: el.y1, points: [[el.x1, el.y1], [el.x2, el.y1]]},
                {edge: SNAP_EDGE_Y, y: el.y2, points: [[el.x1, el.y2], [el.x2, el.y2]]},
                {edge: SNAP_EDGE_X, x: centerX, points: [[centerX, centerY]]},
                {edge: SNAP_EDGE_Y, y: centerY, points: [[centerX, centerY]]},
            ];
        }
        // 3. Merge new edges with the current added edges
        newEdges.forEach(item => {
            const key = item.edge === SNAP_EDGE_X ? "x" : "y";
            const edge = edges.find(e => e.edge === item.edge && e[key] === item[key]);
            if (edge) {
                edge.points = [...edge.points, ...item.points];
            }
            // No edge found, so just insert it in the list of output edges
            else {
                edges.push(item);
            }
        });
    });
    return edges;
};

// @public get snapping points from provided element and snap edge
export const getElementSnappingPoints = (element: EditorElement, snapEdge: SnapEdge): Point[] | undefined => {
    if (element?.type) {
        const getSnapPoints = elementsConfig[element.type]?.getSnapPoints;
        if (typeof getSnapPoints === "function") {
            return getSnapPoints(element, snapEdge);
        }
    }
    // Other case, return default points
    if (snapEdge.edge === SNAP_EDGE_X) {
        return [
            [snapEdge.x as number, element.y1],
            [snapEdge.x as number, element.y2],
        ];
    }
    if (snapEdge.edge === SNAP_EDGE_Y) {
        return [
            [element.x1, snapEdge.y as number],
            [element.x2, snapEdge.y as number],
        ];
    }
    // wat?
    return [];
};

// @public generate display name for the provided element
export const getElementDisplayName = (element: { type?: string }): string => {
    return getElementConfig(element)?.displayName || "";
};

// calculate the size of an element
export const getElementSize = (element: { x1: number; y1: number; x2: number; y2: number; rotation?: number }): number[] => {
    // check if the element has no rotation applied
    if (!element.rotation || element.rotation === 0) {
        return [
            Math.abs(element.x2 - element.x1),
            Math.abs(element.y2 - element.y1),
            Math.min(element.x1, element.x2),
            Math.min(element.y1, element.y2),
        ];
    }
    const cx = (element.x1 + element.x2) / 2;
    const cy = (element.y1 + element.y2) / 2;
    const points: Point[] = [
        [element.x1, element.y1],
        [element.x2, element.y2],
    ];
    const unrotatedPoints = rotatePoints(points, [cx, cy], (-1) * (element.rotation || 0));
    return [
        Math.abs(unrotatedPoints[1][0] - unrotatedPoints[0][0]),
        Math.abs(unrotatedPoints[1][1] - unrotatedPoints[0][1]),
        Math.min(unrotatedPoints[0][0], unrotatedPoints[1][0]),
        Math.min(unrotatedPoints[0][1], unrotatedPoints[1][1]),
    ];
};

// @public get the bounds of this element
export const getElementBounds = (el: EditorElement): ElementBound[] => {
    const elementConfig = getElementConfig(el);
    if (typeof elementConfig?.getBounds === "function") {
        return elementConfig.getBounds(el);
    }
    // if not, we assume that the element is a rectangle
    const rectangle = getRectangle([ el.x1, el.y1 ], [ el.x2, el.y2 ], el.rotation || 0);
    const lines = [
        [[ rectangle[0][0], rectangle[0][1] ], [ rectangle[1][0], rectangle[1][1] ]],
        [[ rectangle[1][0], rectangle[1][1] ], [ rectangle[2][0], rectangle[2][1] ]],
        [[ rectangle[2][0], rectangle[2][1] ], [ rectangle[3][0], rectangle[3][1] ]],
        [[ rectangle[3][0], rectangle[3][1] ], [ rectangle[0][0], rectangle[0][1] ]],
    ];
    return lines.map(line => ({
        path: getCurvePath(line),
        strokeWidth: 4,
    }));
};

// @public get the bounds of the provided elements
export const getElementsBoundingRectangle = (elements: EditorElement[] = []): Point[] => {
    const bounds = elements.map(el => {
        const elementConfig = getElementConfig(el);
        if (typeof elementConfig?.getBoundingRectangle === "function") {
            return elementConfig.getBoundingRectangle(el);
        }
        // get the rectangle generated by the element points
        return getRectangle([ el.x1, el.y1 ], [ el.x2, el.y2 ], el.rotation || 0);
    });
    return getBoundingRectangle(bounds.flat());
};

// normalize element coordinates so x1,y1 is the top-left corner and x2,y2 the bottom-right corner
// it is used usually when we finish creating an element
export const getElementNormalizedPosition = (element: { x1: number; y1: number; x2: number; y2: number }) => {
    return {
        x1: Math.min(element.x1, element.x2),
        x2: Math.max(element.x1, element.x2),
        y1: Math.min(element.y1, element.y2),
        y2: Math.max(element.y1, element.y2),
    };
};

// allow to get the minimum size of an element based on its type
export const getElementMinimumSize = (element: EditorElement): [number, number] => {
    const elementConfig = getElementConfig(element);
    if (typeof elementConfig?.getMinimumSize === "function") {
        return elementConfig.getMinimumSize(element);
    }
    // default minimum size
    return [ 1, 1 ];
};
