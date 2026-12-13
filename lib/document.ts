import { uid } from "uid/secure";
import {
    VERSION,
    ELEMENTS,
    FIELDS,
    FONT_FACES,
    NOTE_MIN_WIDTH,
    NOTE_MIN_HEIGHT,
    STICKER_WIDTH,
    STICKER_HEIGHT,
    BOOKMARK_WIDTH,
    BOOKMARK_HEIGHT,
    SHAPE_MIN_WIDTH,
    SHAPE_MIN_HEIGHT,
} from "../constants.ts";
import { BACKGROUND_COLORS } from "./utils/colors.ts";
import { measureText, normalizeAngle } from "./utils/math.ts";
import { getBoundElement, updateArrowBindings } from "./arrows.ts";
import {
    createElement,
    generateElementId,
    getElementConfig,
    getElementDisplayName,
    getElementNormalizedPosition,
    updateTextElementSize,
} from "./elements.ts";

// format of the documents saved by folio. It is shared by all the document types (boards, presentations...)
// the saved format is minimal: optional fields are filled with the default values when the document
// is loaded (normalizeDocument), and ui state and neutral values are removed when it is saved (serializeDocument)

export type FontKey = "draw" | "sans" | "serif" | "mono";

export type Point = {
    x: number;
    y: number;
};

export type BaseElement = {
    // generated if not provided
    id?: string;
    // page of the element, the first page if not provided
    page?: string;
    // name displayed in the layers panel, the name of the element type if not provided
    name?: string;
    x1: number;
    y1: number;
    x2?: number;
    y2?: number;
    // rotation in degrees (clockwise) around the center of the element
    rotation?: number;
    opacity?: number;
    locked?: boolean;
    group?: string | null;
};

export type TextStyle = {
    text?: string;
    textColor?: string;
    textFont?: FontKey | string;
    textSize?: number;
    textAlign?: "left" | "center" | "right" | "justify";
    // size of the text, measured when not provided
    textWidth?: number;
    textHeight?: number;
};

export type StrokeStyle = {
    strokeColor?: string;
    strokeWidth?: number;
    strokeStyle?: "none" | "solid" | "dashed" | "dotted";
};

export type ShapeElement = BaseElement & TextStyle & StrokeStyle & {
    type: "shape";
    shape?: "rectangle" | "ellipse" | "diamond" | "triangle";
    fillColor?: string;
    fillStyle?: "none" | "hatch" | "transparent" | "solid";
    textVerticalAlign?: "top" | "middle" | "bottom";
};

export type ArrowElement = BaseElement & StrokeStyle & {
    type: "arrow";
    x2: number;
    y2: number;
    arrowShape?: "line" | "connector";
    startArrowhead?: "none" | "arrow" | "triangle" | "square" | "circle" | "segment";
    endArrowhead?: "none" | "arrow" | "triangle" | "square" | "circle" | "segment";
    // distance from the middle of the line between the ends to the middle of the curve:
    // positive values curve the arrow to the right of the direction from start to end
    bend?: number;
    // ids of the elements where the ends of the arrow are bound: the bound ends follow the elements,
    // so their position (x1,y1 or x2,y2) is calculated when the document is opened
    startElement?: string | null;
    endElement?: string | null;
};

export type TextElement = BaseElement & TextStyle & {
    type: "text";
};

export type DrawElement = BaseElement & StrokeStyle & {
    type: "draw";
    // points relative to (x1, y1)
    points: Point[];
    // original size of the drawing, used to scale the points when the element is resized
    drawWidth?: number;
    drawHeight?: number;
};

export type ImageElement = BaseElement & {
    type: "image";
    x2: number;
    y2: number;
    assetId: string;
};

export type NoteElement = BaseElement & {
    type: "note";
    text?: string;
    noteColor?: string;
};

export type BookmarkElement = BaseElement & {
    type: "bookmark";
    url: string;
};

export type StickerElement = BaseElement & {
    type: "sticker";
    sticker?: string;
};

export type Element = ShapeElement | ArrowElement | TextElement | DrawElement | ImageElement | NoteElement | BookmarkElement | StickerElement;

export type Page = {
    id: string;
    title?: string;
    readonly?: boolean;
};

export type Asset = {
    type: "image";
    // data url of the image
    src: string;
};

export type FolioDocument = {
    version?: number;
    pages?: Page[];
    elements?: Element[];
    assets?: Record<string, Asset>;
    background?: string;
    grid?: boolean;
};

// fields that only exist while the document is open in the editor
// note: the size of the texts is not saved, it is measured when the document is opened
const EDITOR_FIELDS = ["selected", "editing", "creating", "erased", "version", "order", "textWidth", "textHeight", "autoWidth"];

// values that are removed when the document is saved, as they are the default value of the field
// note: design values (colors, fonts, sizes...) are always saved, so changing a default value
// will never change the appearance of existing documents
const NEUTRAL_VALUES: Record<string, any> = {
    rotation: 0,
    opacity: 1,
    locked: false,
    group: null,
    bend: 0,
    startElement: null,
    endElement: null,
    text: "",
};

