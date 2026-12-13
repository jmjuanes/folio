import { uid } from "uid/secure";
import {
    ELEMENTS,
    VERSION,
    FIELDS,
    DEPRECATED_FIELDS,
    DEFAULTS,
    FILL_STYLES,
    STROKES,
    FONT_FACES,
    NOTE_MIN_WIDTH,
    NOTE_MIN_HEIGHT,
    NOTE_PADDING,
    NOTE_TEXT_FONT,
    NOTE_TEXT_SIZE,
    TEXT_VERTICAL_ALIGNS,
    TRANSPARENT,
    BLACK,
    ASSETS,
    MIME_TYPES,
    ARROW_SHAPES,
} from "../constants.ts";
import { BACKGROUND_COLORS } from "./utils/colors.ts";
import { measureText, rotatePoints, convertRadiansToDegrees, normalizeAngle } from "./utils/math.ts";
import { loadImage } from "./utils/image.js";
import { getArrowBend } from "./arrows.ts";
import type { FolioDocument } from "./document.ts";

// note: documents saved with previous versions do not have a known format, so they are typed as any

// utility method to extract elements from pages (prior to version v15)
const extractElementsFromPages = (pages: any[]): any[] => {
    return (pages || []).flatMap(page => {
        return (page?.elements || []).map((element: any) => {
            return Object.assign({}, element, {
                [FIELDS.PAGE]: page.id,
            });
        });
    });
};

