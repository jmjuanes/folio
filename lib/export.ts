import { renderToStaticMarkup } from "react-dom/server";
import {
    EXPORT_FORMATS,
    EXPORT_OFFSET,
    EXPORT_PADDING,
    TRANSPARENT,
    FILE_EXTENSIONS,
    FONT_SOURCES,
} from "../constants.ts";
import { renderStaticElement } from "../components/elements/index.jsx";
import { blobToFile, blobToClipboard, blobToDataUrl } from "./utils/blob.js";
import { getElementsBoundingRectangle } from "./elements.ts";
import { getFontsCss } from "./fonts.ts";
import type { EditorElement } from "./elements.ts";
import type { Asset } from "./document.ts";

export type ExportRegion = {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
};

export type ExportOptions = {
    // format of the image: EXPORT_FORMATS.PNG (default) or EXPORT_FORMATS.SVG
    format?: string;
    // assets used by the elements (images)
    assets?: Record<string, Asset>;
    // background color, or TRANSPARENT
    background?: string;
    padding?: number;
    // urls of the fonts to include in the image (default: all fonts)
    fonts?: string[];
    // include the fonts in the image instead of importing them (default: true in PNG, false in SVG)
    embedFonts?: boolean;
    // only in PNG: size of the image (the content is scaled to fit), or region of the board to export
    width?: number;
    height?: number;
    crop?: ExportRegion;
    // only for exportToFile: name of the file without extension
    filename?: string;
};

// layout of the png image: size of the canvas and position where the svg image is drawn
export type PngLayout = {
    width: number;
    height: number;
    x: number;
    y: number;
    // size of the drawn image, or null to draw it with its own size
    imageWidth: number | null;
    imageHeight: number | null;
};

// @description generate the svg image of the provided elements
export const getSvgImage = (elements: EditorElement[] = [], options: ExportOptions = {}): Promise<Blob> => {
    const padding = options?.padding ?? EXPORT_PADDING;
    const fonts = options?.fonts || Object.values(FONT_SOURCES);
    return getFontsCss(fonts, !!options.embedFonts).then(fontsCss => {
        const bounds = getElementsBoundingRectangle(elements);
        // 1. create a new svg element
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
        const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
        const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
        svg.appendChild(style);
        svg.appendChild(defs);
        svg.appendChild(group);
        // 2. set the size of the svg, including the padding
        svg.setAttribute("style", "");
        svg.setAttribute("width", String(Math.abs(bounds[1][0] - bounds[0][0]) + 2 * padding));
        svg.setAttribute("height", String(Math.abs(bounds[1][1] - bounds[0][1]) + 2 * padding));
        svg.style.backgroundColor = options?.background || "#fff";
        // 3. include the fonts
        style.textContent = fontsCss;
        // 4. move the elements to the top left corner of the image
        group.setAttribute("transform", `translate(${padding - bounds[0][0]} ${padding - bounds[0][1]})`);
        group.innerHTML = elements.map(element => {
            return renderToStaticMarkup(renderStaticElement(element, options.assets));
        }).join("");
        // 5. return the svg as a blob
        const content = (new XMLSerializer()).serializeToString(svg);
        return new Blob([content], {
            type: "image/svg+xml;charset=utf-8",
        });
    });
};

// @description calculate the size of the png image and the position of the svg image inside it
export const getPngLayout = (imageWidth: number, imageHeight: number, elements: EditorElement[] = [], options: ExportOptions = {}): PngLayout => {
    // 1. a region of the board is exported: the image is moved to the position of the elements in that region
    if (options.crop && elements.length > 0) {
        const padding = (options.padding ?? EXPORT_PADDING) + EXPORT_OFFSET;
        const bounds = getElementsBoundingRectangle(elements);
        return {
            width: Math.abs(options.crop.x2 - options.crop.x1),
            height: Math.abs(options.crop.y2 - options.crop.y1),
            x: bounds[0][0] - Math.min(options.crop.x1, options.crop.x2) - padding,
            y: bounds[0][1] - Math.min(options.crop.y1, options.crop.y2) - padding,
            imageWidth: null,
            imageHeight: null,
        };
    }
    // 2. custom size: the image is scaled to fit and centered
    if (options.width || options.height) {
        const width = (options.width ?? options.height) as number;
        const height = (options.height ?? options.width) as number;
        const ratio = imageHeight / imageWidth;
        const w = imageHeight > imageWidth ? height / ratio : width;
        const h = imageHeight > imageWidth ? height : width * ratio;
        return {
            width: width,
            height: height,
            x: (width - w) / 2,
            y: (height - h) / 2,
            imageWidth: w,
            imageHeight: h,
        };
    }
    // 3. use the size of the image
    return {
        width: imageWidth,
        height: imageHeight,
        x: 0,
        y: 0,
        imageWidth: null,
        imageHeight: null,
    };
};

// @description generate the png image of the provided elements, drawing the svg image in a canvas
export const getPngImage = (elements: EditorElement[] = [], options: ExportOptions = {}): Promise<Blob> => {
    return new Promise((resolve, reject) => {
        const canvas = document.createElement("canvas");
        const img = new Image();
        img.addEventListener("load", () => {
            const layout = getPngLayout(img.width, img.height, elements, options);
            canvas.width = layout.width;
            canvas.height = layout.height;
            const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
            if (options.background && options.background !== TRANSPARENT) {
                ctx.fillStyle = options.background;
                ctx.fillRect(0, 0, canvas.width, canvas.height);
            }
            if (layout.imageWidth !== null && layout.imageHeight !== null) {
                ctx.drawImage(img, layout.x, layout.y, layout.imageWidth, layout.imageHeight);
            }
            else {
                ctx.drawImage(img, layout.x, layout.y);
            }
            canvas.toBlob(blob => {
                return blob ? resolve(blob) : reject(new Error("Unable to generate the PNG image"));
            });
        });
        img.addEventListener("error", event => {
            return reject(event);
        });
        getSvgImage(elements, options)
            .then(data => blobToDataUrl(data))
            .then(data => img.src = data as string)
            .catch(error => reject(error));
    });
};

// @description export the provided elements to an image blob
export const exportToBlob = (elements: EditorElement[], options: ExportOptions = {}): Promise<Blob> => {
    if (options?.format === EXPORT_FORMATS.SVG) {
        if (options?.crop) {
            return Promise.reject(new Error("Can not crop a SVG export"));
        }
        return getSvgImage(elements, {
            embedFonts: false,
            ...options,
        });
    }
    // fallback: generate a png image
    return getPngImage(elements, {
        embedFonts: true,
        ...options,
    });
};

// @description export the provided elements to a data url
export const exportToDataURL = (elements: EditorElement[], options: ExportOptions = {}): Promise<string> => {
    return exportToBlob(elements, options).then(blob => blobToDataUrl(blob) as Promise<string>);
};

// @description export the provided elements and copy the image to the clipboard
export const exportToClipboard = (elements: EditorElement[], options: ExportOptions = {}): Promise<any> => {
    return exportToBlob(elements, options).then(imageBlob => {
        return blobToClipboard(imageBlob);
    });
};

// @description export the provided elements and download the image
export const exportToFile = (elements: EditorElement[], options: ExportOptions = {}): Promise<any> => {
    return exportToBlob(elements, options).then(imageBlob => {
        const name = options?.filename || "untitled";
        const format = (options?.format || EXPORT_FORMATS.PNG) as keyof typeof FILE_EXTENSIONS;
        const extension = FILE_EXTENSIONS[format] || FILE_EXTENSIONS.PNG;
        return blobToFile(imageBlob, `${name}${extension}`);
    });
};
