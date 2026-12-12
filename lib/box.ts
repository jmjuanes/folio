import { rotatePoints, convertDegreesToRadians } from "./utils/math.ts";
import type { Point } from "./utils/math.ts";

// box of an element: x1,y1 is the top-left corner and x2,y2 the bottom-right corner of the element
// without rotation, and the rotation (in degrees, clockwise) is applied around the center of the box
export type Box = {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    rotation?: number;
};

// position of a box without the rotation
export type BoxPosition = {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
};

// point of the box, as a fraction of its width and height: [0, 0] is the top-left corner
// and [1, 1] the bottom-right corner
export type Anchor = [number, number];

export type ResizeOptions = {
    // keep the proportions of the box (only when resizing from a corner)
    keepAspectRatio?: boolean;
    minWidth?: number;
    minHeight?: number;
};

// @description get the center of the box
export const getBoxCenter = (box: Box): Point => {
    return [(box.x1 + box.x2) / 2, (box.y1 + box.y2) / 2];
};

// @description apply the rotation of the box to the provided points
export const rotateBoxPoints = (box: Box, points: Point[]): Point[] => {
    if (!box.rotation) {
        return points;
    }
    return rotatePoints(points, getBoxCenter(box), convertDegreesToRadians(box.rotation));
};

// @description get the corners of the box with its rotation: top-left, top-right, bottom-right and bottom-left
export const getBoxCorners = (box: Box): Point[] => {
    const x1 = Math.min(box.x1, box.x2), x2 = Math.max(box.x1, box.x2);
    const y1 = Math.min(box.y1, box.y2), y2 = Math.max(box.y1, box.y2);
    return rotateBoxPoints(box, [[x1, y1], [x2, y1], [x2, y2], [x1, y2]]);
};

// @description get the svg transform to draw the content of the box: the content is drawn from (0, 0)
// to (width, height), and it is moved to the position of the box and rotated around its center
export const getBoxTransform = (box: Box): string => {
    const x = Math.min(box.x1, box.x2), y = Math.min(box.y1, box.y2);
    const width = Math.abs(box.x2 - box.x1), height = Math.abs(box.y2 - box.y1);
    return `translate(${x},${y}) rotate(${box.rotation || 0}, ${width / 2}, ${height / 2})`;
};

// @description check if the point is inside the box, using its rotation
export const isPointInBox = (box: Box, point: Point): boolean => {
    // move the point to the coordinates of the box without rotation
    const [[x, y]] = rotatePoints([point], getBoxCenter(box), (-1) * convertDegreesToRadians(box.rotation || 0));
    return Math.min(box.x1, box.x2) <= x && x <= Math.max(box.x1, box.x2) && Math.min(box.y1, box.y2) <= y && y <= Math.max(box.y1, box.y2);
};

// @description change the size of the box, keeping the anchor point in the same position of the screen
// note: when the box is rotated, changing the size moves the center, so the box must be moved
// to keep the anchor point in the same place
export const resizeBox = (box: Box, width: number, height: number, anchor: Anchor): BoxPosition => {
    const angle = convertDegreesToRadians(box.rotation || 0);
    const [anchorPoint] = rotateBoxPoints(box, [[
        box.x1 + anchor[0] * (box.x2 - box.x1),
        box.y1 + anchor[1] * (box.y2 - box.y1),
    ]]);
    // vector from the center of the new box to the anchor point
    const [offset] = rotatePoints([[(anchor[0] - 0.5) * width, (anchor[1] - 0.5) * height]], [0, 0], angle);
    const cx = anchorPoint[0] - offset[0];
    const cy = anchorPoint[1] - offset[1];
    return {
        x1: cx - width / 2,
        y1: cy - height / 2,
        x2: cx + width / 2,
        y2: cy + height / 2,
    };
};

// @description get the point that does not move when resizing from the provided handler,
// that is the opposite corner or edge (for example, the bottom-right corner for the top-left corner)
export const getHandlerAnchor = (handler: string): Anchor => {
    return [handler.includes("left") ? 1 : 0, handler.includes("top") ? 1 : 0];
};

// @description resize the box dragging the provided corner or edge handler
// dx and dy are the movement of the pointer in the coordinates of the screen
export const resizeBoxFromHandler = (box: Box, handler: string, dx: number, dy: number, options: ResizeOptions = {}): BoxPosition => {
    const width = box.x2 - box.x1;
    const height = box.y2 - box.y1;
    // 1. movement of the pointer in the coordinates of the box
    const [[localDx, localDy]] = rotatePoints([[dx, dy]], [0, 0], (-1) * convertDegreesToRadians(box.rotation || 0));
    // 2. move the edges of the handler
    let newWidth = width, newHeight = height;
    if (handler.includes("left")) {
        newWidth = width - localDx;
    }
    else if (handler.includes("right")) {
        newWidth = width + localDx;
    }
    if (handler.includes("top")) {
        newHeight = height - localDy;
    }
    else if (handler.includes("bottom")) {
        newHeight = height + localDy;
    }
    // 3. keep the proportions: the change of size is projected to the diagonal of the box
    if (options.keepAspectRatio && handler.startsWith("corner") && width > 0 && height > 0) {
        const scale = 1 + ((newWidth - width) * width + (newHeight - height) * height) / (width * width + height * height);
        newWidth = width * scale;
        newHeight = height * scale;
    }
    // 4. the box can not be flipped or smaller than the minimum size
    newWidth = Math.max(options.minWidth ?? 1, newWidth);
    newHeight = Math.max(options.minHeight ?? 1, newHeight);
    return resizeBox(box, newWidth, newHeight, getHandlerAnchor(handler));
};