// map between the font keys of the saved format and the font faces used by the editor
const FONT_KEYS: Record<string, string> = {
    draw: FONT_FACES.DRAW,
    sans: FONT_FACES.SANS,
    serif: FONT_FACES.SERIF,
    mono: FONT_FACES.MONO,
};

// get the font face of the provided font key (font faces are also accepted)
export const getFontFace = (font?: string): string | undefined => {
    return (font && FONT_KEYS[font]) || font;
};

// get the font key of the provided font face
export const getFontKey = (font?: string): string | undefined => {
    return Object.keys(FONT_KEYS).find(key => FONT_KEYS[key] === font) || font;
};

const generatePageId = (): string => uid(20);

// fill the size of the element when it can be calculated
const normalizeElementSize = (element: any): void => {
    const x1 = element.x1;
    const y1 = element.y1;
    if (element.type === ELEMENTS.NOTE) {
        element.x2 = element.x2 ?? x1 + NOTE_MIN_WIDTH;
        element.y2 = element.y2 ?? y1 + NOTE_MIN_HEIGHT;
    }
    else if (element.type === ELEMENTS.STICKER) {
        element.x2 = element.x2 ?? x1 + STICKER_WIDTH;
        element.y2 = element.y2 ?? y1 + STICKER_HEIGHT;
    }
    else if (element.type === ELEMENTS.BOOKMARK) {
        element.x2 = element.x2 ?? x1 + BOOKMARK_WIDTH;
        element.y2 = element.y2 ?? y1 + BOOKMARK_HEIGHT;
    }
    else if (element.type === ELEMENTS.SHAPE) {
        element.x2 = element.x2 ?? x1 + SHAPE_MIN_WIDTH;
        element.y2 = element.y2 ?? y1 + SHAPE_MIN_HEIGHT;
    }
    else if (element.type === ELEMENTS.DRAW) {
        const points = element.points || [];
        element.x2 = element.x2 ?? x1 + Math.max(0, ...points.map((point: Point) => point.x));
        element.y2 = element.y2 ?? y1 + Math.max(0, ...points.map((point: Point) => point.y));
    }
};

// measure the text of the element, as the size of the texts is not saved
// note: text elements without x2 grow with their content, and text elements with x2 have a fixed width
const normalizeElementText = (element: any, savedElement: any): void => {
    if (element.type === ELEMENTS.TEXT) {
        element.autoWidth = typeof savedElement.x2 !== "number";
        // note: the saved x1,y1 is the top-left corner of the box without rotation, so the size is
        // calculated without rotation (other case, the box would be moved to keep the rotated corner)
        const rotation = element.rotation;
        Object.assign(element, { x2: element.x2 ?? element.x1, y2: element.y1, rotation: 0 });
        updateTextElementSize(element, [0, 0]);
        element.rotation = rotation;
    }
    else if (element.type === ELEMENTS.SHAPE) {
        const width = typeof element.x2 === "number" ? Math.abs(element.x2 - element.x1) : SHAPE_MIN_WIDTH;
        const [textWidth, textHeight] = measureText(element.text || " ", element.textSize, element.textFont, width + "px");
        element.textWidth = textWidth;
        element.textHeight = textHeight;
    }
};

// @description convert an element of a saved document to an element of the editor
// it returns null if the type of the element is not valid
export const normalizeElement = (element: any, pageId: string): any => {
    const config = getElementConfig(element || {});
    if (!config) {
        return null;
    }
    const values = { ...element };
    if (values.textFont) {
        values.textFont = getFontFace(values.textFont);
    }
    const newElement = {
        ...createElement(element.type),
        ...(config.initialize?.(values) || {}),
        ...values,
        // note: createElement initializes the position to 0, but the size is calculated if it is not provided
        x1: element.x1 ?? 0,
        y1: element.y1 ?? 0,
        x2: element.x2,
        y2: element.y2,
        id: element.id || generateElementId(),
        page: element.page || pageId,
        name: element.name || getElementDisplayName(element),
        selected: false,
        editing: false,
        creating: false,
        version: 0,
    };
    normalizeElementSize(newElement);
    normalizeElementText(newElement, element);
    newElement.x2 = newElement.x2 ?? newElement.x1;
    newElement.y2 = newElement.y2 ?? newElement.y1;
    // the box of the element must start in the top-left corner (except in arrows, where x1,y1 is the
    // start point and x2,y2 the end point), and the rotation is an angle in degrees between 0 and 360
    if (newElement.type !== ELEMENTS.ARROW) {
        Object.assign(newElement, getElementNormalizedPosition(newElement));
    }
    if (typeof newElement.rotation === "number") {
        newElement.rotation = normalizeAngle(newElement.rotation);
    }
    // drawings that have not been resized have the same size than the element
    if (newElement.type === ELEMENTS.DRAW) {
        newElement.drawWidth = newElement.drawWidth || Math.abs(newElement.x2 - newElement.x1);
        newElement.drawHeight = newElement.drawHeight || Math.abs(newElement.y2 - newElement.y1);
    }
    return newElement;
};

