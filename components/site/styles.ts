import type { CSSProperties } from "react";

// font of the public pages (loaded in template.html)
// note: the public pages (landing, home) use their own font, different from the font of the editor
export const SITE_FONT: CSSProperties = {
    fontFamily: "'Geist', sans-serif",
};

// dotted background of the canvas illustrations
export const DOTTED_BACKGROUND: CSSProperties = {
    backgroundImage: "radial-gradient(circle, #d4d4d4 1.5px, transparent 1.5px)",
    backgroundSize: "24px 24px",
};

// get the style to fill an element with the given color of the palette
export const fill = (color: string): CSSProperties => {
    return { backgroundColor: color };
};