// @description migrate the elements to the latest version
// note: each case migrates from that version to the next one, so the cases fall through
export const migrateElements = (elements: any[], version: string | number): any[] => {
    return (elements || []).map((element, index) => {
        switch (String(version)) {
            case "2":
                // - the minWidth and minHeight attributes of the text element are deprecated
                // - add new drawWidth and drawHeight attributes in draw elements
                if (element.type === ELEMENTS.TEXT) {
                    delete element.minWidth;
                    delete element.minHeight;
                }
                else if (element.type === ELEMENTS.DRAW) {
                    element.drawWidth = Math.abs(element.x2 - element.x1);
                    element.drawHeight = Math.abs(element.y2 - element.y1);
                }
            case "3":
                // edgeHandlers, cornerHandlers and nodeHandlers have been deprecated
                delete element.edgeHandlers;
                delete element.cornerHandlers;
                delete element.nodeHandlers;
            case "4":
                // deprecated group, fillOpacity and strokeOpacity fields
                // new fields: opacity
                element[FIELDS.OPACITY] = DEFAULTS.OPACITY;
                delete element[DEPRECATED_FIELDS.GROUP];
                delete element[DEPRECATED_FIELDS.FILL_OPACITY];
                delete element[DEPRECATED_FIELDS.STROKE_OPACITY];
            case "5":
                // make sure that 'blur' field is removed, as this field has been deprecated
                delete element[DEPRECATED_FIELDS.BLUR];
                // added new fillStyle field to shape elements
                if (element.type === ELEMENTS.SHAPE) {
                    element[FIELDS.FILL_STYLE] = DEFAULTS.FILL_STYLE;
                }
            case "6":
                // migrate 'Caveat' font to 'Caveat Brush'
                if (typeof element[FIELDS.TEXT_FONT] === "string" && element[FIELDS.TEXT_FONT].startsWith("Caveat")) {
                    element[FIELDS.TEXT_FONT] = FONT_FACES.DRAW;
                }
            case "7":
                // add new 'order' field to all elements
                element[DEPRECATED_FIELDS.ORDER] = index;
                // transparent colors in fill or stroke should be converted to fill or stroke style
                if (element.type === ELEMENTS.SHAPE) {
                    if (element[FIELDS.FILL_COLOR] === TRANSPARENT) {
                        element[FIELDS.FILL_COLOR] = BLACK;
                        element[FIELDS.FILL_STYLE] = FILL_STYLES.NONE;
                    }
                    if (element[FIELDS.STROKE_COLOR] === TRANSPARENT) {
                        element[FIELDS.STROKE_COLOR] = BLACK;
                        element[FIELDS.STROKE_STYLE] = STROKES.NONE;
                    }
                    // prevent having elements with fill and stroke none
                    if (element[FIELDS.FILL_STYLE] === FILL_STYLES.NONE && element[FIELDS.STROKE_STYLE] === STROKES.NONE) {
                        element[FIELDS.STROKE_STYLE] = STROKES.SOLID;
                    }
                }
                // remove the transparent color in stroke
                else if (element[FIELDS.STROKE_COLOR] === TRANSPARENT) {
                    element[FIELDS.STROKE_COLOR] = BLACK;
                }
            case "8":
                // migrate note elements to new fields
                if (element.type === ELEMENTS.NOTE) {
                    const textHeight = measureText(element.text || " ", NOTE_TEXT_SIZE, NOTE_TEXT_FONT, (NOTE_MIN_WIDTH - 2 * NOTE_PADDING) + "px")[1];
                    element[DEPRECATED_FIELDS.NOTE_TEXT] = element.text || "";
                    element.x2 = element.x1 + NOTE_MIN_WIDTH;
                    element.y2 = element.y1 + Math.max(NOTE_MIN_HEIGHT, textHeight + 2 * NOTE_PADDING);
                    delete element.text;
                    delete element.textWidth;
                    delete element.textHeight;
                }
                // new locked field
                element[FIELDS.LOCKED] = element[FIELDS.LOCKED] || false;
            case "9":
            case "10":
                // imageWidth and imageHeight are deprecated
                if (element.type === ELEMENTS.IMAGE) {
                    delete element.imageWidth;
                    delete element.imageHeight;
                }
            case "11":
                // arrows now have an 'arrowShape' field
                if (element.type === ELEMENTS.ARROW) {
                    element[FIELDS.ARROW_SHAPE] = element[FIELDS.ARROW_SHAPE] ?? ARROW_SHAPES.LINE;
                }
            case "12":
                // add text vertical align field to shape elements
                if (element.type === ELEMENTS.SHAPE) {
                    element[FIELDS.TEXT_VERTICAL_ALIGN] = element[FIELDS.TEXT_VERTICAL_ALIGN] ?? TEXT_VERTICAL_ALIGNS.MIDDLE;
                }
            case "13":
                // add rotation field to shape, text, draw, and image elements
                if ([ELEMENTS.SHAPE, ELEMENTS.TEXT, ELEMENTS.DRAW, ELEMENTS.IMAGE, ELEMENTS.NOTE].includes(element.type)) {
                    element[FIELDS.ROTATION] = element[FIELDS.ROTATION] ?? 0;
                }
            case "14":
                // points in draw elements are now objects {x, y} instead of tuples [x, y]
                if (element.type === ELEMENTS.DRAW) {
                    element[FIELDS.POINTS] = (element[FIELDS.POINTS] || []).map((point: any) => {
                        return (Array.isArray(point)) ? { x: point[0], y: point[1] } : point;
                    });
                }
            case "15":
                // the text of the notes is saved in the 'text' field, like the other elements
                if (element.type === ELEMENTS.NOTE) {
                    element[FIELDS.TEXT] = element[DEPRECATED_FIELDS.NOTE_TEXT] ?? element[FIELDS.TEXT] ?? "";
                    delete element[DEPRECATED_FIELDS.NOTE_TEXT];
                }
                // the position of rotated elements is the box without rotation, and the rotation is saved in degrees
                if (element[FIELDS.ROTATION]) {
                    Object.assign(element, migrateRotatedBox(element));
                }
                // curved arrows save the bend of the arrow instead of the control point
                if (element.type === ELEMENTS.ARROW) {
                    Object.assign(element, migrateArrowCurve(element));
                }
        }
        return element;
    });
};

// @description convert the position of a rotated element saved with an older version
// note: before v16, x1,y1 and x2,y2 were the corners of the rotated element and the rotation was in radians;
// now they are the corners of the box without rotation, and the rotation is in degrees
export const migrateRotatedBox = (element: any): any => {
    const rotation = element[FIELDS.ROTATION] || 0;
    const center: [number, number] = [(element.x1 + element.x2) / 2, (element.y1 + element.y2) / 2];
    const [p1, p2] = rotatePoints([[element.x1, element.y1], [element.x2, element.y2]], center, (-1) * rotation);
    return {
        x1: Math.min(p1[0], p2[0]),
        y1: Math.min(p1[1], p2[1]),
        x2: Math.max(p1[0], p2[0]),
        y2: Math.max(p1[1], p2[1]),
        [FIELDS.ROTATION]: normalizeAngle(Math.round(convertRadiansToDegrees(rotation) * 100) / 100),
    };
};