// @description convert a saved document to the state used by the editor
// all fields are optional: a page is created if the document has no pages, and missing values
// of the elements are filled with the default values
// @private calculate the position of the bound ends of the arrows
const normalizeArrows = (elements: any[]): any[] => {
    updateArrowBindings(elements);
    return elements;
};

// @description fix the groups of the elements: the elements of a group are moved next to the last
// element of the group, and groups with only one element are removed
// note: groups are defined by page, so a group id used in two pages are two different groups
export const normalizeGroups = (elements: any[]): any[] => {
    const getKey = (element: any) => element.page + ":" + element.group;
    const groups = new Map<string, any[]>();
    elements.forEach(element => {
        if (element.group) {
            if (!groups.has(getKey(element))) {
                groups.set(getKey(element), []);
            }
            groups.get(getKey(element))?.push(element);
        }
    });
    return elements.flatMap(element => {
        const elementsInGroup = element.group ? groups.get(getKey(element)) || [] : [];
        if (elementsInGroup.length < 2) {
            element.group = null;
            return [element];
        }
        return elementsInGroup[elementsInGroup.length - 1] === element ? elementsInGroup : [];
    });
};

export const normalizeDocument = (data: FolioDocument = {}): any => {
    const pages = (data?.pages || []).filter(page => !!page?.id).map(page => ({
        id: page.id,
        title: page.title,
        readonly: !!page.readonly,
    }));
    if (pages.length === 0) {
        pages.push({ id: generatePageId(), title: "Page 1", readonly: false });
    }
    // note: the order of the elements is their position in the list
    const pagesIds = new Set(pages.map(page => page.id));
    const elements = (data?.elements || []).map((element: any) => {
        const pageId = pagesIds.has(element?.page) ? element.page : pages[0].id;
        return normalizeElement({ ...element, page: pageId }, pageId);
    });
    return {
        version: VERSION,
        pages: pages,
        elements: normalizeArrows(normalizeGroups(elements.filter(Boolean))),
        assets: data?.assets || {},
        background: data?.background || BACKGROUND_COLORS.gray,
        grid: !!data?.grid,
    };
};

// @description convert an element of the editor to the saved format
export const serializeElement = (element: any): Element => {
    const newElement = { ...element };
    EDITOR_FIELDS.forEach(field => {
        delete newElement[field];
    });
    Object.keys(NEUTRAL_VALUES).forEach(field => {
        if (newElement[field] === NEUTRAL_VALUES[field] || typeof newElement[field] === "undefined") {
            delete newElement[field];
        }
    });
    if (newElement.name === getElementDisplayName(element)) {
        delete newElement.name;
    }
    if (newElement.textFont) {
        newElement.textFont = getFontKey(newElement.textFont);
    }
    // the height of the texts is calculated from their content, and the width is only saved if it is fixed
    if (newElement.type === ELEMENTS.TEXT) {
        delete newElement.y2;
        if (element.autoWidth !== false) {
            delete newElement.x2;
        }
    }
    // drawings that have not been resized do not need the original size
    if (newElement.type === ELEMENTS.DRAW) {
        if (newElement.drawWidth === Math.abs(newElement.x2 - newElement.x1) && newElement.drawHeight === Math.abs(newElement.y2 - newElement.y1)) {
            delete newElement.drawWidth;
            delete newElement.drawHeight;
        }
    }
    return newElement;
};

// @description convert the state of the editor to the saved format
// elements are grouped by page, keeping their order in the list
export const serializeDocument = (state: any): FolioDocument => {
    const pages = (state?.pages || []).map((page: any) => {
        return page.readonly ? { id: page.id, title: page.title, readonly: true } : { id: page.id, title: page.title };
    });
    const elements = pages.flatMap((page: Page) => {
        return (state?.elements || [])
            .filter((element: any) => element.page === page.id);
    });
    // bindings of arrows to elements that do not exist (or in other pages) are not saved
    const elementsById = new Map<string, any>(elements.map((element: any) => [element.id, element]));
    const removeInvalidBindings = (element: any): any => {
        if (element.type !== ELEMENTS.ARROW) {
            return element;
        }
        return {
            ...element,
            startElement: getBoundElement(elementsById, element, element.startElement) ? element.startElement : null,
            endElement: getBoundElement(elementsById, element, element.endElement) ? element.endElement : null,
        };
    };
    // only the assets used by the elements are saved
    const assets: Record<string, Asset> = {};
    elements.forEach((element: any) => {
        if (element.assetId && state?.assets?.[element.assetId]) {
            assets[element.assetId] = state.assets[element.assetId];
        }
    });
    return {
        version: VERSION,
        pages: pages,
        elements: elements.map(removeInvalidBindings).map(serializeElement),
        assets: assets,
        background: state?.background || BACKGROUND_COLORS.gray,
        grid: !!state?.grid,
    };
};