// @description convert the control point of a curved arrow saved with an older version to the bend of the arrow
// note: before v16, curved arrows saved the control point of the curve (xCenter, yCenter); now they save
// the distance from the middle of the line to the middle of the curve (bend)
export const migrateArrowCurve = (element: any): any => {
    const xCenter = element[DEPRECATED_FIELDS.X_CENTER];
    const yCenter = element[DEPRECATED_FIELDS.Y_CENTER];
    delete element[DEPRECATED_FIELDS.X_CENTER];
    delete element[DEPRECATED_FIELDS.Y_CENTER];
    if (typeof xCenter !== "number" || typeof yCenter !== "number") {
        return {};
    }
    // the middle of the curve is halfway between the middle of the line and the control point
    const middle = getArrowBend([element.x1, element.y1], [element.x2, element.y2], [xCenter, yCenter]) / 2;
    return { [FIELDS.BEND]: Math.round(middle * 100) / 100 };
};

// @description migrate the assets to the latest version
export const migrateAssets = async (assets: Record<string, any>, version: string | number): Promise<Record<string, any>> => {
    const entries = Object.entries(assets || {});
    for (let i = 0; i < entries.length; i++) {
        const asset = entries[i];
        switch (String(version)) {
            case "7":
            case "8":
            case "9":
            case "10":
                // we have to migrate all assets to images
                const img = await loadImage(asset[1].dataUrl);
                asset[1] = {
                    type: ASSETS.IMAGE,
                    data: {
                        mimeType: asset[1].type || MIME_TYPES.PNG,
                        src: asset[1].dataUrl,
                        width: img.width ?? 0,
                        height: img.height ?? 0,
                        size: asset[1].size,
                    },
                };
            case "11":
            case "12":
            case "13":
            case "14":
            case "15":
                // assets only save the data url of the image. Bookmarks are not assets anymore,
                // but they are kept to migrate the bookmark elements (see migrateBookmarks)
                asset[1] = {
                    type: asset[1].type || ASSETS.IMAGE,
                    src: asset[1].data?.src ?? asset[1].src ?? "",
                };
        }
    }
    return Object.fromEntries(entries);
};

// @description migrate the pages to the latest version
export const migratePages = (pages: any[]): any[] => {
    const newPages = (pages || []).map(page => {
        return page.readonly ? { id: page.id, title: page.title, readonly: true } : { id: page.id, title: page.title };
    });
    // make sure that at least a page exists
    if (newPages.length === 0) {
        newPages.push({ id: uid(20), title: "Page 1" });
    }
    return newPages;
};

// the url of the bookmarks is saved in the element instead of in an asset (version 16)
const migrateBookmarks = (elements: any[], assets: Record<string, any>): any[] => {
    return elements.map(element => {
        if (element.type === ELEMENTS.BOOKMARK && typeof element.url !== "string") {
            element.url = assets[element.assetId]?.src || "";
            delete element.assetId;
        }
        return element;
    });
};

// @description migrate a document saved with a previous version of folio to the latest version
// note: the returned document is in the saved format, it is normalized when it is opened in the editor
export const migrate = async (data: any = {}, version: string | number = "2"): Promise<FolioDocument> => {
    const currentVersion = String(data?.version || version);
    const assets = await migrateAssets(data?.assets, currentVersion);
    // note: prior to version v15 all elements were inside each page
    const elements = migrateElements(data?.elements || extractElementsFromPages(data?.pages), currentVersion);
    // in the latest version the order of the elements is the position in the list
    const sortedElements = elements
        .map((element, index) => ({ element: element, order: element[DEPRECATED_FIELDS.ORDER] ?? index }))
        .sort((a, b) => a.order - b.order)
        .map(item => {
            delete item.element[DEPRECATED_FIELDS.ORDER];
            return item.element;
        });
    // bookmarks are not assets anymore
    const imageAssets = Object.fromEntries(Object.entries(assets).filter(entry => {
        return entry[1]?.type === ASSETS.IMAGE;
    }));
    return {
        version: VERSION,
        pages: migratePages(data?.pages || []),
        elements: migrateBookmarks(sortedElements, assets),
        assets: imageAssets,
        background: data?.background ?? BACKGROUND_COLORS.gray,
        // grid is the only setting of the editor saved in the document
        grid: !!data?.appState?.grid,
    };
};
